# Tactical campaign wiring

Objective: host the W8 tactical board inside the campaign shell and play a campaign encounter on it.
Branch: `feat/tactical-combat`. Delivery: work-unit commits on the feature branch (no push).
Test runner: `npx vitest run` for the domain, `npx playwright test tests/browser` for the web screens.

## Specs

S1. The tactical battle screen is a reusable component: it receives a host element, an initial
`TacticalBattleView`, and a submit callback for `TacticalCommand`; it owns its own DOM, styles and
animation frame; it exposes `update(view)` and `dispose()`. It must not read demo content, import the
demo module, or look up document-wide element IDs (only within its host).
S2. `web/tactical-battle.html` keeps working through that component with the demo session and demo AI
profile, keeps its controls (Move, Action, Items, Inspect, Wait, Status, Restart, keyboard, cancel)
and its per-target d20 feedback. Browser tests may only change where log wording now comes from the
domain event stream instead of the local enemy plan.
S3. A campaign fixture with content schema v2 plays its combat step on the tactical board inside the
app `battleHost`: map start → tactical screen → player commands → terminal result → campaign result
screen, with HP, charges and deaths carried back to the run resources.
S4. Existing fixtures keep the legacy slot battle exactly as today; the app content is per fixture, so
a tactical fixture does not rewrite `data/prototype/console.json`.
S5. The tactical screen is legible in the app shell and keeps `prefers-reduced-motion` behavior.
S6. The slot battle presentation is removed from the game: every fixture plays on the tactical board,
its screen, Phaser scene, standalone page and their browser tests are deleted, and an encounter that
is not tactical is rejected instead of falling back. The slot combat domain and console harness stay
for the domain layer.

## Tasks

T1. Extract `web/tactical/screen.ts` (+ `screen.css`) from `web/tactical-battle.ts`; make
`web/tactical-battle.ts` a thin bootstrap over the demo driver. S1, S2, S5. Done — component owns its
DOM, styles and animation frame; demo page passes its browser tests unchanged.
T2. Add a v2 fixture content + terrain in the app, wire `options.tactical`, and render the tactical
screen in `battleHost` instead of refusing it. S3, S4. Done — `initializeRunResources` gained the v2
roster path; legacy slot construction still rejects v2.
T3. Browser test for the app tactical circuit; update docs 14/19; full suite + both typechecks. Done.
T4. Remove the slot battle presentation: v2 campaign content for every fixture, port the campaign
browser flows to `tests/browser/tacticalPlay.ts`, delete `battleScreen`/`BattleScene`/`layout`/
`main.ts`/`index.html` and `battle.e2e`/`battleLifecycle.e2e`, and keep the legacy controller path
rejected at the app boundary. S6.

## Log

L1. User: "segimos con lo que estabamos". Resumed the W9 handoff: componentize the tactical screen,
add the tactical campaign fixture, then decide the legacy fallback.
L2. Evidence 2026-11-30: `npx vitest run` 73 files / 702 tests; `npx playwright test` 76 tests;
`npm run typecheck`, `npm run typecheck:web`.
L3. User: "sacamos si ya no se va a usar". The slot battle is not part of the game plan, so its web
presentation is removed; the domain and console remain. The comment overlay now docks into the
tactical panel on narrow screens.
L4. User: "dale". Finished the removal: deleted the slot presentation adapter and campaign bridge,
made tactical setup mandatory for combat activities, ported the dialogue integration probe and the
application flow probe, and kept 673 unit / 61 browser tests green.
L5. User: "ok dale" (W10). Allies now draw the four approved figures, enemies have two authored
procedural figures, and walking uses a lift/lean/dust gait with feet-anchored shadows and HP bars.
L6. User asked for SVG sprites with separate parts, at the reference level. Added `web/battleSprites.ts`
with named groups and generated walk poses; honest limit noted: this is a 16-bit stylization, not the
painted level of the reference cards.
L7. User pointed out the Maxi combat set is already SVG and asked for that level. Rebuilt the tracer
from memory #1439 and generated the four traced sets. Known cleanup: some cell crops still include
panel rules and the dead pose is fragmented, so the board uses the idle pose rotated for death.
