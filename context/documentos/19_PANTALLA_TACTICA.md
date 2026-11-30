# Tactical battle screen

W8 adds a playable isometric screen driven by the real domain. It is a development page, not yet
wired into the campaign map or the save menu.

Open `http://127.0.0.1:5173/tactical-battle.html` with `npm run dev`.

## What is real

- `src/tactical/demo.ts` builds a validated W6 session from content v2, explicit terrain, spawns,
  allowances and party configuration.
- Movement, abilities, areas, turn economy, items and inspection call the same W6 APIs used by tests.
- Enemy turns call W7 `takeEnemyTurn`; the selection draw is committed to the saved RNG before acting.
- Dead units keep their cells: they can be crossed but not used as destinations.
- Restart rebuilds a fresh session from the same seed; it never mutates the previous one.

## What is demonstration only

- Names, HP, damages, ranges, uses and the enemy AI `slack: 4` are provisional values, not balance.
- Enemy pawns are procedural shapes; final enemy art is W10.
- The page has no campaign entry, no save/load UI and no persistence across reloads.
- Multi-effect and self-damaging abilities remain unsupported, as in W6/W7.
- Hidden information is not modeled.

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

- `npx vitest run tests/tacticalDemo.test.ts` — session construction, full battle to a terminal
  outcome, seeded replay identity and mid-battle save/reload bytes.
- `npx playwright test tests/browser/tacticalBattle.e2e.ts` — real clicks: move, bow attack, fireball
  area, enemy reply, restart and no console errors.
- Full suite and both typechecks.

The browser test asserts domain outcomes (movement spent, damage logged, acting side) rather than
pixels, so it survives visual iteration.
