# Review log: T10 `useHashSelection`

## 2026-12-18 - T10 (baseline: 7e7e32b, reviewed: 5f993e6)

T10 - PASS-WITH-NITS - hook meets the task; tests are discriminating and the `vite.config.ts` change is reproduced and justified; two comment-level nits.

**Done when, line by line:**
- [x] Tests pass - `npx vitest run --project unit src/components/LayerExplorer/useHashSelection.test.tsx` (in
  `packages/ui`) -> `Tests 13 passed (13)`. Full unit project: `Test Files 14 passed (14)`,
  `Tests 138 passed | 1 skipped (139)`.
- [x] `#wall` selects Wall - test "selects the part named by a part hash" (`useHashSelection.test.tsx:84`).
- [x] `#walls-frame` selects Wall and returns the layer id - test at `useHashSelection.test.tsx:93`.
- [x] Unknown or malformed hash (`#<script>`, `#`, empty) falls back - `it.each` at
  `useHashSelection.test.tsx:102`, which also covers an unknown id, broken percent-encoding and upper case.
- [x] `selectPart` updates the hash without adding history - test at `useHashSelection.test.tsx:111` checks
  `history.length`, the hash and that the query is kept.
- [x] `renderToString` does not throw - test at `useHashSelection.test.tsx:137`, which also checks that the
  server output is the default part (hydration-safe).
- [x] Options/result interfaces exported (`UseHashSelectionOptions`, `UseHashSelectionResult`,
  `useHashSelection.ts:47-62`) and exported from `packages/ui/src/index.ts`.

**Re-run by the reviewer:**
- Hook file moved aside -> `FAIL ... useHashSelection.test.tsx`, `Tests no tests` (import failure). Restored.
- Mutations (each restored with `git checkout`):
  - `pushState` instead of `replaceState` -> 1 failed ("selectPart updates the state and the hash without adding
    a history entry").
  - Search dropped from the rewritten URL -> 1 failed (same test, `?keep=1` lost).
  - `selectPart` accepts unknown ids -> 1 failed ("selectPart ignores an id that is not a known part").
  - Hash read during render through a `useState` initialiser -> 1 failed (server output `<span>roof</span>`
    instead of `<span>foundation</span>`).
  - `try`/`catch` removed from `decodeHash` -> 1 failed (`#%E0%A4%A`, `URIError: URI malformed`).
  - Id-shape check (`isIdCandidate`) removed -> 13 passed (survives; see finding 1).
- `vite.config.ts` claim: with the `optimizeDeps.include` entry removed and the optimiser cache
  (`packages/ui/node_modules/.vite/vitest`) built while the new test file did not exist (the state of any
  existing checkout that pulls this commit), the run logs "new dependencies optimized: react/jsx-dev-runtime,
  react-dom/server ... reloading" and the server-render test fails with "Invalid hook call". With the entry
  restored and the same steps, 13 pass. On a fully cold cache the scanner finds `react-dom/server` by itself and
  the test passes either way, so the entry guards the warm-cache case. The change is minimal (unit project only)
  and its comment is accurate. Config restored; tree clean.
- `pnpm --filter @modular-house/ui lint` -> exit 0. `pnpm --filter @modular-house/ui typecheck` -> exit 0.

**Typing audit:** `any` found: none. `unknown` uses: `resolveHashTarget(hash: unknown, ...)`
(`useHashSelection.ts:106`), the value of `window.location.hash`, external input per "Typing rules"; narrowed by
`typeof hash !== 'string'` (`:107`), a decode guard and exact matching against known ids. The wider grep
(`\bas [A-Za-z]`, `eslint-disable`) hits only prose ("as default", "as untrusted input"); no `as` casts, no
non-null `!`, no `@ts-` directives.

**Security, SSR and React:** the hash is never rendered as HTML; it is decoded inside `try`/`catch`, checked
against `^[a-z0-9-]+$` and then accepted only on an exact match with a known part or layer id, so only ids from
the data reach state. The hash is read in an effect, so prerendered HTML is always the default part and hydration
matches; `selectPart` guards `window`. The mount effect is idempotent, so the StrictMode double run is harmless.
`replaceState` passes `window.history.state` through, so router state is kept.

**Document references:** headers of both new files name `specs/014-info-page/plan.md` sections "3.3 New hooks"
and "3.2 New components" and `specs/014-info-page/implementation-script.md` section "Worklist", task T10. The
change log's "Sources" line names document, directory and section. Headers follow the `useDwell.ts` layout
(PURPOSE, BEHAVIOUR, ARCHITECTURE, EXTENSION POINTS, SOURCES) plus SSR; comments are factual.

**Implementation script:** compared with `git show 7e7e32b:specs/014-info-page/implementation-script.md`, the
only change is the T10 box ticked and a two-line `> note:` placed under its "Done when" line, in the same form as
the T07 to T09 notes. Other boxes untouched.

**Deviations recorded:** all accepted.
- `vite.config.ts` outside the task file: justified (reproduced above).
- Scrolling to the layer left to T13 (the plan says the hook "scrolls to" it): the task text itself specifies
  `initialLayerId`, and the explorer owns the list elements.
- `selectPart` ignores unknown ids; `resolveHashTarget` and `HashTarget` exported: reasonable, tested.
- Ids must match exactly (`#WALL` falls back): consistent with lower-case data ids.

**Diff audit:** `git diff --name-only 7e7e32b 5f993e6` lists 6 files; each is named in the change log: yes
(`useHashSelection.ts`, `useHashSelection.test.tsx`, `packages/ui/src/index.ts`, `packages/ui/vite.config.ts`,
`implementation-script.md`, `change-log.md`). Dependency or lockfile changes: none.

**Findings:**
1. `packages/ui/src/components/LayerExplorer/useHashSelection.ts:79-85` - nit. `isIdCandidate` is described as a
   "Type guard" but returns `boolean`, not a type predicate; the narrowing from `unknown` is the `typeof` check at
   `:107`. Because lookup is by exact match, the shape check only changes behaviour for a data id outside
   `[a-z0-9-]`, which it would make silently unlinkable; no test covers it (the mutation removing it survives).
   Fix: call it a shape check in the comment, and state that part and layer ids must match `ID_PATTERN` (or drop
   the check as redundant).
2. `packages/ui/src/components/LayerExplorer/useHashSelection.test.tsx:137-152` - nit, no change asked. The
   server-render test runs in Chromium, where `window` exists, so "safe when `window` is undefined" is shown
   indirectly (no `window` access during render; the initialiser mutation is caught by the output check). The
   `typeof window` guard in `selectPart` is not exercised.
3. Informational for T13, no change asked in T10: the hash is read only on mount (no `hashchange` listener), so
   an in-page link to `#roof` after load does not switch tabs; and `replaceState` bypasses react-router, whose
   `location.hash` will not reflect the new part. Cold-cache runs also still reload once for
   `react/jsx-dev-runtime` (pre-existing warning, outside this task).
