# Change log: T24 Release checks and launch list

## [2026-12-19T10:00:00+00:00] - docs(014-info-page): record the how we build release checks and launch list

**Outcome sought:** all checks below run and are recorded; `specs/014-info-page/T24-release-checks/
launch-checklist.md` lists every item of plan section 8 with its status, plus the manual checks of plan section
"6. Testing" (VoiceOver and NVDA, Lighthouse accessibility 100, CLS < 0.05, usability with customers aged 45+) for
the owner.
**Sources:** `specs/014-info-page/plan.md`, section "7. Task Order", step 8, section "8. Open Before Launch" and
section "6. Testing"; `specs/014-info-page/implementation-script.md`, section "Checks before finishing a phase";
the "Open for the owner" sections of every task change log in `specs/014-info-page/`.

### Red
- Not applicable: T24 adds no code. Its checks are recorded as they ran.

### Green
- Files changed: `specs/014-info-page/T24-release-checks/launch-checklist.md` (new),
  `specs/014-info-page/T24-release-checks/change-log.md` (new), `specs/014-info-page/implementation-script.md`
  (T24 ticked).

### Checks
- All results are in `launch-checklist.md`, section 5. In short: UI 488 passed (1 skipped), web 679 passed, API
  543 passed, lint, typecheck and build exit 0, `verify:build` (11 routes) and `verify:sitemap` pass.
- Lighthouse, run locally with `lhci collect` only (no upload), on `http://localhost/how-we-build/`, twice:
  accessibility 100 and 100, CLS 0.002 and 0.040.
- `graphify update .` run after the last code change.

### Deviations
- **One Lighthouse run discarded.** The first run used `http://localhost/how-we-build/index.html`, the URL form of
  `apps/web/lighthouserc.json`. The client router does not match that path and rendered the 404 page over the
  prerendered page (CLS 0.139, shift on `main#template__main-content`, label "404 Page Not Found"). The two runs on
  the directory URL are the ones recorded. The URL problem in the shared config is finding 4.3.
- **The repository Lighthouse config was not used.** It uploads reports to `temporary-public-storage`, which
  publishes them; `lhci collect` was run with `--no-lighthouserc` and the page URL instead.
- **The tracked `.lighthouseci/` folder was briefly deleted.** `apps/web/.lighthouseci/` is committed with older
  reports. After the first run the folder was removed as scratch output, then restored with
  `git checkout -- apps/web/.lighthouseci`; later runs restored it the same way and cleaned the new files. The run
  reports are kept outside the repository. `git status` was clean afterwards.
- The API suite is not in the Phase 6 check list; it was run because the branch changes `apps/api` (T05A).
- CLS during drawing swaps is not measured: Lighthouse covers page load only. It is listed as a manual check
  (launch checklist 2.3).

### Open for the owner
- Everything in `launch-checklist.md` marked **Owner**, **Manual** or **Finding**. The four findings are 4.1 (hero
  kicker anchor without `href`), 4.2 (`fetchPriority` console warning), 4.3 (Lighthouse config URLs and public
  upload) and 4.4 (CI has not run; push and watch the first run). None of them was introduced by this feature
  except that 4.4 covers its new CI steps.
