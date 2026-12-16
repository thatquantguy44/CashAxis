"""Synthetic forecast activation and isolation."""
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

    before = report()
    click("Forecast")
    field("Enable forecast").check()
    field("Calendar days").fill("4")
    field("Additional cash USD").fill("20")
    click("Add event")
    field("Start date").fill("2026-12-16")
    click("Run forecast")
    plan = json.loads(download("Forecast JSON"))
    assert plan["status"] == "Optimal", plan
    near(plan["days"][0]["sell"], 80)
    near(plan["days"][1]["receipt"], 80)
    field("Past dealing cutoff today").check()
    assert not page.get_by_text("Forecast JSON").count()
    click("Run forecast")
    failed = json.loads(download("Forecast JSON"))
    assert failed["status"] == "Infeasible"
    assert "invested" not in failed["days"][0]
    assert report() == before
    field("Enable forecast").uncheck()
    assert not page.get_by_text("Forecast JSON").count()
    assert report() == before
    field("Enable forecast").check()
    expect(field("Additional cash USD")).to_have_value("20")
    click("Clear forecast")
    expect(field("Enable forecast")).not_to_be_checked()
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
        print("PASS forecast activation and reconciliation")
