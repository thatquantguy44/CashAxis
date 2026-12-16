"""Synthetic, offline acceptance of a saved, mandate-constrained cash raise."""
import csv
import io
import json
import os
import shutil
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def near(actual, expected, tolerance=1e-6):
    if abs(float(actual) - expected) > tolerance:
        raise AssertionError((actual, expected))


def exercise(page):
    def click(name):
        page.get_by_role("button", name=name, exact=True).click()

    def field(name):
        return page.get_by_label(name, exact=True)

    def download(name):
        with page.expect_download() as event:
            click(name)
        return event.value.path().read_bytes()

    def report():
        expect(page.locator(".tabs span")).to_contain_text("Optimal")
        return json.loads(download("JSON ↓"))

    def upload(locator, name, data, mime="text/csv"):
        locator.set_input_files({"name": name, "mimeType": mime, "buffer": data})

    # U10 in the User Guide uses the separate five-position demo.
    click("Trading")
    field("Holdings CSV").set_input_files("docs/model/assets/holdings.csv")
    field("Cash unit").select_option("usd")
    field("Cash requested").fill("100")
    click("Optimize cash raise")
    demo = report()
    near(demo["config"]["amount"], 900)
    near(demo["rebalance"]["sellUsd"], 100)
    near(demo["rebalance"]["buyUsd"], 0)
    page.reload()

    upload(page.locator("header input[type=file]"), "pair.csv",
           b"date,fund,yield,daily,weekly,wam\n"
           b"2026-01-02,F1,1,60,80,20\n"
           b"2026-01-02,F2,2,30,80,20\n")
    expect(page.locator("nav .gold")).to_have_text("pair.csv")
    field("Fund cap %").fill("100")
    field("Remove factor").last.click()
    click("Z-score")
    near(report()["metrics"]["yield"]["target"], 5 / 3)

    # Infeasibility analysis must never apply its suggested relaxation.
    click("Diagnostics")
    field("Min daily %").fill("70")
    expect(page.locator(".error")).to_contain_text("Infeasible")
    click("Analyze limits")
    expect(page.locator(".limit-review")).to_contain_text("Conflict")
    review = csv.DictReader(io.StringIO(download("Limit review CSV ↓").decode("utf-8-sig")))
    daily = next(row for row in review if row["id"] == "daily")
    near(daily["original"], 70)
    near(daily["proposed"], 60, 0.001)
    expect(field("Min daily %")).to_have_value("70")
    expect(page.locator("nav button:disabled")).to_have_count(3)
    field("Min daily %").fill("40")

    # A group ceiling binds before the withdrawal. A restriction overrides it.
    click("Mandates")
    click("Groups and eligibility")
    field("Group name").fill("Reserve")
    page.get_by_role("combobox", name="Group type", exact=True).select_option("family")
    field("Member F2").check()
    click("Save group")
    click("＋ Add rule")
    field("Measure").select_option("__weight")
    field("Comparison").select_option("<=")
    page.get_by_role("combobox", name="Fund group", exact=True).select_option("Reserve")
    field("Limit").fill("55")
    near(report()["metrics"]["yield"]["target"], 1.55)
    field("Restrict F2").check()
    near(report()["metrics"]["yield"]["target"], 1)
    field("Restrict F2").uncheck()

    # Two $200 positions. Raise $20 only from F1 in $10 increments.
    click("Trading")
    upload(field("Holdings CSV"), "opening.csv",
           b"date,fund,shares,nav\n2026-01-02,F1,100,2\n2026-01-02,F2,100,2\n")
    click("MIP · Integer")
    page.get_by_text("Fund trading terms", exact=True).click()
    field("Increment USD F1").fill("10")
    field("Sell bp F1").fill("20")
    field("Lock F2").check()
    field("Cash unit").select_option("usd")
    field("Sale universe").select_option("manual")
    field("Sell from F1").check()
    field("Cash requested").fill("20")
    click("Optimize cash raise")
    raised = report()
    ledger = raised["rebalance"]
    near(raised["config"]["amount"], 380)
    near(ledger["sellUsd"], 20)
    near(ledger["buyUsd"], 0)
    near(ledger["costUsd"], 0.04)
    legs = {row["fund"]: row for row in ledger["details"]}
    near(legs["F1"]["soldShares"], 10)
    near(legs["F2"]["targetUsd"], 200)
    near(raised["metrics"]["yield"]["target"], 1 + 200 / 380)
    # A later sale cannot fund an earlier cash deadline.
    field("Sell day F1").fill("2")
    expect(page.locator("nav button:disabled")).to_have_count(3)
    field("Withdrawal day").fill("2")
    raised = report()
    settlements = list(csv.DictReader(io.StringIO(download("Settlement CSV ↓").decode("utf-8-sig"))))
    near(settlements[-1]["day"], 2)
    near(settlements[-1]["balanceUsd"], 0)
    near(settlements[-1]["salesUsd"], 20)
    field("Cash requested").fill("21")
    click("Optimize cash raise")
    expect(page.locator("nav button:disabled")).to_have_count(3)
    field("Cash requested").fill("20")
    click("Optimize cash raise")
    expect(page.locator(".tabs span")).to_contain_text("Optimal")

    click("Scenarios")
    field("Account").fill("Cash desk")
    field("Mandate").fill("Treasury")
    field("Scenario name").fill("Withdrawal")
    field("Keep on device").check()
    click("Save version")
    saved = download("Export A JSON")
    first = json.loads(saved)
    assert first["name"] == "Withdrawal" and first["version"] == 1
    assert first["config"] == raised["config"]
    assert first["runId"] == raised["runId"]
    field("Keep on device").uncheck()
    click("Trading")
    field("Cash unit").select_option("usd")
    field("Cash requested").fill("30")
    click("Optimize cash raise")
    field("Min daily %").fill("43")
    click("Scenarios")
    click("Save version")
    sales = page.locator(".scenarios tbody tr").filter(has_text="Sales USD")
    expect(sales.locator("td")).to_have_text(["Sales USD", "30.00", "20.00", "30.00", "-10.00"])
    second = download("Export A JSON")
    assert json.loads(second)["version"] == 2
    assert json.loads(second)["runId"] != first["runId"]
    page.reload()
    click("Scenarios")
    # Only the opted-in version survives. Restore, then test portable import.
    assert json.loads(download("Export A JSON")) == json.loads(saved)
    click("Load A")
    restored = report()
    assert restored["config"] == raised["config"]
    near(restored["rebalance"]["sellUsd"], 20)
    near(restored["objective"], raised["objective"])
    click("Scenarios")
    tampered = json.dumps({**first, "name": "Tampered"}).encode()
    upload(field("Import scenario JSON"), "bad.json", tampered, "application/json")
    expect(page.locator(".scenarios [role=alert]")).to_contain_text("checksum")
    assert json.loads(download("Export A JSON")) == first
    upload(field("Import scenario JSON"), "other.json", second, "application/json")
    expect(page.locator(".scenarios [role=status]")).to_contain_text("Saved v2")
    click("Load A")
    expect(field("Min daily %")).to_have_value("43")
    final = report()
    near(final["rebalance"]["sellUsd"], 30)
    assert final["runId"] == json.loads(second)["runId"]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run without Python optimization")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium"))
        page = browser.new_page(offline=True, viewport={"width": 1440, "height": 1000})
        page.set_default_timeout(6000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(Path("dist/index.html").resolve(strict=True).as_uri())
        exercise(page)
        assert not errors, errors
        browser.close()
        print("PASS conflict analysis, group limits, cash tickets, versioning and replay")
