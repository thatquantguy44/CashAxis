"""AC10. Run from a built checkout with python and system Chromium available."""
import hashlib
import os
import shutil
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def main():
    artifact = Path("dist/index.html").resolve(strict=True)
    print("SHA256", hashlib.sha256(artifact.read_bytes()).hexdigest())
    requests, sockets, errors = [], [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium"))
        print("Chromium", browser.version)
        context = browser.new_context(offline=True, service_workers="block")
        context.on("request", lambda request: requests.append(request.url))
        page = context.new_page()
        page.on("websocket", lambda socket: sockets.append(socket.url))
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.goto(artifact.as_uri())
        if page.evaluate("navigator.onLine"):
            raise RuntimeError("Browser is online")
        for label, count, net in [
            ("LP · Linear", 4, "4.16%"),
            ("MIP · Integer", 4, "4.16%"),
            ("QP · Quadratic", 10, "4.12%"),
        ]:
            page.get_by_role("button", name=label, exact=True).click()
            mode = label.split()[0]
            expect(page.locator(".tabs")).to_contain_text(f"Optimal · {mode}")
            expect(page.locator("tbody tr.held")).to_have_count(count)
            expect(page.locator(".kpis strong").first).to_have_text(net)
            print(mode, "Optimal", count, "holdings", net, "net yield")
        context.close()
        browser.close()
    print("Requests", requests, "WebSockets", sockets, "Errors", errors)
    if errors or sockets or requests != [artifact.as_uri()]:
        raise RuntimeError("Unexpected network activity or browser failure")


if __name__ == "__main__":
    main()
