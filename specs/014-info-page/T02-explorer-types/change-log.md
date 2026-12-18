# Change log: T02 Explorer types and pure helpers in the UI package

## [2026-12-18T15:20:00+00:00] - docs(ui): address the T02 review nits in the explorer types

**Outcome sought:** as below; this entry answers the PASS-WITH-NITS review (`review-log.md`, 2026-12-18).
**Sources:** `specs/014-info-page/T02-explorer-types/review-log.md`, findings 1 and 2.

### Red
- Not applicable: comment and worklist note changes only.

### Green
- Files changed: `packages/ui/src/components/LayerExplorer/layer-explorer.types.ts` (two references now
  name `specs/014-info-page/implementation-script.md` with its directory);
  `specs/014-info-page/implementation-script.md` (`> note:` lines under T01 and T02 for their recorded
  deviations); this change log
- Passing run: `npx vitest run --project unit src/components/LayerExplorer/layer-explorer.utils.test.ts`
  (in `packages/ui`) -> `Tests  10 passed (10)`

### Checks
- `pnpm --filter @modular-house/ui lint` and `typecheck` -> exit 0

### Deviations
- The T01 `> note:` line is added in this commit as well, since the same step 6 rule applied there.

### Open for the owner
- none

## [2026-12-18T14:55:00+00:00] - feat(ui): add the layer explorer types and marker helpers

**Outcome sought:** `packages/ui/src/components/LayerExplorer/layer-explorer.types.ts` exports
`KnownBuildPartId`, `BuildPartId`, `LayerIllustration`, `LayerOptionGroup`, `BuildLayer` and `BuildPart`
(without `partLabel`), and `layer-explorer.utils.ts` exports pure helpers `getMarkerNumber`,
`getProgressSegments`, `getSegmentIndex` and `formatPartLabel`, all exported from `packages/ui/src/index.ts`.
**Sources:** `specs/014-info-page/plan.md`, section "1. Data Model"; `specs/014-info-page/implementation-script.md`,
section "Decisions already made", items 1, 3 and 4; `specs/014-info-page/design/README.md`, section "Display
rules from the canvas" (progress segments per position).

### Red
- Test: `packages/ui/src/components/LayerExplorer/layer-explorer.utils.test.ts` - whole file
- Failure seen: `Error: Failed to import test file .../layer-explorer.utils.test.ts` /
  `TypeError: Failed to fetch dynamically imported module` (the helper and type modules did not exist)

### Green
- Files changed: `packages/ui/src/components/LayerExplorer/layer-explorer.types.ts` (new: the six types);
  `packages/ui/src/components/LayerExplorer/layer-explorer.utils.ts` (new: the four helpers);
  `packages/ui/src/components/LayerExplorer/layer-explorer.utils.test.ts` (new: plain markers, Wall A/B
  shape with 12 layers in 9 segments, Roof shape with no option groups, empty part, unknown id);
  `packages/ui/src/index.ts` (type and helper exports); `specs/014-info-page/implementation-script.md` (T02
  box ticked); this change log
- Passing run: `npx vitest run --project unit src/components/LayerExplorer/layer-explorer.utils.test.ts`
  (in `packages/ui`) -> `Tests  10 passed (10)`

### Checks
- `pnpm --filter @modular-house/ui typecheck` -> exit 0
- `pnpm --filter @modular-house/ui lint` -> exit 0 (an `eslint-disable` for `no-empty-object-type` on
  `string & {}` was reported as unused by `--report-unused-disable-directives` and removed)
- `pnpm --filter @modular-house/ui test` -> `Test Files 48 passed (48)`, `Tests 231 passed | 1 skipped (232)`

### Deviations
- `BuildPart` gains a required `summary: string` field, not in plan section "1. Data Model". Task T04
  requires each part to carry its summary sentence (`tabs.<key>.sum`); adding it here keeps the type in one
  task instead of modifying it in T04.
- `getSegmentIndex` returns a zero-based index (-1 for an unknown id), and `formatPartLabel` takes a
  zero-based `index` (`formatPartLabel(0, 3)` gives 'Part 1 of 3'). The task text did not fix the base;
  zero-based matches array positions used by the components in T12.
- `getProgressSegments` and `getSegmentIndex` accept `Pick<BuildLayer, ...>` rather than full layers, so
  they need only the fields they read.

### Open for the owner
- none
