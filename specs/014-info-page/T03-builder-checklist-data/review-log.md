# Review log: T03 Builder checklist data, free of the UI package

## 2026-12-18 - T03 (baseline: 47aae5d, reviewed: 8ec0358)

T03 - PASS-WITH-NITS - checklist data and page copy types match the task and the canvas word for word, stay free of the UI package and React, and pass typecheck (both tsconfigs), lint and tests; nits only on test path resolution, a missing `> note:` and log references.

**Done when, line by line:**
- [x] `apps/web/src/types/how-we-build.ts` exports `BuilderChecklistRow` (`id`, `question`, `ourAnswer`,
  `whyItMatters`), `HowWeBuildHeroCopy` and `HowWeBuildIntroCopy`, with no imports at all (so none from
  `@modular-house/ui` or React) - `apps/web/src/types/how-we-build.ts:37-80`; `grep -nE "^import"` finds
  no import in the file.
- [x] `apps/web/src/data/how-we-build-checklist.ts` exports `BUILDER_CHECKLIST: ReadonlyArray<BuilderChecklistRow>`
  with 9 rows and slug ids - `apps/web/src/data/how-we-build-checklist.ts:35-90`; its only import is the
  type-only import of `../types/how-we-build` (line 32).
- [x] The 9 rows equal the `checklist` array in `specs/014-info-page/design/canvas/content.js` (lines
  270-316) word for word and in order, including the straight apostrophe in "won't" - compared by hand
  by the reviewer, and enforced by the test's fourth case.
- [x] Both files are in `apps/web/tsconfig.node.json` "include" and its header comment is updated -
  `apps/web/tsconfig.node.json:8-15,41-42`; `npx tsc --noEmit -p tsconfig.node.json --listFiles` (in
  `apps/web`) lists both files.
- [x] Test `apps/web/src/data/__tests__/how-we-build-checklist.test.ts` covers 9 rows, unique ids, no empty
  field and no placeholder text, plus word-for-word equality with the canvas read through `fs`.
- [x] `pnpm --filter @modular-house/web typecheck` (`tsc --noEmit && tsc --noEmit -p tsconfig.node.json`)
  -> exit 0.

**Re-run by the reviewer:**
- `npx vitest run src/data/__tests__/how-we-build-checklist.test.ts` (in `apps/web`) -> `Tests 4 passed (4)`.
- Data file moved aside -> `Failed to resolve import "../how-we-build-checklist"`, `Test Files 1 failed`;
  file restored.
- One character changed (`won't` to `won’t`) -> the word-for-word case fails, showing the differing row;
  a second mutation (full stop removed from "Less disruption at home.") also fails it; restored with
  `git checkout`.
- `pnpm --filter @modular-house/web typecheck` -> exit 0. `pnpm --filter @modular-house/web lint` -> exit 0.
- `pnpm --filter @modular-house/web test:run` -> `Test Files 70 passed (70)`, exit 0.

**Typing audit:** `any` found: none (the five grep hits are the English word "any" in comments and in the
checklist copy). `as` casts: none. Non-null `!`: none. `@ts-ignore` / `@ts-expect-error`: none. `unknown`
uses: three, all in the test (`how-we-build-checklist.test.ts:52,56-57,73`): the result of `JSON.parse` on
text read from `content.js` with `fs`, which is external to the program, narrowed by the type guard
`isChecklistTuples` before use. Data and types files contain no `unknown`.

**Diff audit:** `git diff --name-only 47aae5d 8ec0358` lists 6 files (`how-we-build-checklist.test.ts`,
`how-we-build-checklist.ts`, `types/how-we-build.ts`, `tsconfig.node.json`, the T03 `change-log.md`,
`implementation-script.md`); each is named in the change log: yes. Dependency or lockfile changes: none.

**Findings:**
1. `apps/web/src/data/__tests__/how-we-build-checklist.test.ts:29-32` - nit - `CONTENT_JS_PATH` is
   resolved from `process.cwd()`, so the test only finds `content.js` when Vitest runs with `apps/web` as
   the working directory. Every other `fs`-reading test in `apps/web/src` resolves from
   `path.dirname(fileURLToPath(import.meta.url))`; use the same pattern.
2. `apps/web/src/data/__tests__/how-we-build-checklist.test.ts:69` - nit - the `{1}` quantifier in
   `/\n {1}\]/` is redundant; write `/\n \]/` (or comment that it matches the one-space indent of the
   array's closing bracket in `content.js`).
3. `specs/014-info-page/implementation-script.md:288` - nit - the change log records two deviations
   (straight apostrophes kept; the chosen fields of the page copy types, with the hero image left to T16),
   but no `> note:` line was added below the ticked T03 box, as "For each task" step 6 requires. Add one
   pointing to `T03-builder-checklist-data/change-log.md`.
4. `specs/014-info-page/T03-builder-checklist-data/change-log.md` ("Figures used" heading) - nit - the
   reference "plan section "8. Open Before Launch"" does not name the document's path; write
   `specs/014-info-page/plan.md`, section "8. Open Before Launch".
5. `apps/web/src/types/how-we-build.ts:1-27` - nit - the header has PURPOSE, CONSTRAINTS and SOURCES but
   no EXTENSION POINTS, which "Code and comment rules" asks every new file header to cover (the data file
   has one). Add a line, e.g. that new page copy fields are added as members of these interfaces.
