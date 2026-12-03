# Prologue cinematic

Objective: play the authored four-scene prologue as a moving cinematic before the campaign map, reusing the first game's stage language, and make that staging reusable for later dialogue events.

Branch: `master` (baseline `a1cd4dfce7c993999b1ede0c3d85d617d40c2662`; existing working-tree changes preserved).
Delivery: ask-on-risk.
Runner: `npm run typecheck:web`, `npm test`, Playwright when visual approval allows.

## Specs

S1. A newly created story campaign plays the prologue before the campaign map. Continue/restore keeps resuming at the saved map boundary. Opening a development fixture that is not the story campaign does not prepend the prologue.
S2. The prologue keeps the approved text and order of `context/histories/prologo/01_portal_de_salida.md`: original DS1 looks, portal approach, system rejection («Regreso al Discord cancelado.»), Tomi identification, redirection to D&D, portal absorption and fade to black. Stage directions are presentation, never spoken lines.
S3. The portal scene shows real movement: actors change position, face their direction, the camera follows, the portal opens, actors are absorbed and the screen fades. A still portrait slideshow is not acceptable.
S4. Dialogue and system beats advance manually; skipping the cinematic is possible and cancels presentation state without writing campaign consequences. No timed auto-advance.
S5. Existing campaign dialogue events, their choices, deaths, autosave, audio and fixture IDs remain unchanged.
S6. Scenes 2–4 remain authored source; their DS2 body assets are implemented only when available, without substituting DS1 bodies for the transformed party.

## Tasks

- T1 Cinematic runtime + presenter seam (`inline`): done. Vendored DS1 `ScenePlayer`, cast and `zomboid-base`, canvas camera/actor/portal/fade, compact stage subtitles, notices, manual advance and skip.
- T2 Scene 1 authored staging (`inline`): done pending visual approval. Spread actor marks, portal open/redirect states, paced approach while reading, absorption and fade black.
- T3 New-game entry integration (`inline`): done. New story campaign plays the prologue before the map; Continue resumes at the saved map.
- T4 DS1 visual approval, then regression tests (`inline`): pending, blocked by user approval per the dialogue skill.
- T5 Scenes 2–4 and reusable event staging (`inline`): pending; needs DS2 full-body assets and approval.

## Log

L1. User: «si esto ahi que agregarlo al juego pense que estaba y ademas ahi que hacer una cinematica con movimiento y que vallas lelvando como en el anterior juego eso lo que queria tambien en los eventos de dialogos aca»

L2. Implemented the prologue stage: vendored DS1 runtime/sprites/background, canvas presenter with movement and camera, manual advance and skip, new-game entry, preview page. Typecheck and full unit suite pass. Visual regression tests intentionally deferred for approval, per the dialogue skill. Verified preview and real new-game flow with Playwright screenshots; Continue does not replay the prologue.
L3. Refined the portal mark: open violet on entry, crimson `redirect` when the system sends them to D&D, spread staging marks so the notice panel does not hide actors, and hid the empty subtitle shell during timed movement. `npm run typecheck:web`, `npm run build:web` and `npm test` (98 files, 865 tests) pass. Visual regression tests remain deferred until the user approves the look.
