"""Offline acceptance for 0005–0007 using only synthetic observations."""
import json
import os
import shutil
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium"))
    page = browser.new_page(offline=True)
    page.set_default_timeout(5000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(Path("dist/index.html").resolve().as_uri())

    def click(name):
        page.get_by_role("button", name=name, exact=True).click()

    def download(name):
        with page.expect_download() as event:
            click(name)
        return event.value.path().read_text()

    page.get_by_label("Statistic", exact=True).first.select_option("EWMA")
    page.get_by_label("Half-life · sessions").fill("3")
    page.get_by_label("Subtract benchmark").first.select_option("expense")
    click("Frontier")
    click("Run frontier")
    expect(page.locator(".research circle").first).to_be_visible()
    page.locator(".research circle").first.click(force=True)
    assert "marginal" in download("Frontier CSV ↓")
    run = json.loads(download("Research JSON ↓"))
    assert len(run["points"]) == 11 and run["base"]["rows"][0]["parts"][0]["observations"] == 20
    click("Optimize in two passes")
    trial = json.loads(download("Research JSON ↓"))["trial"]
    assert trial["concessionBps"] <= 5.0001
    click("Sensitivity")
    click("Re-solve")
    s = json.loads(download("Research JSON ↓"))
    assert s["check"]["newLimit"] == 41 and s["trial"]["status"] == "Optimal"
    page.get_by_label("Signed change").fill("60")
    click("Re-solve")
    expect(page.locator(".research .red")).to_contain_text("Infeasible")
    rows = "date,fund,yield,daily,weekly,wam,revision,available_at\n"
    rows += "".join(f"2026-01-02,F{i},{i},50,70,20,0,2026-01-02\n" for i in range(4))
    rows += "2026-01-02,F1,99,50,70,20,1,2026-01-03\n"
    page.locator("input[type=file]").first.set_input_files(
        {"name": "versions.csv", "mimeType": "text/csv", "buffer": rows.encode()})
    expect(page.locator("nav")).to_contain_text("versions.csv")
    replay = json.loads(download("JSON ↓"))
    assert len(replay["observations"]) == 4
    assert all(x["revision"] == 0 for x in replay["observations"])
    assert not errors, errors
    browser.close()
    print("PASS historical inputs, frontier, selection, sensitivity and revision isolation")
