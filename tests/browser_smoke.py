"""Run the built cost planner under its normal project path."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import shutil
import tempfile
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(page, url, width, screenshots):
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda req: requests.append(req.url))
    # The shared production script requires the CoolCode origin.
    page.route("**/assets/tool-metrics.js", lambda route: route.fulfill(content_type="application/javascript", body=""))
    page.set_default_timeout(5000)
    page.goto(url)
    get = page.locator
    text = lambda selector: get(selector).inner_text()
    assert get("#internet").bounding_box()["y"] < 760
    assert text("#saving") == "$180.00"
    assert text("#payback") == "Jun · Year 1"
    assert text("#year-two") == "$300.00 saved"
    assert "$100.00" in text("#limit")
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    page.screenshot(path=str(screenshots / f"start-{width}.png"))
    get("#internet").fill("100")
    assert text("#saving") == "$0.00"
    get("#internet").fill("85")
    get("#stream-1 .all-months").click()
    assert text("#saving") == "$60.00"
    get("#stream-1 .months button").nth(3).click()
    assert text("#saving") == "$80.00"
    get("#restore").click()
    if width < 930:
        get("#jump").click()
        assert get("#verdict").bounding_box()["y"] < 150
    get("#yr2").click()
    assert "$300.00" in text("#bills-total")
    get("#chart button").nth(3).click()
    assert "Apr" in text("#point") and "Sports pass" not in text("#point")
    assert text("#bills-body .selected th") == "Apr"
    if width < 930:
        assert get("#bills .scroll").evaluate("(div) => div.scrollWidth === div.clientWidth")
        get("#detail-toggle").check()
        assert get("#bills-body tr:first-child td").nth(1).is_visible()
        get("#detail-toggle").uncheck()
    get("#next-year").click()
    assert "Year 1" in text("caption")
    get("#start").select_option("12")
    assert text("#bills-body tr:first-child th") == "Dec"
    assert text("#stream-1 .months button:first-child") == "Dec"
    get("#internet-change").check()
    get("#internet-after").select_option("12")
    get("#internet-rate").fill("125.50")
    assert text("#year-two") == "$186.00 extra"
    assert "24 months" in text("#payback")
    get("#internet-rate").fill("-1")
    assert get("#problem").is_visible() and get("#results").is_hidden()
    assert get("#internet-rate").get_attribute("aria-invalid") == "true"
    get("#internet-change").uncheck()
    assert text("#saving") == "$180.00"
    get("#cable").fill("")
    assert get("#bill-warning").is_visible()
    get("#cable").fill("150")
    get("#blank").click()
    assert text("#saving") == "$0.00" and get(".stream").count() == 0
    get("#restore").click()
    get("#add").click()
    injected = '<img src=x onerror="alert(1)">'
    get("#stream-2 input").first.fill(injected)
    get("#stream-2 input").last.fill("14.99")
    assert injected in text("#point") and not get("#point img").count()
    assert text("#saving") == "$0.12"
    get("#stream-2 .remove").click()
    assert text("#saving") == "$180.00"
    get("#add-item").click()
    get("#list textarea").last.fill("My local baseball team")
    box = get("#list input[type=checkbox]").last
    box.check()
    assert text("#remaining") == "3 to check"
    get("#list textarea").last.fill("My local radio station")
    assert not box.is_checked()
    assert text("#remaining") == "4 to check"
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    page.screenshot(path=str(screenshots / f"plan-{width}.png"), full_page=True)
    with page.expect_download() as download:
        get("#csv").click()
    contents = download.value.path().read_text()
    assert len(contents.splitlines()) == 25
    assert "My local" not in contents and "480.00" in contents
    page.emulate_media(media="print")
    page.evaluate('window.dispatchEvent(new Event("beforeprint"))')
    assert get("#paper table").count() == 2 and "My local radio station" in text("#paper")
    assert get("#planner").is_hidden()
    page.emulate_media(media="screen")
    page.evaluate('window.dispatchEvent(new Event("afterprint"))')
    assert not page.evaluate("localStorage.length || sessionStorage.length")
    assert not [r for r in requests if "?" in r or r.startswith("https:")]
    assert not errors, errors


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "cordcutbench")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
                url = f"http://127.0.0.1:{server.server_port}/cordcutbench/"
                for width, height in ((1280, 960), (360, 800)):
                    page = browser.new_page(viewport={"width":width, "height":height})
                    exercise(page, url, width, screenshots)
                    page.close()
                browser.close()
        finally:
            server.shutdown()
            server.server_close()
    print("Desktop and phone checks passed for pricing, rotation, chart, checklist, CSV and print.")


if __name__ == "__main__":
    main()
