# Change log: T19 Navigation and contextual links

## [2026-12-18T21:20:00+00:00] - fix(web): move the house extension how we build link out of the closing strip

**Outcome sought:** as the first entry; this entry answers the PASS-WITH-NITS review (`review-log.md`, top entry,
2026-12-18), finding 1.
**Sources:** `specs/014-info-page/T19-how-we-build-links/review-log.md`, finding 1;
`packages/ui/src/components/FooterCTA/FooterCTA.tsx` (`FooterCTAProps.actions`, documented as one or two actions);
`packages/ui/src/components/FeatureShowcase/FeatureShowcase.css` (`--fs-bg-white`, section padding).

### Red
- The existing test `how-we-build-links.test.tsx > links the house extension page to /how-we-build` covers the link
  wherever it sits; with the `FooterCTA` action removed and before the new link was added it failed with
  `Unable to find an accessible element with the role "link" and name "See what’s inside the walls"`.

### Green
- Files changed:
  - `apps/web/src/data/house-extension-data.ts` and `apps/web/src/routes/HouseExtension.tsx` (comment): the third
    `FooterCTA` action and its comments are removed; both files' CTA parts are back to the baseline (59ed7f7)
  - `apps/web/src/routes/HouseExtension.tsx`: a text link `<p className="house-extension__inside-link">` below the
    Quality & Trust `FeatureShowcase`, inside its `#quality-trust` wrapper; section comment explains it
  - `apps/web/src/routes/HouseExtension.css` (new: centred, underlined brand link, 18/30, 44px touch target, 2px focus
    ring; pulled 3rem up into the showcase's bottom padding on the same `--brand-bg-primary` white)
  - this change log
- Passing run: `npx vitest run src/test/components/how-we-build-links.test.tsx` (in `apps/web`) -> part of `Tests  13
  passed (13)` with `how-we-build-sizes.test.ts`

### Checks
- `pnpm --filter @modular-house/web lint` and `typecheck` -> exit 0
- `pnpm --filter @modular-house/web test:run` -> `Test Files  76 passed (76)`, `Tests  659 passed (659)`

### Deviations
- Supersedes the House Extensions placement in the first entry: the closing strip is a sales action row documented
  for one or two buttons, and a third button would crowd it from 640px up (reviewer's estimate about 680px needed in
  a 672px row). The link now follows the "Quality & Trust" section, whose copy (insulated roof and walls, structural
  warranty) is what /how-we-build explains, and reads as a secondary text link, not a button. It is page markup, so no
  shared component changed.

### Open for the owner
- Replaces the first entry's second item: check the link's spacing under the Quality & Trust image at 1440, 834 and
  390 widths (T23).

## [2026-12-18T20:46:50+00:00] - feat(web): link the how we build page from the nav, footer and product pages

**Outcome sought:** "How We Build" in the header nav list (`apps/web/src/components/Header.tsx`), "How we build" in
the footer (`apps/web/src/components/Footer.tsx`), and a "See what's inside the walls" link on `GardenRoom.tsx` and
`HouseExtension.tsx`, placed through existing props or data, not by editing the shared components' markup.
**Sources:** `specs/014-info-page/plan.md`, section "3.1 Reused" (Header and Footer rows) and section "4. Page and
Routing" (last bullet); `specs/014-info-page/design/README.md`, section "Page copy outside `content.js`" (Header nav:
Home, Garden Room, House Extensions, How We Build); `specs/014-info-page/implementation-script.md`, section
"Worklist", task T19; pattern `apps/web/src/test/components/footer-cookie-link.test.tsx`.

### Red
- Test: `apps/web/src/test/components/how-we-build-links.test.tsx` - 5 tests (header link and its position after
  "House Extensions", footer link, garden room link, house extension link; each by accessible name and `href`)
- Failure seen: `TestingLibraryElementError: Unable to find an accessible element with the role "link" and name "How
  We Build"` (and the same for "How we build" and "See what’s inside the walls"), `Tests  5 failed (5)`

### Green
- Files changed:
  - `apps/web/src/data/how-we-build-links.ts` (new: `HOW_WE_BUILD_PATH` and the three link labels, no imports)
  - `apps/web/src/components/Header.tsx` (menu item after "House Extensions")
  - `apps/web/src/components/Footer.tsx` (nav link after "House Extensions"; the list constant renamed from
    `NAV_LINKS_WITH_COOKIE_POLICY` to `FOOTER_NAV_LINKS` since it now adds more than the cookie policy; comment
    updated)
  - `apps/web/src/routes/GardenRoom.tsx` (a paragraph with a router `Link` appended to the `introText` ReactNode of
    the "Why Steel Frame" `FeatureSection`)
  - `apps/web/src/data/house-extension-data.ts` (a third, ghost action in `FOOTER_CTA_ACTIONS`; section comment)
  - `apps/web/src/routes/HouseExtension.tsx` (comment of the footer CTA section only)
  - `apps/web/src/test/components/how-we-build-links.test.tsx` (new)
  - this change log; the T19 box in `specs/014-info-page/implementation-script.md`
- No file in `packages/ui` changed.
- Passing run: `npx vitest run src/test/components/how-we-build-links.test.tsx` (in `apps/web`) -> `Tests  5 passed
  (5)`

### Checks
- `pnpm --filter @modular-house/web typecheck` and `lint` -> exit 0
- `pnpm --filter @modular-house/web test:run` -> `Test Files  76 passed (76)`, `Tests  659 passed (659)`

### Deviations
- Placement on the product pages. Garden Rooms: the "Why Steel Frame" section, whose `introText` prop is a ReactNode
  and whose subject (the steel structure) is what the link explains. House Extensions: none of its sections takes a
  ReactNode next to the build-quality copy (`TextIntroSection.paragraphs` and `FeatureShowcase.description` are
  strings), so the link is a ghost action in the closing `FooterCTA`, a data-only change rendered through the page's
  existing router link renderer. Both are additive and leave shared component markup unchanged.
- The link text uses a typographic apostrophe ("See what’s inside the walls"), matching the page copy.
- The footer label is sentence case ("How we build"), as plan section "3.1 Reused" writes it; the other footer items
  are title case. Kept as specified; see Open for the owner.

### Open for the owner
- The footer list mixes "How we build" with title-case items ("Garden Rooms", "About Us"); say if it should read "How
  We Build".
- On House Extensions the closing strip now has three buttons; on screens of 640px and up they sit in one row. Check
  the row at tablet width in T23.
