# Review log: T19 Navigation and contextual links

## 2026-12-18 - T19 (baseline: 59ed7f7, reviewed: 35dac6c)

T19 - PASS-WITH-NITS - the header, footer, garden room and house extension links are in place through existing props
and data, each is tested by accessible name and `href`, and each test fails when its link is reverted; one nit on
the third `FooterCTA` action on House Extensions.

**Done when, line by line:**
- [x] Outcome: "How We Build" in the header nav list - `apps/web/src/components/Header.tsx:62-63`, a `MenuItem`
  after "House Extensions" and before "Contact", added to the existing `menuItems` array passed to `UIHeader`. Label
  and path come from `apps/web/src/data/how-we-build-links.ts`. Matches plan.md (`specs/014-info-page/plan.md`),
  section "3.1 Reused", Header row ("Add nav item \"How We Build\"").
- [x] Outcome: "How we build" in the footer - `apps/web/src/components/Footer.tsx:17-18`, a `NavLink` after "House
  Extensions" in the list passed through the existing `navLinks` prop. Sentence case as plan.md, section "3.1
  Reused", Footer row writes it. The rename `NAV_LINKS_WITH_COOKIE_POLICY` -> `FOOTER_NAV_LINKS` is local; the only
  other hits are build output (`apps/web/dist`, `apps/web/coverage`), not source.
- [x] Outcome: "See what's inside the walls" on `GardenRoom.tsx` - `apps/web/src/routes/GardenRoom.tsx:420-426`, a
  router `Link` in a third paragraph of the `introText` ReactNode of the "Why Steel Frame" `FeatureSection`
  (`FeatureSectionProps.introText?: React.ReactNode`, `packages/ui/src/components/FeatureSection/FeatureSection.tsx:118`).
- [x] Outcome: same link on `HouseExtension.tsx` - `apps/web/src/data/house-extension-data.ts:319-328`, a third
  `FooterCTAAction` (`variant: 'ghost'`) rendered by the page's existing `renderLink`, which maps internal hrefs to a
  router `Link` (`apps/web/src/routes/HouseExtension.tsx:110`). The route file changes only in a comment
  (`:309-312`).
- [x] Outcome: placed through existing props or data, not by editing shared markup -
  `git diff --name-only 59ed7f7 35dac6c -- packages` is empty. All four placements use props or data the components
  already accept (`menuItems`, `navLinks`, `introText`, `actions`).
- [x] Test first: each link exists with the correct `href` and accessible name -
  `apps/web/src/test/components/how-we-build-links.test.tsx`, 5 tests, using `getByRole('link', { name })` and
  `toHaveAttribute('href', '/how-we-build')`. The expected path and label are restated in the test rather than
  imported from `how-we-build-links.ts`, so the test is an independent oracle. Revert runs (baseline content of one
  file at a time, then `git checkout --`):
  - `Header.tsx` reverted: 2 failed (both header tests), 3 passed.
  - `Footer.tsx` reverted: 1 failed (`adds "How we build" to the footer navigation`), 4 passed.
  - `GardenRoom.tsx` reverted: 1 failed (`links the garden room page to /how-we-build`), 4 passed.
  - `house-extension-data.ts` reverted: 1 failed (`links the house extension page to /how-we-build`), 4 passed.
  `git status --short` was clean after the restores.
- [x] Done when: tests pass - see the re-run below.

**Re-run by the reviewer:** (in `apps/web`) `npx vitest run src/test/components/how-we-build-links.test.tsx
src/test/components/footer-cookie-link.test.tsx src/test/routes` -> `Test Files 13 passed (13)`, `Tests 67 passed
(67)`. `pnpm --filter @modular-house/web typecheck` (app and `tsconfig.node.json`) -> exit 0.
`pnpm --filter @modular-house/web lint` -> exit 0.

**Typing audit:** `any` found: none in code. The grep
`git diff 59ed7f7 35dac6c | grep -nE "\bany\b|as unknown as|@ts-(ignore|expect-error)"` has two hits, both the
English word "any" in comments (`house-extension-data.ts` "without any change", `how-we-build-links.ts` "so any
file"). No `as` casts, non-null `!` or `@ts-` directives were added. `unknown` uses: none. The constants in
`how-we-build-links.ts` are `SCREAMING_SNAKE_CASE` string literals; `FOOTER_CTA_ACTIONS` keeps its existing
`FooterCTAAction[]` type.

**Diff audit:** `git diff --name-only 59ed7f7 35dac6c` lists 9 files; each is named in the change log: yes
(`Footer.tsx`, `Header.tsx`, `house-extension-data.ts`, `how-we-build-links.ts`, `GardenRoom.tsx`,
`HouseExtension.tsx`, `how-we-build-links.test.tsx`, the change log, `implementation-script.md` T19 box and note).
Dependency or lockfile changes: none.

**Document references:** the new file header (`how-we-build-links.ts`), the test header, the inline comments in
`Header.tsx`, `Footer.tsx`, `GardenRoom.tsx` and `house-extension-data.ts`, and the change log all name the
document with its directory and section (`specs/014-info-page/plan.md`, sections "3.1 Reused" and "4. Page and
Routing"; `specs/014-info-page/design/README.md`, section "Page copy outside `content.js`";
`specs/014-info-page/implementation-script.md`, section "Worklist", task T19). The plan sections were checked: the
Header row, the Footer row and the last bullet of section 4 say what the references claim.

**Placement (user's point of view):**
- Header and footer: placed after "House Extensions", next to the products the page explains. Sound.
- Garden Rooms: the link follows the copy about the steel frames made in Dublin, which is what the page explains.
  On phones the same `introText` is the first carousel slide, so the link is still in the intro. Sound.
- House Extensions: the claim that no section next to the build-quality copy takes a ReactNode holds for
  `TextIntroSection` and `FeatureShowcase`. The closing `FooterCTA` is the remaining data-only route, but it places
  an information link at the same visual weight as "Call Us Today" in the page's conversion strip, and it breaks
  the component's documented limit (see finding 1).
- Footer label case ("How we build" among title-case items) is already raised under "Open for the owner"; no
  separate finding.

**Findings:**
1. `apps/web/src/data/house-extension-data.ts:319-328` - nit - the third action goes past the documented contract of
   `FooterCTAProps.actions` ("accepts one or two action objects", "One or two action buttons",
   `packages/ui/src/components/FooterCTA/FooterCTA.tsx:77-78` and `:89`). The type allows it, but the layout was
   not designed for it: `.footer-cta__actions` is a row with no `flex-wrap` from 640px up, inside a 42rem (672px)
   container, with `1rem 2rem` button padding. The three labels ("Get a Free Quote", "Call Us Today", "See what’s
   inside the walls") plus padding, borders and two 1rem gaps come to about 680px by estimate, so the buttons may
   shrink and wrap their text at every width from 640px up, not only at tablet width as the change log says. Fix
   asked for: check the strip at 640px, 1024px and 1440px now rather than leaving it for T23. If the row crowds or
   wraps, either move the link out of the conversion strip (for example a lower-weight text link elsewhere on the
   page, raised with the owner if it needs a new optional prop) or record the decision and the screenshots under
   "Open for the owner". Either way, note the departure from the "one or two" contract in the change log's
   Deviations.
