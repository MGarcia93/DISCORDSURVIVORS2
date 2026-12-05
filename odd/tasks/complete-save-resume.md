# Saved-game checkpoints (standard)
Objective: persist the complete modeled run at completed activities and map boundaries, so closing mid-fight or mid-dialogue returns to the last checkpoint. Branch `feat/complete-save-resume`; baseline `e4946bc` plus preserved human changes.
Delivery: ask-on-risk. Runner: Vitest, TypeScript, Playwright. Mirror: `odd/complete-save-resume/tasks`.

## Specs
- S1: "che vamos a imprementar todo lo de guardado que teien que guardar inventario qn eta muerto cuacuanta vida tiene todos los eventos o varibles a guardar todo eso de una ves para no tenerlo mas". Persist inventory, party/reserve HP/deaths/ability uses, progression, campaign flags/choices/resolutions and narrative consumption. Preserve three independent slots and rejected-write safety.
- S2 (superseded 2026-12-05): an earlier answer ("si") asked for exact mid-fight/dialogue resume, and a first slice was implemented. The user corrected it: "SI CREOQ EU HABIAMOS DICHO ESO POR que es el estandar". Saves are standard checkpoints at completed activities and map boundaries; closing mid-activity returns to the last boundary. No per-action or per-line autosave, no active-encounter cursor.
- S3: Existing saves remain recoverable rather than silently overwritten. Old v2 saves decode unchanged; malformed/incompatible saves remain rejected.

## Tasks
- T1 [S1,S3] complete: save v2 persists party and reserve resources, inventory, progression and the campaign boundary checkpoint; three slots and optimistic write rejection are covered by `tests/browser/campaignSaves.e2e.ts` and the snapshot tests.
- T2 [S1,S2] complete: autosave runs only when the campaign is at a boundary (completed event/rest/combat or the map). Mid-activity actions deliberately do not write. `campaignSaves.e2e.ts` asserts the saved bytes stay identical during a battle and only change when the result closes.
- T3 [S1-S3] complete: full unit suite, both typechecks, builds and the campaign-save browser cases pass. The temporary active-encounter save/restore slice was reverted when the standard was confirmed; no active-activity format remains.

## Log
- L1 (2026-12-04): Original request quoted in S1.
- L2 (2026-12-04): Corrected the explorer agent to the configured one; mapping completed.
- L3 (2026-12-04): "si" to exact mid-fight/dialogue resume. Later superseded by L6.
- L4/L5 (2026-12-04): Early blocker from another session editing the same files; resolved after that work was committed.
- L6 (2026-12-05): User correction: "SI CREOQ EU HABIAMOS DICHO ESO POR que es el estandar". Standard checkpoint saves are the decision. An implemented mid-battle/event-dialogue active-save slice was reverted; the committed boundary behavior remains.
- L7: The existing browser case already enforces the standard: during a real battle the save bytes do not change; after closure the defeated boundary, deaths and zeroed HP/uses are persisted. No active-activity format is written.
