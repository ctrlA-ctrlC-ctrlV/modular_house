# Change log: T09 `useDwell`

## [2026-12-18T16:57:07+00:00] - fix(ui): address the T09 review nits in the dwell hook

**Outcome sought:** as below; this entry answers the PASS-WITH-NITS review (`review-log.md`, 2026-12-18).
**Sources:** `specs/014-info-page/T09-use-dwell/review-log.md`, findings 1 to 3.

### Red
- Test: none new. Findings 1 and 2 change the header and move the ref update, which the existing test `calls the
  latest callback without restarting the timer` already covers; finding 3 is a log change.
- Failure seen: not applicable

### Green
- Files changed: `packages/ui/src/components/LayerExplorer/useDwell.ts` (finding 1: header gains ARCHITECTURE and
  EXTENSION POINTS; finding 2: the callback ref is refreshed in an effect after each commit instead of during
  render); this change log (finding 3: the hook-interface question is listed for the owner below)
- Passing run: `npx vitest run --project unit src/components/LayerExplorer/useDwell.test.ts` (in `packages/ui`) ->
  `Tests  6 passed (6)`

### Checks
- `pnpm --filter @modular-house/ui lint` and `typecheck` -> exit 0

### Deviations
- none

### Open for the owner
- The task fixes a positional signature for `useDwell` (and T10 and T11 fix their own), while "Typing rules" asks
  every hook for exported options and result interfaces. The task line is followed as the more specific rule, with
  exported callback types. Confirm this reading, or ask for options objects in a later task.

## [2026-12-18T16:53:12+00:00] - feat(ui): add the dwell hook for once-per-value view reporting

**Outcome sought:** `LayerExplorer/useDwell.ts`, `useDwell<T extends string>(value: T | null, ms: number, callback:
(value: T) => void): void`. Fires once per distinct value after it stays unchanged for `ms`; never fires twice for
the same value in one mount; cancels on change and on unmount.
**Sources:** `specs/014-info-page/plan.md`, section "3.3 New hooks", useDwell, and section "5. Analytics"
(`layer_view`, 1s, once per layer per page view); `specs/014-info-page/implementation-script.md`, section "Decisions
already made", item 5 (hooks colocated), and section "Typing rules".

### Red
- Test: `packages/ui/src/components/LayerExplorer/useDwell.test.ts` - all 6 tests
- Failure seen: `Error: Failed to import test file .../useDwell.test.ts` / `TypeError: Failed to fetch dynamically
  imported module` (the hook did not exist)

### Green
- Files changed: `packages/ui/src/components/LayerExplorer/useDwell.ts` (new: `UseDwellCallback`, `useDwell`; the
  latest callback in a ref, fired values in a per-mount `Set`, timer in an effect keyed on `value` and `ms`);
  `packages/ui/src/components/LayerExplorer/useDwell.test.ts` (new, fake timers: fires after `ms`; not if the value
  changes first; not again when a value returns; not for `null`; not after unmount; latest callback without a timer
  restart); `packages/ui/src/index.ts` (export); `specs/014-info-page/implementation-script.md` (T09 box ticked);
  this change log
- Passing run: `npx vitest run --project unit src/components/LayerExplorer/useDwell.test.ts` (in `packages/ui`) ->
  `Tests  6 passed (6)`

### Checks
- `pnpm --filter @modular-house/ui lint` -> exit 0; `pnpm --filter @modular-house/ui typecheck` -> exit 0
- `pnpm --filter @modular-house/ui test` -> see the summary lines recorded below
  - `Test Files  54 passed (54)`
  - `Tests  276 passed | 1 skipped (277)`

### Deviations
- "Typing rules" asks every hook for an exported options interface and result interface. The task fixes a
  positional signature and a `void` result, so the hook keeps that signature; the callback type is exported as
  `UseDwellCallback<T>` instead, and there is no result interface because nothing is returned.
- Two cases beyond the task list: `null` never fires, and replacing the callback does not restart the timer (the
  explorer passes an inline callback on every render).

### Open for the owner
- none
