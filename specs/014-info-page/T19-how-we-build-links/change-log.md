# Change log: T19 Navigation and contextual links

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
