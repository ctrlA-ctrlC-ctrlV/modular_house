# Review log: T02 Explorer types and pure helpers in the UI package

## 2026-12-18 - T02 (baseline: ee8c6be, reviewed: f0e0eb9)

T02 - PASS-WITH-NITS - types and helpers match the outcome, the test bites when the change is reverted, typecheck and lint pass; two documentation nits

**Done when, line by line:**
- [x] The Wall shape (9 positions, A/B at 1, 2 and 9) gives 9 segments - `packages/ui/src/components/LayerExplorer/layer-explorer.utils.test.ts:109` (`getProgressSegments(WALL_LAYERS)` is 9 for 12 layers, markers 1A/1B, 2A/2B, 3 to 8, 9A/9B); re-run passes.
- [x] `pnpm --filter @modular-house/ui typecheck` passes - exit 0 (the UI `tsconfig.json` includes `src/**/*`, so the test file is type-checked too).
- [x] Outcome: `layer-explorer.types.ts` exports `KnownBuildPartId`, `BuildPartId`, `LayerIllustration`, `LayerOptionGroup`, `BuildLayer`, `BuildPart` (no `partLabel`); `layer-explorer.utils.ts` exports `getMarkerNumber`, `getProgressSegments`, `getSegmentIndex`, `formatPartLabel`; all six types and four helpers are exported from `packages/ui/src/index.ts` (lines 43 and 44).
- [x] Tests first: plain markers (Foundation), A/B markers sharing one segment (Wall), a part with no option groups (Roof) are each covered.
- [x] `BuildPartId` follows `specs/014-info-page/implementation-script.md`, section "Decisions already made", item 4 (`KnownBuildPartId | (string & {})`).

**Re-run by the reviewer:**
- `npx vitest run --project unit src/components/LayerExplorer/layer-explorer.utils.test.ts` (in `packages/ui`) -> `Tests 10 passed (10)`.
- With `layer-explorer.utils.ts` moved aside -> `Failed to resolve import "./layer-explorer.utils"`, `Test Files 1 failed (1)`; file restored.
- Mutation (`getMarkerNumber` returning the marker unchanged) -> `Tests 3 failed | 7 passed (10)`, including `expected 12 to be 9`; restored with `git checkout --`, and the Vitest failure screenshots it produced were deleted.
- `pnpm --filter @modular-house/ui typecheck` -> exit 0.
- `pnpm --filter @modular-house/ui lint` -> exit 0.

**Typing audit:** `any` found: none in code (4 grep hits, all English prose in comments: "accepts any string", "ask any builder", "without any option groups", "if any"). `as unknown as`, `@ts-ignore`, `@ts-expect-error`: none. Other `as` casts: none. Non-null `!`: none. `unknown` uses: none. Helpers take `ReadonlyArray<Pick<BuildLayer, ...>>`, which is narrower than full layers and closed to modification.

**Deviations judged:**
- `BuildPart.summary: string` (required, not in `specs/014-info-page/plan.md`, section "1. Data Model"): accepted. `specs/014-info-page/implementation-script.md`, section "Worklist", T04 requires each part to carry its summary sentence (`tabs.<key>.sum`) and T12 renders the part summary, so defining it now avoids modifying the type in a later task.
- Zero-based `getSegmentIndex` (-1 for an unknown id) and zero-based `formatPartLabel(index, total)`: accepted. The task text did not fix the base, the JSDoc states it, and the tests pin it (`formatPartLabel(0, 3)` is 'Part 1 of 3').

**Diff audit:** `git diff --name-only ee8c6be f0e0eb9` lists 6 files; each is named in the change log: yes (`layer-explorer.types.ts`, `layer-explorer.utils.ts`, `layer-explorer.utils.test.ts`, `packages/ui/src/index.ts`, `implementation-script.md`, `change-log.md`). Dependency or lockfile changes: none.

**Findings:**
1. `packages/ui/src/components/LayerExplorer/layer-explorer.types.ts:45` and `:113` - nit - the inline references cite `implementation-script.md` without its directory. Reviewer instruction 4 asks for document, directory and section; write `specs/014-info-page/implementation-script.md` (the file header at lines 22 and 35 already does).
2. `specs/014-info-page/implementation-script.md:270` - nit - the T02 box is ticked without the `> note:` line that "For each task", step 6, requires for deviations. Add a note naming the `summary` field and the zero-based indices, matching the change log.
