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

## Course loading and search

The canonical modules are in `tbrapor-arch/tsehtu/app/src`. Copy the same files to the other readers when upgrading. The 1.0 release hashes are listed below.

| File | SHA-256 |
| --- | --- |
| reader-data.js | f67ce25c9a908087d7106181ef764688e9a0a14d2b6a5a873426e84a59e6cf04 |
| course-search.js | 0a691462fe52efdbc4ca59728d01785de6e800e50f71cee4aa950ad965ad60c3 |

The builder embeds two inert JSON blocks in the same HTML and escapes less-than signs. Keep the dictionary in `reader-lexicon` and the rest of the course in `app-data`. Use `DATA.dict` as before. The first access parses the dictionary, discards its temporary DOM block and retains the mutable object. This defers processing, while the initial download still includes all entries. A direct lesson link, an active deck or private content may need the dictionary immediately.

Keep language policy in `courseLanguage()` beside the lesson renderer. This adapter supplies the lesson label, readings, searchable fields, sentence markup and playback. The common module handles filters, note references, pagination, links and practice. Check title readings in all three spelling modes when changing the Shanghainese home page. Its full text index is created on the first dictionary search.
