# Coding-agent kickoff prompt: 014 info page and fixes

> Owner: fill in the Owner inputs, set the SESSION GOAL, then paste this whole file into a new chat.
> Run one batch per chat. The worklist below keeps the progress.

---

**SESSION GOAL:** Batch A

You are implementing `specs/014-info-page/improvement-plan.md` in this monorepo (`apps/web`,
`apps/api`, `packages/ui`) on branch `014-info-page`, or on another branch if the owner names one.
Work only on the batch in the SESSION GOAL.

## Owner inputs

Never guess a blank value. A blank input blocks only the tasks listed beside it.

- **Planning rules, confirmed from an official source** (blocks Batches C and D, and B4):
  - Exempt size limit: `30` m² for garden rooms that are not lived in. Read from S.I. 338 of
    2026, Class 3; the owner has not confirmed this figure
  - Do 32-45 m² homes qualify, and on what conditions: `yes, confirmed by the owner; conditions in
    S.I. 340 of 2026, Class 3A`
  - Rear extension limit: `45` m², confirmed by the owner (S.I. 338 of 2026, Class 1)
  - Source link and date checked: `the limits and sources are in apps/web/src/data/planning-rules.ts;
    checked 2026-12-17`
- **Info page topic and URL** (blocks Batch D): `____` (suggested: planning permission guide at
  `/planning-permission`)
- **Branch for Batches A-C** (if blank, use the current branch): `____`

## Sources of truth, in order

1. This file: the owner inputs and the worklist.
2. `specs/014-info-page/improvement-plan.md`: scope.
3. `specs/014-info-page/codebase-questions.md`: evidence and file locations. Line numbers may have
   moved, so check the current code before editing.
4. `.docs/COMMIT_CONVENTION.md`: commit types and format, as narrowed by the commit rule below.

If two sources conflict, or the code no longer matches the evidence, stop and ask.

## Start of session

1. Run `git status` and check the branch. `CLAUDE.md` and `.claude/settings.json` may already have the
   owner's uncommitted changes: leave them alone and never commit them. If anything else is
   uncommitted, stop and report it.
2. Find the first unticked task in your batch and check that its owner inputs are filled in.
3. Use `graphify query "<question>"` to locate code before searching or reading files.
4. State the batch in two or three lines, then begin.

## For each task

1. Write or update a test that shows the problem, and confirm it fails for the expected reason.
2. Make the smallest change that fixes it, and confirm the test passes.
3. Run lint and typecheck for the package you changed.
4. Tick the box only when "Done when" is met. Add a `> note:` line below it for any deviation.
5. Commit the task by itself, including its ticked box, following the commit rule below.

## Commit rule

- Write a one-line message: `type(scope): summary`. Use the types in `.docs/COMMIT_CONVENTION.md`, keep
  it to 100 characters, start the summary in lower case, and leave off the full stop.
- Add no body and no footer. This includes `Co-Authored-By` and "Generated with" lines, and it overrides
  any default attribution setting.
- Stage files by name. Never use `git add .` or `git add -A`.
- Do not push, and do not rewrite existing commits unless the owner asks.

Example: `git commit -m "fix(api): match quote email products to the site"`

## Worklist

### Batch A: correct quote emails

- [x] **A1. Match the API product data to the site.**
  Files: `apps/api/src/data/configurator-products.ts`, `apps/api/src/data/configurator-floor-plans.ts`.
  Replace `living-35` with `living-32`, and add `sauna-room` to all four products. Copy names, sizes and
  prices from `apps/web/src/data/configurator-products.ts`. Use the floor plan file the site shows for
  `living-32`, and check that it exists where the API loads its floor plans from.
  Done when: every site product and add-on has a matching API entry.
  > note: also removed `composite-decking` and `bathroom-kitchen`, which the site no longer offers, and
  > corrected the two Grand 45 floor plan files and the Studio and Grand sizes, which had drifted too.
- [x] **A2. Add a test that stops the tables drifting again.**
  Compare slugs, names, sizes, add-ons, add-on prices and floor plan variants between the two files. If
  importing across workspaces breaks typecheck, stop and propose an alternative.
  Done when: changing a price or slug on one side only makes the test fail.
  > note: the test lives in `apps/api/tests` because the web image contains only `apps/web` and
  > type-checks its tests, so importing API code there would break the production build.
- [x] **A3. Escape customer text in the plain enquiry email.**
  File: `apps/api/src/services/submissions.ts`. The templates each have their own `escapeHtml`; move it
  to one shared helper and use it everywhere. Escape the message before converting line breaks.
  Done when: a test proves HTML in each customer field arrives as plain text.
  > note: the source page is escaped too, because it can come from the Referer header. A missing address or
  > Eircode is now blank in the HTML and text bodies instead of "undefined".

### Batch B: correct the data given to Google

- [x] **B1. Build garden room offers from `CONFIGURATOR_PRODUCTS`.**
  File: `apps/web/src/routes-metadata.ts`. Keep the file free of React.
  Done when: a test confirms each offer's price and size match the product data.
  > note: offer names now use the product names. The contact page accepts `garden-room-32` as well as the
  > old `garden-room-35`.
- [x] **B2. Replace 35 m² with 32 m².**
  Cover descriptions, the sizes FAQ (page and schema) and offer links. Check how the contact page reads
  the `product` value before changing a link, and keep old links working.
  Done when: no customer-facing text describes The Living as 35 m².
  > note: the page description was repeated five times. It is now one constant that lists the catalogue
  > sizes.
- [x] **B3. Correct the outdated comments.**
  Files: the price table in `configurator-products.ts`, and the old slug in `App.tsx` and
  `GardenRoomConfigurator.tsx`.
  > note: also corrected the same size in a comment in `types/garden-room.ts`.
