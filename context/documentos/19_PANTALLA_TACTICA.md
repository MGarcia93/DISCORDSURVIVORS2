# Tactical battle screen

W8 adds a playable isometric screen driven by the real domain. The screen is a reusable component
(`web/tactical/screen.ts`) that receives a host element, an initial `TacticalBattleView` and a submit
callback, so the standalone page and the campaign shell share the same presentation.

Open `http://127.0.0.1:5173/tactical-battle.html` with `npm run dev` for the demo page.

## What is real

- `src/tactical/demo.ts` builds a validated W6 session from content v2, explicit terrain, spawns,
  allowances and party configuration.
- Movement, abilities, areas, turn economy, items and inspection call the same W6 APIs used by tests.
- Enemy turns call W7 `takeEnemyTurn`; the selection draw is committed to the saved RNG before acting.
- Dead units keep their cells: they can be crossed but not used as destinations.
- Restart rebuilds a fresh session from the same seed; it never mutates the previous one.

## What is demonstration only

- Names, HP, damages, ranges, uses and the enemy AI `slack: 4` are provisional values, not balance.
- Allies use traced pixel-art SVG (`web/assets/sprites/<character>/{idle,selected,hurt}.svg`) mapped
  to the four approved characters. Each state comes from the owner-supplied reference sheets with
  the same method as the Maxi set: background keying, connected components, k-means palette, median
  filter and horizontal rect runs (`scripts/trace-character-sprites.mjs`). Enemies still use the
  authored procedural figures (`web/enemies.ts`); the reference mage/Maxi set remains available for
  preview. Walk uses the idle pose with the shared gait because the sheets carry no walk frames.
- The demo page has no campaign entry, no save/load UI and no persistence across reloads.
- Multi-effect and self-damaging abilities remain unsupported, as in W6/W7.
- Hidden information is not modeled.

## Campaign reuse

The `app-tactical` fixture plays a campaign encounter on the same component inside the app
`battleHost`. Its content is schema v2 (`web/app/tacticalContent.ts`): explicit cells, movement,
tactical abilities and terrain. The encounter controller already owns the tactical session, so the
screen only submits `TacticalCommand`s and renders the returned view and facts.

- `initializeRunResources` builds persistent sheets for v2 content; the legacy slot constructor still
  refuses v2. After every campaign fixture moved to the tactical board, the legacy slot battle screen,
  its Phaser scene, its standalone page and their browser tests were removed. The slot combat domain
  and the console harness remain for the domain layer.
- Autosave validates against the fixture's own content, not the shared prototype dataset.
- There is no fallback battle path: an encounter that is not tactical is rejected with an explicit
  message instead of silently rendering something else.
- The fixture's enemies are demonstration values (6 HP, AI `slack: 2`); the battle is one squad of
  four squires against two raiders.

## Controls

The battle menu follows the Final Fantasy Tactics Advance layout: a translucent blue window fixed
at the bottom-right with a MENU header, plus a portrait card with name, HP, movement and action
state at the bottom-left.

| Entry | Submenu |
|---|---|
| Move | Highlights reachable cells; clicking one spends only its path cost and reopens the menu. |
| Action | Abilities with remaining uses, Items (potions), Inspect (d20 + wisdom) and Back. |
| Wait | Forfeits remaining action/movement. The turn also ends automatically when both are spent. |
| Status | Read-only summary of HP, movement and action state, with Back. |

UI copy is English like the rest of the game; the reference layout is Spanish FFTA.

The menu closes while choosing a destination or a target. Arrow keys move the cursor, Enter confirms,
Escape or Backspace goes back, and Escape or right-click cancels the current selection.

Items opens the potion list; inspecting rolls against the configured difficulty and success adds a
potion to the shared inventory. Movement is retained after acting and after using items or inspection.

Feedback: floating d20 result per affected unit, combat log, HP list and turn/movement header.
`prefers-reduced-motion` shortens delays and removes the animated lift, but never skips logic.

## Verification

- `npx vitest run tests/tacticalDemo.test.ts tests/tacticalCampaignFixture.test.ts` — session
  construction, full battle to a terminal outcome, seeded replay identity, mid-battle save/reload
  bytes and the campaign fixture's v2 content and roster.
- `npx playwright test tests/browser/tacticalBattle.e2e.ts tests/browser/tacticalCampaign.e2e.ts` —
  real clicks on the demo page (move, bow attack, fireball area, enemy reply, restart) and on the
  campaign fixture (map entry, tactical victory, result and completion).
- Full suite and both typechecks.

The browser test asserts domain outcomes (movement spent, damage logged, acting side) rather than
pixels, so it survives visual iteration.

## Terminal banner

Victory, defeat and escaped outcomes share `battleOutcomeText`: `Victory` / `The enemies are down.`,
`Defeat` / `The party has fallen.`, `Escaped` / `The enemy got away.`. The campaign result screen labels
an escaped combat `Escaped` and returns to the map; it is not a defeat.
