"""Exercise the built terminal using only synthetic data and an offline browser."""
import csv
import io
import json
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright


def near(a, b):
    assert abs(a - b) < 1e-5, (a, b)


def exercise(page):
    def click(name):
        page.get_by_role("button", name=name, exact=True).click()

    def field(name):
        return page.get_by_label(name, exact=True)

    def download(name):
        with page.expect_download() as ev:
            click(name)
        return ev.value.path().read_text()

    def book():
        expect(page.locator(".tabs span")).to_contain_text("Optimal")
        return json.loads(download("JSON ↓"))["rebalance"]

    def upload(text):
        field("Holdings CSV").set_input_files(
            {"name": "holdings.csv", "mimeType": "text/csv", "buffer": text.encode()}
        )

    page.goto(Path("dist/index.html").resolve().as_uri())
    page.set_default_timeout(5000)
    click("Trading")
    names = ["Alder Treasury", "Beacon Government", "Cobalt Prime", "Delta Federal", "Elm Treasury"]
    header = "date,fund,shares,nav\n"
    positions = "".join(f"2026-12-15,{n},100,2\n" for n in names)
    upload(header + positions)
    expect(field("Sale unit Alder Treasury")).to_have_value("none")
    upload(header + positions + positions)
    expect(page.locator(".trade p.red")).to_contain_text("duplicate")
    assert field("Only sell specified amounts").is_checked()
    unit = field("Sale unit Alder Treasury")
    size = field("Sale size Alder Treasury")
    for method, qty in [("shares", 10.25), ("percent", 10.25), ("usd", 20.5)]:
        unit.select_option(method)
        size.fill(str(qty))
        r = book()
        near(r["sellUsd"], 20.5)
        near(r["buyUsd"], 20.5)
        near(r["details"][0]["targetShares"], 89.75)
    size.fill("201")
    expect(page.locator(".error")).to_contain_text("exceeds")
    expect(page.locator("nav button:disabled")).to_have_count(3)
    size.fill("20.5")
    click("Withdraw planned sales")
    near(book()["buyUsd"], 0)
    click("Reinvest proceeds")
    unit.select_option("all")
    near(book()["details"][0]["targetShares"], 0)
    for method, qty in [("percent", "10"), ("usd", "100")]:
        field("Withdrawal unit").select_option(method)
        field("Withdrawal size").fill(qty)
        click("Apply across holdings")
        r = book()
        near(r["flowUsd"], -100)
        near(r["sellUsd"], 100)
        near(r["turnoverPct"], 0)
        for leg in r["details"][:5]:
            near(leg["soldShares"], 10)
    click("Sell all & reinvest")
    field("Buy cost bp").fill("10")
    field("Sell cost bp").fill("20")
    for mode in ["LP · Linear", "MIP · Integer", "QP · Quadratic"]:
        click(mode)
        r = book()
        near(r["sellUsd"], 1000)
        near(r["buyUsd"], 1000)
        near(r["costUsd"], 3)
        near(r["turnoverPct"], 100)
    legs = list(csv.DictReader(io.StringIO(download("Trade CSV ↓"))))
    near(sum(float(x["soldUsd"]) for x in legs), 1000)
    assert "Indicative trades" in download("HTML ↓")
    assert "trade_soldShares" in download("CSV ↓")
    field("Turnover cap %").fill("99")
    expect(page.locator(".error")).to_contain_text("turnover")
    field("Turnover cap %").fill("100")
    click("Mandates")
    click("＋ Add rule")
    field("Measure").select_option("__weight")
    field("Comparison").select_option("<=")
    field("Limit").fill("10")
    page.locator(".mandates summary").click()
    click("Linden Prime")
    click("Add filter")
    field("Filter field").select_option("yield")
    field("Threshold").fill("2")
    expect(page.locator(".mandate-result")).to_contain_text("Binding")
    field("Enforcement").select_option("Soft")
    field("Points per unit").fill("0.00001")
    expect(page.locator(".mandate-result")).to_contain_text("Soft breach")
    result = json.loads(download("JSON ↓"))
    assert result["mandates"]["penalty"] > 0
    near(result["rebalance"]["sellUsd"], 1000)
    assert "Linden Prime" in download("HTML ↓")
    field("Threshold").fill("999")
    expect(page.locator(".error")).to_contain_text("No funds match")
    print("PASS: sized sales, redemptions, reinvestment, all modes, reports and filtered mandates")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Enable assertions")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
        page = browser.new_page(offline=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        exercise(page)
        assert not errors, errors
        browser.close()
