# Review log: T09 `useDwell`

## 2026-12-18 - T09 (baseline: dc92271, reviewed: 763c0da)

T09 - PASS-WITH-NITS - the hook matches the fixed signature and every behaviour line, each test fails under
its mutation, lint and typecheck are clean; three small nits remain (header sections, ref write during render,
and the typing-rule conflict not raised with the owner).

**Done when, line by line:**
- [x] `LayerExplorer/useDwell.ts` with `useDwell<T extends string>(value: T | null, ms: number, callback:
  (value: T) => void): void` - `packages/ui/src/components/LayerExplorer/useDwell.ts:43` (callback typed as the
  exported alias `UseDwellCallback<T>`, which is structurally the same as the task's function type). Colocated
  beside the explorer as "Decisions already made", item 5, requires.
- [x] Fires once per distinct value after it stays unchanged for `ms` - `useDwell.ts:55-58`; replacing `ms` with
  `0` fails 4 of 6 tests, including "fires once with the value after it stays unchanged for ms".
- [x] Never fires twice for the same value in one mount - `useDwell.ts:49, 52, 56`; removing the
  `firedRef.current.has(value)` check fails "does not fire again when a value that already fired returns".
- [x] Cancels on change and on unmount - `useDwell.ts:59`; replacing the cleanup with `return undefined` fails
  "does not fire for a value that changes before ms has passed" and "does not fire after unmount".
- [x] Tests first (fake timers): fires after `ms`; not if the value changes first; not again when the value
  returns; no call after unmount - `useDwell.test.ts:47-121`, all with `vi.useFakeTimers()`.
- [x] Extra cases (recorded in the change log): `null` never fires - dropping the null guard fails "does not
  fire for null"; the latest callback is used without restarting the timer - adding `callback` to the
  dependency array fails "calls the latest callback without restarting the timer", and removing the
  `callbackRef.current = callback` line fails the same test.
- [x] Export in `packages/ui/src/index.ts` - `useDwell`, `UseDwellCallback`.
- [x] Tests pass - re-run below.

**Re-run by the reviewer:** (in `packages/ui`)
- `timeout 280 npx vitest run --project unit src/components/LayerExplorer/useDwell.test.ts` -> `Tests 6 passed (6)`
- `useDwell.ts` moved aside -> `Failed to import test file`, `Tests no tests` (FAIL); restored.
- Mutations, each restored with `git checkout`: fired-set check removed (1 failed), effect cleanup removed (2
  failed), `callback` added to the dependency array (1 failed), null guard dropped (1 failed), ref update
  removed (1 failed), `ms` replaced by `0` (4 failed). The `__screenshots__/` folder created by the failing runs
  was deleted.
- `pnpm --filter @modular-house/ui lint` -> exit 0; `pnpm --filter @modular-house/ui typecheck` -> exit 0.
- React correctness: the timer is created only in the effect and cleared in its cleanup, so a StrictMode
  mount, cleanup and re-mount leaves one live timer, and `firedRef` survives the simulated re-mount (refs are
  preserved), so no double report. No timer is created during render or on the server.
- `specs/014-info-page/implementation-script.md`: compared with `git show dc92271:...`; only the T09 box changed
  from `[ ]` to `[x]` and the two-line `> note:` was appended after "Done when: tests pass."; the Sources,
  Outcome, Tests first and Done when lines are byte-for-byte unchanged, and T10 is untouched.

**Typing audit:** `any` found: none (the only grep hit is the English word "any" in the header comment,
`useDwell.ts:9`). `as` casts: none. `@ts-ignore` / `@ts-expect-error`: none. Non-null `!`: none. `unknown`
uses: none. Typing-rule deviation: "Typing rules" asks every hook for an exported options interface and result
interface, while the T09 Outcome fixes a positional signature returning `void`. The task line is the more
specific instruction, a `void` hook has no result to describe, and wrapping `ms` and `callback` in an options
object would break the fixed signature, so keeping the signature and exporting `UseDwellCallback<T>` is
accepted (see finding 3 for how it was recorded).

**Diff audit:** `git diff --name-only dc92271 763c0da` lists 5 files (`useDwell.ts`, `useDwell.test.ts`,
`packages/ui/src/index.ts`, `T09-use-dwell/change-log.md`, `implementation-script.md`); each is named in the
change log: yes. Dependency or lockfile changes: none.

**Findings:**
1. `packages/ui/src/components/LayerExplorer/useDwell.ts:1-28` - nit. "Code and comment rules" asks each new
   file header for purpose, layout, architecture and extension points. The header has PURPOSE, BEHAVIOUR, SSR
   and SOURCES but no ARCHITECTURE (callback ref plus per-mount fired set plus one effect keyed on `value` and
   `ms`) or EXTENSION POINTS section (for example: a reset of the fired set per page view would need a key or
   an explicit reset). Add the two short sections. The document references (`specs/014-info-page/plan.md`,
   sections "3.3 New hooks" and "5. Analytics"; `implementation-script.md`, section "Worklist", task T09) name
   the document, directory and section correctly.
2. `packages/ui/src/components/LayerExplorer/useDwell.ts:46` - nit. `callbackRef.current = callback` writes a
   ref during render, which React documents as unsafe under concurrent rendering (a discarded render can leave
   the ref pointing at an uncommitted callback). Harmless for this analytics callback and lint passes, but
   syncing the ref in an effect (`useEffect(() => { callbackRef.current = callback; })`, declared before the
   timer effect) or `useLayoutEffect` avoids the pattern; the "latest callback" test already guards the
   behaviour.
3. `specs/014-info-page/T09-use-dwell/change-log.md` ("Open for the owner") - nit. "Sources of truth, in order"
   says conflicting instructions are a stop-and-ask point; the task signature versus the hook-interface rule is
   such a conflict. The deviation is recorded and the choice is sound, but "Open for the owner" says "none".
   List it there so the owner can confirm that `void`, positional hooks are exempt from the options/result
   interface rule (this also affects how T10 and T11 are judged).
