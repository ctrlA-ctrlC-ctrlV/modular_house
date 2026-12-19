# Launch checklist: How We Build page (`/how-we-build`)

Prepared on 2026-12-19 at the end of `specs/014-info-page/implementation-script.md`, task T24, on branch
`014-info-page`. `origin/014-info-page` holds the first 27 commits of the feature (head `9953b1e`), which CI ran
green on 2026-12-18; the later commits, including T20's new verify steps, are not pushed and have not been
through CI.

Status key: **Done** (met, with evidence), **Decided** (settled by the owner; nothing left to do), **Owner**
(needs a decision, copy or asset from the owner), **Manual** (a check only a person can run), **Finding** (a
defect found by the checks, not fixed in this feature).

---

## 1. Open before launch (plan section "8. Open Before Launch")

| # | Item | Status | Detail |
| --- | --- | --- | --- |
| 1.1 | Confirm every figure, layer description and checklist answer against the current specification (the canvas copy is marked draft). | **Owner** | Every figure on the page came from the draft canvas copy (`specs/014-info-page/design/canvas/content.js`). Lists of the figures used: `T03-builder-checklist-data/change-log.md`, `T04-how-we-build-data/change-log.md`, `T17-how-we-build-route/change-log.md` (stats 190mm, 350mm, 100mm, 60 yr; phone +353 83 028 0000). The checklist answers are also published to search engines as the FAQPage structured data (`T18-how-we-build-metadata/change-log.md`), so confirm them before launch. Prices come from the configurator catalogue, not from this copy. |
| 1.2 | Updated Wall and Roof illustrations (Foundation is final); keep one numbered marker per layer and the reserved box sizes. | **Owner** | The wall and roof drawings in `apps/web/public/resource/how-we-build/wall/` and `roof/` are the SVG drafts (`specs/014-info-page/implementation-script.md`, section "Decisions already made", item 10). Replacements must keep the file names, one numbered marker per layer and the `viewBox` sizes; the data test names any layer whose size changes (`T06-layer-drawings/change-log.md`). |
| 1.3 | Hero photograph (plan section "2. Assets"). | **Done** | Supplied on 2026-12-18 and exported as AVIF, WebP and JPEG at 2560 and 1280 wide (`T16-hero-choice/change-log.md`). Remaining choices are in section 3 (crop, source resolution, alt text). |
| 1.4 | Confirm that the quote link should use the existing `product` query parameter rather than a new `size` parameter. | **Decided** | Superseded on 2026-12-18: "Get a Free Quote" opens the quick enquiry form with the picked size, and the enquiry is sent with `sourcePage: 'how-we-build'` (`specs/014-info-page/implementation-script.md`, section "Decisions already made", item 7). No `/contact?product=` link exists on the page (route test `renders no link to /contact?product=`). |
| 1.5 | Usability check with three or four customers aged 45+ on their own phones: switch tab, read a layer, find the quote button. | **Manual** | Not run. See 2.4. |

## 2. Manual checks (plan section "6. Testing", "Manual" bullet)