- [x] **B4. Review the `PreOrder` status of the 32 m² and 45 m² offers.**
  It is based on pending legislation. Needs the planning rules.
  > note: the owner confirmed both models are in stock. Availability now follows each product's `inStock`
  > value, so this was completed with B1.

### Batch C: consistent planning advice (needs the planning rules)

- [x] **C1. Put the confirmed rules in one React-free file** and use it in `GardenRoom.tsx`, `Landing.tsx`,
  `garden-room-data.ts`, `configurator-products.ts` and `routes-metadata.ts`. If `routes-metadata.ts`
  imports it, add it to `apps/web/tsconfig.node.json`.
  Done when: every page and schema gives the same limit, and FAQ schema text matches the page exactly.
  > note: also raised the house extension limit from 40 to 45 m² at the owner's request, and removed the
  > 2.5 m roof height from the home page answer because it contradicted the garden room answer and the
  > regulations. The Studio layouts are unchanged by the owner's decision.

### Batch D: the info page (needs the planning rules, topic and URL)

> note: out of the current scope by the owner's decision on 2026-12-17.

- [ ] **D1. Test that every path in `routesMetadata` has its own component**, apart from `*`.
  Done when: removing an entry from `componentMap` makes the test fail.
- [ ] **D2. Build the page.**
  Show the owner a short outline and draft wording, and wait for approval before coding. Follow
  `About.tsx`. Reuse `HeroBoldBottomText`, `TextIntroSection`, `InfoBanner`, `FeatureChecklist`,
  `AccordionFAQ` and `FooterCTA`. Show the source and the date checked.
- [ ] **D3. Register the page.**
  Update `routes-metadata.ts` (with FAQ schema) and `route-config.tsx`, add a footer link and a link from
  the garden room page, and add a routing test like `cookie-policy.test.tsx`. Do not set SEO tags in the
  page component.
- [ ] **D4. Check the page in the build.**
  Add it to `verify-build.ts`, then run `verify:build` and `verify:sitemap` after the build in
  `.github/workflows/ci.yml`.
  Done when: the built HTML has the right title, canonical URL and content, and is in the sitemap.

### Batch E: reliable admin login

- [x] **E1. Share one token refresh between parallel requests.**
  File: `apps/web/src/admin/auth/apiClient.ts`. Do not weaken the server's check for reused tokens.
  Done when: a test with two simultaneous 401s makes one refresh call, both requests succeed, and a later
  401 can refresh again.
  > note: requests are shared within one browser tab. Two admin tabs refreshing at the same moment can
  > still clash, because each tab has its own client.
- [x] **E2. Use one shared Prisma client in `apps/api/src`.**
  Keep the constructor options that let tests pass their own client.
  Done when: only the shared module and the test setup create a `PrismaClient`.
  > note: the shared client is `apps/api/src/lib/prisma.ts`. Closing the database moved from the submissions
  > service to `server.ts`, where it runs after the requests in progress have finished.

### Batch F: analytics and small SEO fixes

- [x] **F1. Fix `gtag` in `GoogleTag.tsx`.**
  Ask the owner to check GA4 Realtime first. If visits are missing, push `arguments` as Google's snippet
  does. If visits appear, leave the code alone and record that.
  > note: the owner confirmed on 17 December 2026 that visits appear in GA4 Realtime. No code changed.
- [x] **F2. Delete `mh_vid` and `mh_sid` when consent is withdrawn.**
  Cover both "Change Cookie Preferences" and "Necessary Cookies Only". Update the policy page wording to
  match, and show the owner the new wording.
  > note: the owner approved the wording. Google Analytics cookies are not deleted, and the policy says so.
- [x] **F3. Fix the About sharing image.**
  It points to a missing file. The folder has `about_hero.png`; set the correct size and type.
  > note: added a 1200 x 630 JPEG crop at the address already published, because the PNG is 9 MB and too
  > large for social previews. The image description now matches the photo.
- [x] **F4. Add FAQ schema for house extensions**, matching the page text exactly.
- [x] **F5. Remove the duplicate SEO tags from `Terms.tsx`.**

## Rules

- Do only what the worklist says. Not included: a blog, Google Reviews, admin content editing, the
  unbuilt 006 screens, and the quote-number and IP-hash issues in the questions document.
- No `any`, and no emoji in code. Keep comments factual and professional, in the style of nearby code.
- Do not change prices, warranty terms or legal wording beyond the confirmed inputs.
- Do not add dependencies or database migrations without asking.
- Never deploy, run `docker-compose.prod.yml`, or send real emails. Mock `MailerService` in tests.

## Stop and ask when

- A required owner input is blank.
- A test still fails after three honest attempts. Report what you tried and the error.
- The fix needs work outside the worklist.

## Checks before finishing

The API tests need the local database on port 5434. If it is unreachable, start Docker Desktop and wait
for the `modular-house-postgres` container to be healthy.

```
pnpm --filter @modular-house/api test:run -- --no-file-parallelism
pnpm --filter @modular-house/web test:run
pnpm lint
pnpm typecheck
```

For Batches B, C, D and F, also run:

```
pnpm build
pnpm --filter @modular-house/web verify:build
pnpm --filter @modular-house/web verify:sitemap
```

Run `graphify update .` after code changes. Report any failure as it is, including ones that were there
before you started.

## Handoff

Finish with:
- **Completed:** task IDs and commits
- **Checks:** commands run and their results
- **Deviations:** what changed from the task text, and why
- **Needs the owner:** open questions or manual checks
- **Next:** the first unticked task
