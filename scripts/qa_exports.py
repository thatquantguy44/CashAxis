"""Spec 0001 AC09. Run with Python Playwright, system Chromium and Node 24."""
import csv
import hashlib
import json
import os
import statistics
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "dist/index.html"
SPECIAL = 'F1, "Treasury" <cash> & Liquidity'
REPLAY = """
import highs from 'highs';
import {prepare,solve} from './engine.mjs';
import {readFileSync} from 'node:fs';
const run = JSON.parse(readFileSync(process.argv[1], 'utf8'));
const result = solve(await highs(), prepare(run.observations), run.config);
console.log(JSON.stringify({objective:result.objective,rows:result.rows}));
"""


def near(a, b, tol=1e-6):
    assert abs(a - b) <= tol, (a, b, tol)


def read_csv(file):
    with file.open(newline="", encoding="utf-8") as stream:
        return list(csv.DictReader(stream))


def keyed(rows):
    result = {r["fund"]: r for r in rows}
    assert len(result) == len(rows)
    return result


def verify(page, report, source, date, mode, folder):
    paths = {}
    for fmt in ("json", "csv", "html"):
        with page.expect_download() as event:
            page.get_by_role("button", name=fmt.upper() + " ↓").click()
        download = event.value
        assert download.suggested_filename == f"CashAxis-{date}-{mode}.{fmt}"
        paths[fmt] = folder / download.suggested_filename
        download.save_as(paths[fmt])

    run = json.loads(paths["json"].read_text())
    cfg = run["config"]
    assert run["schema"] == "cashaxis/1" and run["source"] == source.name
    assert cfg["mode"] == mode and cfg["date"] == date and run["status"] == "Optimal"
    observations = read_csv(source)
    assert any(o["date"] > date for o in observations)
    expected = [{k: v if k in ("fund", "date") else float(v) for k, v in o.items()}
                for o in observations if o["date"] <= date]
    assert run["observations"] == expected
    snapshot = keyed([o for o in expected if o["date"] == date])

    replay = json.loads(subprocess.check_output(
        ["node", "--input-type=module", "-e", REPLAY, str(paths["json"])], cwd=ROOT))
    near(replay["objective"], run["objective"])
    replayed = keyed(replay["rows"])
    rows = keyed(run["rows"])
    targets = keyed(read_csv(paths["csv"]))
    report.goto(paths["html"].as_uri())
    body = report.locator("body").inner_text()
    assert f"{date} · HiGHS {mode} · Optimal" in body
    assert f"Objective {run['objective']:.5f}" in body
    table = report.locator("h2:text-is('Allocation') + table tr:has(td)")
    cells = [r.locator("td").all_text_contents() for r in table.all()]
    html = {r[0]: r[1:] for r in cells}
    assert len(html) == len(cells)
    assert html.keys() == rows.keys() == targets.keys() == replayed.keys() == snapshot.keys()

    # Independently reconstruct the demo blend or raw fixture score from the input.
    pair = SPECIAL in snapshot
    if pair:
        assert report.locator("cash").count() == 0
        target, optimum = {"LP": (2/3, 5/3), "MIP": (0, 1), "QP": (0.625, 0.5625)}[mode]
        near(rows["F2"]["weight"], target)
        near(run["objective"], optimum)
    scores = {fund: 0 for fund in snapshot}
    for key, share in ([("yield", 1)] if pair else
                       [("yield", .55), ("daily", .30), ("expense", -.15)]):
        values = [s[key] for s in snapshot.values()]
        mu, sd = statistics.mean(values), statistics.pstdev(values)
        for fund, s in snapshot.items():
            scores[fund] += share * (s[key] if pair else (s[key] - mu) / sd)

    total = composite = hhi = 0
    for fund, r in rows.items():
        weight = r["weight"]
        total += weight
        hhi += weight**2
        composite += weight * scores[fund]
        near(scores[fund], r["score"])
        near(replayed[fund]["weight"], weight)
        near(r["dollars"], weight * 100_000_000)
        record = targets[fund]
        assert record["date"] == date
        near(float(record["target_fraction"]), weight)
        near(float(record["target_usd"]), r["dollars"])
        near(float(record["composite"]), r["score"])
        for key, value in r["stats"].items():
            near(float(record["stat_" + key]), snapshot[fund][key])
        percent, dollars, score = html[fund]
        near(float(percent.rstrip("%")), weight * 100, .00500001)
        near(int(dollars.replace(",", "").lstrip("$")), r["dollars"], .50000001)
        near(float(score), r["score"], .000005001)
    near(total, 1)
    near(run["hhi"], hhi)
    near(run["composite"], composite)
    near(run["objective"], composite - (2 * hhi if mode == "QP" else 0))
    print(source.name, date, mode, len(expected), len(rows), run["objective"], replay["objective"])


def main():
    if not __debug__:
        raise RuntimeError("Enable Python assertions to run acceptance checks.")
    with TemporaryDirectory() as tmp, sync_playwright() as playwright:
        folder = Path(tmp)
        pair = folder / "pair.csv"
        with pair.open("w", newline="") as stream:
            writer = csv.writer(stream)
            writer.writerow("date fund yield daily weekly wam expense".split())
            for day, a, b in [(1, 0, 2), (2, 1, 2), (3, 1, 100)]:
                writer.writerow([f"2026-01-0{day}", SPECIAL, a, 60, 80, 20, .1])
                writer.writerow([f"2026-01-0{day}", "F2", b, 30, 80, 20, .2])
        browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
        print(browser.version, hashlib.sha256(APP.read_bytes()).hexdigest())
        context = browser.new_context(offline=True, accept_downloads=True)
        page = context.new_page()
        report = context.new_page()
        page.set_default_timeout(5000)
        page.goto(APP.as_uri())
        for source, date in [(pair, "2026-01-02"), (ROOT / "example.csv", "2026-12-14")]:
            page.locator("input[type=file]").set_input_files(source)
            page.get_by_text(source.name, exact=True).first.wait_for()
            page.get_by_label("As of", exact=True).select_option(date)
            if source == pair:
                page.get_by_label("Fund cap %").fill("100")
                for _ in range(2):
                    page.get_by_label("Remove factor").last.click()
                page.get_by_role("button", name="Z-score").click()
            for mode in ("LP", "MIP", "QP"):
                page.get_by_role("button", name=mode + " ·").click()
                if source == pair and mode == "MIP":
                    page.get_by_label("Max holdings").fill("1")
                if source == pair and mode == "QP":
                    page.get_by_label("Min daily %").fill("0")
                verify(page, report, source, date, mode, folder)
        browser.close()


if __name__ == "__main__":
    main()