| # | Check | Status | Detail |
| --- | --- | --- | --- |
| 2.1 | Desktop 1440, tablet 834 and phone 390 against the canvas artboards. | **Done**, with owner items | Automated in `packages/ui/src/test/how-we-build-responsive.test.tsx` (56 cases) and reviewed in screenshots of the built page (`T23-responsive-a11y/change-log.md`). The canvas files only render inside the design tool, so the comparison was against the plan table and the canvas source values. Differences kept or changed for the owner: `T23-responsive-a11y/change-log.md`, section "Canvas mismatches for the owner". |
| 2.2 | VoiceOver (macOS and iOS Safari) and NVDA (Windows) on the tabs and "Now reading". | **Manual** | Not run. Also check the phone checklist with VoiceOver on iOS Safari: if `display: block` drops the table semantics there, explicit `role` attributes are needed (`T14-builder-checklist/change-log.md`). |
| 2.3 | Lighthouse accessibility 100; CLS < 0.05 while drawings swap. | **Done** for page load, **Manual** for swaps | Local Lighthouse 12 (mobile, 412x823) on the built page `http://localhost/how-we-build/`, two runs: accessibility **100** and **100**; CLS **0.002** and **0.040** (the larger is the cookie banner appearing); performance 75 and 82; best practices 96; SEO 92 (see 4.1 and 4.2). Lighthouse measures page load only. Shift during drawing swaps needs a scrolled trace (Chrome Performance panel, "Layout shifts" track) while reading through a part; the drawing box has a fixed height, so none is expected. |
| 2.4 | Usability with customers aged 45+ on their own phones. | **Manual** | Not run (same as 1.5). |
| 2.5 | Analytics events reach Google Analytics. | **Manual** | With "Accept All" chosen, open `/how-we-build`, change tab, scroll through one part, pick a size, press "Get a Free Quote", and copy the checklist; watch GA DebugView or the `collect` requests for `tab_view`, `layer_view`, `reached_end`, `size_pick`, `quote_click` and `checklist_copy` (`T22-analytics-wiring/change-log.md`). |
| 2.6 | Copy button in Safari and Firefox. | **Manual** | The Clipboard API needs a secure context; the selection fallback covers plain-HTTP previews (`specs/014-info-page/T14-builder-checklist/change-log.md`, section "Open for the owner"). |
| 2.7 | House Extensions: spacing of the "See what's inside the walls" link under the Quality & Trust image at 1440, 834 and 390. | **Manual** | Asked in `specs/014-info-page/T19-how-we-build-links/change-log.md`, section "Open for the owner"; the T23 screenshot review covered `/how-we-build` only, so this check has not been made. |
| 2.8 | A layer deep link (for example `/how-we-build#walls-frame`) lands on that layer, not the last one. | **Done** at 1440x900 and 390x844 | On the built site `#walls-frame` made `walls-frame` current at both sizes (`specs/014-info-page/T23-responsive-a11y/change-log.md`, entry "scroll the page container ..."). The T13 concern applies to pages with little content below the explorer; this page has the checklist and quote sections there (`specs/014-info-page/T13-layer-explorer/change-log.md`, section "Open for the owner"). |

## 3. Owner decisions carried from the task logs

Items still open in the tasks' "Open for the owner" sections. Items closed by a later task are not repeated.

