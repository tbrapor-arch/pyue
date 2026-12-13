"""Run after the app build with Python Playwright and Chromium installed."""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright


def check(page):
    find = page.locator
    page.goto("https://localhost/")
    # The dictionary is embedded for offline use, but not parsed on a fresh home page.
    assert page.evaluate("typeof Object.getOwnPropertyDescriptor(DATA, 'dict').get === 'function'")
    assert find("#reader-lexicon").count() == 1
    find('[data-go="course-find"]').click()
    query = find("#findQuery")
    query.fill("m goi")
    find("#findRows .tok").first.wait_for()
    assert page.evaluate("document.documentElement.scrollWidth <= 375")
    find("#findNotes").check()
    assert not find("#findQuiz").is_visible()
    query.fill("")
    find("#findRows .card").first.wait_for()
    find("#findNotes").uncheck()
    find("#findDone").check()
    find("#findRows .empty").wait_for()
    page.evaluate("done.add(101)")
    find("#findDone").uncheck()
    find("#findDone").check()
    assert page.evaluate("Array.from(document.querySelectorAll('#findRows [data-go]'), b => b.dataset.go).every(x => x === 'lesson-101')")
    before = page.evaluate("JSON.stringify(localStorage)")
    find("#findQuiz").click()
    for i in range(10):
        find("#findReveal").click()
        find("#findGood" if i else "#findAgain").click()
        if find("#findRetry").count():
            break
    find("#findRetry").click()
    find("#findReveal").click()
    find("#findGood").click()
    find("#findStop").click()
    assert page.evaluate("JSON.stringify(localStorage)") == before
    find("#findRows [data-go]").first.click()
    page.wait_for_url("**/#lesson-101")
    assert page.evaluate("Object.keys(DATA.dict).length > 0 && DATA.dict === DATA.dict")
    assert find('#reader-lexicon').count() == 0
    page.go_back()
    find("#findDone").wait_for()
    assert find("#findDone").is_checked()


if __name__ == "__main__":
    html = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "app/dist/index.html"
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROME"))
        page = browser.new_page(viewport={"width": 375, "height": 812}, service_workers="block")
        page.set_default_timeout(8000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("**/*", lambda route: route.fulfill(path=html, content_type="text/html; charset=utf-8")
                   if route.request.url.split("#")[0] == "https://localhost/" else route.abort())
        check(page)
        assert not errors, errors
        print("Course search and recall passed")
        browser.close()
