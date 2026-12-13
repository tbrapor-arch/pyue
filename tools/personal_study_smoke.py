"""Run with Playwright and Chromium after building the app. Uses a disposable browser."""
import os
import sys
import json
from pathlib import Path
from playwright.sync_api import sync_playwright


def check(page):
    find = page.locator
    page.goto("https://localhost/#course-find?grammar=1")
    find("#findGrammar").wait_for()
    assert find("#findGrammar").is_checked()
    count = page.evaluate("DATA.lessons.flatMap(l => l.notes).filter(n => n.topic === 'grammar').length")
    assert find("#findCount").inner_text().startswith(str(count) + " ")
    find("#findQuiz").click()
    find("#findReveal").click()
    find("#findStop").click()
    find("#findGrammar").uncheck()
    find("#findRows .tok").first.click()
    if not find("#findWord").is_visible():
        find("#findRows .tok").first.click()
    find("#sheet summary").last.click()
    name = 'Tea & <rice>'
    box = page.get_by_label("New list name")
    box.fill(name)
    box.press("Enter")
    find("[data-personal]").first.wait_for()
    box.fill("Market")
    box.press("Enter")
    assert find("[data-personal]:checked").count() == 2
    find('#sheet [data-go="study-hub"]').click()
    find("#main [data-go^=recall-]").first.wait_for()
    assert name in find("#main").inner_text()
    assert "Last 7 days" not in find("#main").inner_text()
    assert "day streak" not in find("#main").inner_text()
    assert page.evaluate("document.documentElement.scrollWidth <= 375")
    page.reload()
    find("#main [data-go^=recall-]").first.click()
    before = page.evaluate("JSON.stringify(deck)")
    find("#wordShow").click()
    find("#wordMiss").click()
    find("#wordRetry").click()
    find("#wordShow").click()
    find("#wordOK").click()
    assert "1 / 1" in find("#main").inner_text()
    assert before == page.evaluate("JSON.stringify(deck)")
    find("#main [data-go^=list-]").first.click()
    find("[data-rm]").first.click()
    assert page.evaluate("personalLists().length") == 1
    page.goto("https://localhost/#settings")
    with page.expect_download() as download:
        find("#exp").click()
    saved = json.loads(download.value.path().read_text())
    assert len(saved["lists"]) == 2
    page.evaluate("localStorage.clear()")
    page.reload()
    page.on("dialog", lambda dialog: dialog.accept())
    find("#imp-file").set_input_files({"name": "progress.json", "mimeType": "application/json",
                                       "buffer": json.dumps(saved).encode()})
    page.wait_for_function("personalLists().length === 1")
    page.reload()
    page.wait_for_function("personalLists().length === 1")
    page.evaluate("""() => {
      const original = Storage.prototype.setItem;
      try {
        Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); };
        if (store.set('days', []) !== false) throw new Error('Silent write failure');
      } finally { Storage.prototype.setItem = original; }
    }""")
    find("#storage-alert").wait_for()
    assert page.evaluate("""() => {
      try { checkProgress({lists: {a: {w: {b: 'invalid'}}}}); }
      catch { return true; }
      return false;
    }""")


if __name__ == "__main__":
    html = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "app/dist/index.html"
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROME"))
        page = browser.new_page(viewport={"width": 375, "height": 812}, service_workers="block")
        page.set_default_timeout(15000)
        errors = []
        page.on("pageerror", lambda error: (errors.append(str(error)), print(error)))
        page.route("**/*", lambda route: route.fulfill(path=html, content_type="text/html; charset=utf-8")
                   if route.request.url.split("#")[0] == "https://localhost/" else route.abort())
        check(page)
        assert not errors, errors
        print("Study, lists, recall and backup passed")
        browser.close()