| # | Item | Source |
| --- | --- | --- |
| 3.1 | Quote section: the copy, size details and summary label moved from the canvas grey (#b8bcc4) to white; checklist answers 18/30 instead of 18/28; panel lead (17/27), section kickers (14px) and checklist column headings (15px) kept as on the canvas. Confirm. | `T23-responsive-a11y/change-log.md`, "Canvas mismatches for the owner" |
| 3.2 | Focus ring on the dark quote section is ochre, not the accent colour. Confirm. | `T23-responsive-a11y/change-log.md` |
| 3.3 | Dark section colour: the canvas `--night` (#0a0d0e) is used instead of the site's `--brand-bg-dark` (#1a1714), for the stat strip and the quote section. | `T15-size-quote-picker/change-log.md` |
| 3.4 | Hero: the source (2972x1280) is below the 2880x1440 asked for; the crop cuts the second worker on the right; the photograph is decorative (no alt text shown). Confirm or supply. | `T16-hero-choice/change-log.md` |
| 3.5 | Search title and description, which are not in the design copy. Confirm. | `T18-how-we-build-metadata/change-log.md` |
| 3.6 | After "Send another enquiry" the form clears the picked room size (existing behaviour on every page). Keep, or re-apply the size? | `T05B-enquiry-modal-initial-values/change-log.md` |
| 3.7 | "Part 2 of 3" label in the panel, not on the canvas; the current-layer accent bar on the cards, not on the canvas. Confirm both. | `T12-layer-panel/change-log.md`, `T08-layer-card/change-log.md` |
| 3.8 | Phone tab labels shrink to 13px at 320px wide. Shorter labels or two-line tabs? | `T07-layer-tabs/change-log.md` |
| 3.9 | Tablet checklist: keep the table (plan) or stack it (tablet canvas)? Hover colour of the ochre copy button (#e4bc3c) is not on the canvas. | `T14-builder-checklist/change-log.md` |
| 3.10 | Footer label "How we build" sits among title-case items; change to "How We Build"? | `T19-how-we-build-links/change-log.md` |
| 3.11 | In-page links to `#roof` after load do not switch tabs; tab changes do not go through the router. | `T13-layer-explorer/change-log.md` |
| 3.12 | Foundation drawings at 1x: the baked-in callout text is small. Review. | `T06-layer-drawings/change-log.md` |
| 3.13 | Move PromoBanner's `dataLayer` push behind a callback prop, so the UI package has no analytics transport? | `T22-analytics-wiring/change-log.md` |
| 3.14 | Hook signatures: `useDwell`, `useHashSelection` and `useCurrentLayer` keep the positional or options forms fixed by their tasks. Confirm the reading of "Typing rules". | `T09-use-dwell/change-log.md` |
| 3.15 | Merge order: commit `ea10a90` on this branch duplicates `d5d6700` on `fix/house-extension-enquiries`. The comment on `Customer.sourcePage` in `apps/api/prisma/schema.prisma` lists an old set of values; update it with the next schema change. | `T05A-enquiry-source-pages/change-log.md` |

## 4. Findings from the release checks

| # | Finding | Status | Detail |
| --- | --- | --- | --- |
| 4.1 | Lighthouse SEO, `crawlable-anchors`: the hero kicker is an `<a>` with no `href`. | **Finding** | `packages/ui/src/components/HeroWithSideText/HeroWithSideText.tsx:235` renders the subtitle as `<a className="hero-subtitle">`. It predates this feature (added in December 2025) and also affects the Landing page. A non-link element (`<p>` or `<span>`) would fix it; that changes a shared component. |
| 4.2 | Lighthouse best practices, `errors-in-console`: React warns "React does not recognize the `fetchPriority` prop on a DOM element". | **Finding** | From `packages/ui/src/components/OptimizedImage/OptimizedImage.tsx:286` under React 18.3, which does not know the camel-case prop. It predates this feature and appears on every page that renders `OptimizedImage` with priority. |
| 4.3 | `apps/web/lighthouserc.json` collects `http://localhost/<page>/index.html`. On those URLs the client router renders the 404 page over the prerendered page, so the scores measure a 404 swap (a run on `/how-we-build/index.html` showed CLS 0.139 from `main` switching to "404 Page Not Found"). | **Finding** | Use directory URLs (`http://localhost/<page>/`) in the config. The config also uploads to `temporary-public-storage`, which publishes the reports; the T24 runs used `lhci collect` only and uploaded nothing. `/how-we-build` is not in the config's URL list. |
| 4.4 | The later commits have not been through CI: `origin/014-info-page` stops at `9953b1e` (27 feature commits, CI green on 2026-12-18); the branch is about 90 commits ahead of it. | **Owner** | After pushing, watch the first run: the new "Verify build" and "Verify sitemap" steps (T20), and the sitemap host. `sitemap-generator.ts` reads `process.env.HOSTNAME`, which some runners set, while `verify:sitemap` expects `https://modularhouse.ie` (`T20-build-verification/change-log.md`). |

## 5. Release checks run on 2026-12-19

All on commit `8199094` plus the T24 folder, from the repository root, local Postgres on port 5434 (healthy).

| Command | Result |
| --- | --- |
| `pnpm --filter @modular-house/ui test` | `Test Files 67 passed (67)`, `Tests 488 passed | 1 skipped (489)` (unit and Storybook projects, including the a11y-gated stories of the six new components) |
| `pnpm --filter @modular-house/web test:run` | `Test Files 77 passed (77)`, `Tests 679 passed (679)` |
| `pnpm --filter @modular-house/api test:run -- --no-file-parallelism` | `Test Files 63 passed (63)`, `Tests 543 passed (543)`. The local database is already seeded; CI seeds it in `test-api` and `coverage-check` (`.github/workflows/ci.yml`, `pnpm db:seed`). |
| `pnpm lint` | exit 0 |
| `pnpm typecheck` | exit 0 |
| `pnpm build` | exit 0 |
| `pnpm --filter @modular-house/web verify:build` | `All verified routes passed checks.` (8 routes, `404.html` and two favicons; includes `[PASS] /how-we-build verified.`) |
| `pnpm --filter @modular-house/web verify:sitemap` | `Verification SUCCESS. All routes are present in the sitemap.` (`[PASS] Route found: /how-we-build`) |
| `npx lhci collect --staticDistDir=./dist/client --url=http://localhost/how-we-build/ --numberOfRuns=1 --no-lighthouserc` (in `apps/web`, twice) | accessibility 100 / 100; CLS 0.002 / 0.040; performance 75 / 82; best practices 96 / 96; SEO 92 / 92 |
| `graphify update .` | run after the last code change |
