"""Spec 0001 browser acceptance. Run with Python, Playwright and Chromium."""
import hashlib
import json
import os
import re
import shutil
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ARTIFACT = ROOT / "dist/index.html"
SOURCE = ROOT / "specs/0001-initial-build/handoff.md"
SINGLE, PANEL = re.findall(r"```csv\n(.*?)```", SOURCE.read_text(), re.S)[:2]
DATE = "2026-01-02"


def run(page):
    def click(name):
        page.get_by_role("button", name=name, exact=True).click()

    def fill(label, value):
        page.get_by_label(label, exact=True).fill(str(value))

    def upload(name, content, rejection=None):
        page.locator("input[type=file]").set_input_files(
            {"name": name, "mimeType": "text/csv", "buffer": content.encode()}
        )
        if rejection:
            expect(page.locator("p.red")).to_contain_text(rejection)
        else:
            expect(page.locator("nav .gold")).to_have_text(name)
            expect(page.locator("p.red")).to_have_count(0)

    def invalid(error):
        expect(page.locator(".error")).to_contain_text(error)
        expect(page.locator("article table, .kpis")).to_have_count(0)
        expect(page.locator("nav button:disabled")).to_have_count(3)

    def weights(f2):
        expect(page.locator(".tabs span")).to_contain_text("Optimal")
        expect(page.locator("nav button:enabled")).to_have_count(3)
        for fund, weight in [("F1", 1 - f2), ("F2", f2)]:
            row = page.locator("tbody tr").filter(has_text=fund)
            expect(row.locator(".bar")).to_have_text(f"{weight:.2%}")
        print("F2", f"{f2:.2%}")

    def raw(name, data):
        upload(name, data)
        invalid("Infeasible")
        page.get_by_label("As of").select_option(DATE)
        fill("Fund cap %", 100)
        for _ in range(2):
            page.get_by_label("Remove factor").last.click()
        click("Z-score")
        weights(2 / 3)

    def history(first):
        chart = page.locator("svg")
        expect(chart.locator("text")).to_have_count(7)
        expect(chart).not_to_contain_text("01-03")
        for x, date, val in [(0.03, "2026-01-01", first), (0.90, DATE, "1.667")]:
            chart.hover(position={"x": int(chart.bounding_box()["width"] * x), "y": 20})
            expect(page.locator(".legend b")).to_have_text(date)
            expect(page.locator(".legend .gold")).to_have_text("━ Observed " + val)

    page.goto(ARTIFACT.as_uri())
    expect(page.locator("nav .gold")).to_have_text("Synthetic")
    example = (ROOT / "example.csv").read_text()
    upload("example.csv", example)
    expect(page.locator("tbody tr")).to_have_count(12)
    expect(page.get_by_label("As of")).to_have_value("2026-12-15")
    snapshot = page.locator("article table").inner_text()
    scores = {}
    for row in page.locator("tbody tr").all():
        cells = row.locator("td").all_inner_texts()
        scores[cells[0]] = float(cells[3])
    upload("duplicate.csv", example.rstrip() + "\n" + example.splitlines()[1], "Duplicate")
    expect(page.locator("nav .gold")).to_have_text("example.csv")
    assert page.locator("article table").inner_text() == snapshot
    click("Attribution")
    for row in page.locator("tbody tr").all():
        cells = row.locator("td").all_inner_texts()
        total = sum(float(v.split("/")[-1]) for v in cells[1:-1])
        assert scores[cells[0]] == float(cells[-1]), cells
        # Three contributions and their sum each round to three decimal places.
        assert abs(total - scores[cells[0]]) <= .002 + 1e-12, cells
    print("12 fund contributions reconciled")

    upload("hex.csv", SINGLE.replace("F1,1,", "F1,0x10,") + ",,,,,,\n")
    fill("Fund cap %", 100)
    expect(page.locator("tbody tr").filter(has_text="F1").locator("td").nth(4)).to_have_text("16.00%")
    upload("blank.csv", SINGLE.replace("F1,1,", "F1,,"), "Missing or invalid")
    expect(page.locator("nav .gold")).to_have_text("hex.csv")
    expect(page.locator("tbody tr").filter(has_text="F1")).to_contain_text("16.00%")
    print("AC01 PASS")

    raw("single.csv", SINGLE)
    click("MIP · Integer")
    fill("Max holdings", 1)
    weights(0)
    for field, bad, good in [
        ("Min if held %", 0, 10),
        ("Min if held %", 101, 10),
        ("Max holdings", 1.5, 1),
    ]:
        fill(field, bad)
        invalid("Check holding count and minimum position")
        fill(field, good)
        weights(0)
    click("QP · Quadratic")
    fill("Min daily %", 0)
    fill("Concentration penalty λ", 2)
    weights(.625)
    fill("Min daily %", 70)
    invalid("Infeasible")
    print("AC07 PASS")

    raw("dated.csv", PANEL)
    expect(page.locator(".kpis")).to_contain_text("+16.7 bp vs equal")
    history("1.333")
    click("Diagnostics")
    expect(page.locator("tbody tr").first.locator("td")).to_have_text(
        ["Daily liquidity %", ">= 40", "40.00", "0.00", "Binding"]
    )
    click("Allocation")
    click("↑ Higher")
    weights(0)
    click("↓ Lower")
    weights(2 / 3)
    with page.expect_download() as download:
        click("JSON ↓")
    result = json.loads(download.value.path().read_text())
    assert len(result["observations"]) == 4
    assert max(r["date"] for r in result["observations"]) == DATE
    assert abs(result["metrics"]["yield"]["equal"] - 1.5) < 1e-6
    assert abs(result["metrics"]["yield"]["target"] - 5/3) < 1e-6
    for row in result["rows"]:
        assert abs(row["weight"] - (2/3 if row["fund"] == "F2" else 1/3)) < 1e-6

    raw("gap.csv", PANEL.replace("2026-01-01,F2,2,30,80,20,0.2\n", ""))
    history("—")
    page.get_by_label("Statistic", exact=True).select_option("Mean")
    fill("Trailing observations", 2)
    invalid("Incomplete window • F2 • 2026-01-01")
    print("AC08 PASS")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run without Python optimization so all checks execute.")
    print("SHA256", hashlib.sha256(ARTIFACT.read_bytes()).hexdigest())
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium"))
        print("Chromium", browser.version)
        errors = []
        tab = browser.new_page(offline=True, viewport={"width": 1400, "height": 1000})
        tab.set_default_timeout(5000)
        tab.on("pageerror", lambda e: errors.append(str(e)))
        run(tab)
        assert not errors, errors
        browser.close()
