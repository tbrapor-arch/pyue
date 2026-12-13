# Reader maintenance

The canonical source for Sinitic core 1.0.0 is `tbrapor-arch/tsehtu/app/src/sinitic-core.js`. Each reader keeps an identical, reviewed copy in its own tree. The SHA-256 of this release is `b7026de343085985420393d69acdc40c88ae2719c04beabb93908f617beb876a`. No app downloads code from another repository at runtime or build time.

Edit shared list selection, unscheduled recall, common backup validation and storage warnings in the canonical module. For a release, update its version, compare SHA-256 across the four copies, and run both smoke tests in each app. Keep script-specific word rendering in the local `recallFields` adapter. The Python builder inlines the module at the unique SINITIC_CORE marker before the site builder computes the CSP hashes.

Keep the existing per-app storage prefixes and signed list timestamps. Preserve unknown dictionary IDs during import so older and newer courses can exchange backups. Never put private credentials in progress exports. The legacy study-hub route opens personal lists. Practice remains opt-in.

## Verification

Run the repository build, then run these commands from the repository root with Python Playwright and Chromium installed. Set CHROME to a local Chrome executable if needed.

```sh
python tools/course_search_smoke.py app/dist/index.html
python tools/personal_study_smoke.py app/dist/index.html
```

The tests use disposable browser contexts. They cover search and recall, list removal, backup restoration, storage failure reporting and the absence of the weekly dashboard. Also test the published HTML with the same commands and the downloaded page path.

In GitHub Pages settings select GitHub Actions as the source. Check that the release commit has only one Pages publisher. If the repository README appears, inspect the Pages source before retrying.
