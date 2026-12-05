# Dynamic combat squad

Objective: the player picks up to four heroes for combat; encounters are rebuilt from that squad while authored story scenes keep featuring everyone.
Branch: not created — the worktree already carries concurrent sessions' uncommitted changes; work stays uncommitted until a clean slice can be separated.
Runner: `npm test`, `npm run typecheck:web`, `npm run test:browser`.

## Specs

- S1: "Escuadrón de hasta 4 elegido entre los 7, solo para combate."
- S2: "Las escenas muestran a todos; el escuadrón no cambia la historia."
- S3: "Los encuentros se generan desde el escuadrón, no desde una lista fija."
- S4: New game keeps the save-slot choice ("elegir y cuando haces nuevo tambien que elija donde") and then chooses the squad before starting.
- S5: Squad membership defines combat bindings and persistent resources; a restored save must validate against its own party, not a fixed four.
- S6: Party changes must never reset HP or uses, and never revive dead sheets (map manager, later task).
- S7: "rl current paryi tendria que esyar en todas las vista no tendria que ser parte del tab o resumen"; "mo se si seprar abilities eso tendria qe esyar dentro del perosonaje"; "y el selector puede ser selccionandoo con sprite del juego". Implement the approved concept: group overview, sprite-based character selector, individual Status/Abilities/Outfits, Formation and shared Inventory. The applied-party strip belongs to the shared shell, not an individual tab. Mobile is landscape.
- S8: "ok vamos pero acordate que tienen niveleslos personajes". Show supplied character levels and authored ability-unlock tiers; do not infer a current level from the flattened ability list or introduce a progression/save-format change within this UI task.

## Tasks

| ID | Spec | Route | Status | Evidence |
| --- | --- | --- | --- | --- |
| T1 | S1,S3,S5 | inline | done | `src/content/squadEncounters.ts`, `web/app/squad.ts`, `web/app/squadScreen.ts`, party-aware resolver in `src/persistence/campaignSnapshot.ts`. Unit `tests/squadEncounters.test.ts`; browser `tests/browser/squadSelection.e2e.ts` (8 passed with product menu); full unit 102 files/880 tests; typecheck and build pass. |
| T2 | S1,S2,S4 | inline | done | New game slot confirm opens the squad picker; default four, cap four, minimum one; saved party keeps the chosen order. |
| T3 | S6 | pending | — | Map party manager (swap/heal) not implemented yet. |
| T4 | S2 | pending | — | Battle HUD portraits for Maxi, Solago and Warrior still fall back to generic position art. |
| T5 | S1,S3 | pending | — | End-to-end battle with a reduced squad not verified: the concurrent prologue cinematic keeps the story scene open in the browser probe. Unit coverage proves encounter generation and resource initialization. |
| T6 | S7,S8 | inline | UI implemented; current-level binding unavailable | Approved concepts implemented in `web/app/partyScreen.ts` and scoped `partyScreen.css`. One understood UI unit; no writer trigger. 8 party + 5 product-menu browser tests, 883 unit tests, web typecheck and web build pass. No commit: the tree includes concurrent work. Current level remains null because `SheetResources` has no level; actual authored ability unlock levels are displayed. |

## Log

- L1 (verbatim): "che el coso de mmanager de equipo"
- L2 (verbatim): "si pero no tendria que ser asi" — rejects the fixed four authored allies and the story naming them as the combat party.
- L3 (verbatim): "si" — confirms the model: squad up to 4 for combat, scenes show everyone, encounters generated from the squad.
- Baseline: encounters are authored with four fixed allies (`data/encounters/c1-stage1.json`), binding validation requires one binding per encounter ally with a matching definition, and snapshot decode resolved `initialResources` by fixture id only.
- Decision: a pure `squadContent` projects ally slots from the squad while preserving authored cells and enemies; the base content is never mutated.
- Decision: the save resolver now receives the saved party, so a two-member squad restores its own resources.
- Verification: 2-member party round-trips through localStorage and reload; four-member default produces the previous behaviour; development fixtures unchanged.

## Loot increment (2026-12-04)

- L4 (verbatim): "ok le dejamos 2 pociones de inicio que eso sea configurable ... lo de los cofre fijate que sea en algun objeto del mundo com la carreta o argoles ... no se si que aparescan en algun objeto random ... o que siempre aprescan ene l mismo lado porqu puede ser mas coeherente por historia"
- Decision: starting potions live in `web/app/storyLoot.ts` (`STARTING_POTIONS = 2`), together with healing and chest difficulty.
- Decision: chests stay fixed and tied to a visible prop for story coherence: the authored wagon on the ambush map, plus crate stacks added to the patrol and reinforcements maps. Random per-run loot would need the chosen cell persisted.
- Evidence: `tests/storyBattleLoot.test.ts` prepares the real tactical session and asserts two potions plus one inspectable chest; 103 files / 883 unit tests pass.

## Visual party panel (2026-12-04)

- L5 (verbatim): "ahora algo el selector de persoanje no me gusta uno donde esta y 2 que es solo eso la idea quesea un [imagen de roster] que vas viendo los personaje y podes usar items apra curar o cosas asi esto tendria que estar para entrar e la parte de nodo y tendria que salir cuando apenas entras al mapa de nosodo la primera vez porque no tenes elegidos personajes"
- L6 (verbatim): "igual creo que eentas estamosen la visual no en eso"
- Decision: squad selection leaves the New game flow. The campaign starts with the authored four and the party panel opens by itself on the first map entry; the map exposes a Party button afterwards.
- Visual: 7-hero grid with illustrated faces, HP or Reserve, slot badges, focused detail with HP bar, Squad/Items tabs and carried potions.
- Limitation: applying a different squad rebuilds the run only before the first resolution; afterwards the panel is readable but locked. Persistent items and page-level healing remain pending.
- Evidence: tests/browser/partyScreen.e2e.ts (auto-open, map button, 2-member reload), product menu tests, 103 files / 883 unit tests, build and typechecks pass.

## Usable map potions (2026-12-04)

- L7 (verbatim): "ok péor lode  item solo te muestra  pro como usas"
- Decision: the run carries a persistent inventory (`inventory` in the campaign snapshot, optional for older saves). New runs start with `STARTING_POTIONS`; use from the Items tab on a wounded party member, heals `POTION_HEALING`, consumes one and saves immediately.
- Evidence: tests/browser/partyScreen.e2e.ts heals 10 -> 16 HP and stock 2 -> 1 through a real reload; 103 files / 883 unit tests, product-menu suite, typechecks and build pass.

## Game-like item interaction (2026-12-04)

- L8 (verbatim): "te parece biene sto que sea elegir un objeto tque salga a quiern e ... es como que estas haciendo un meno de web para que para un juego"
- Decision: Items is not a list with per-member buttons. The roster grid stays visible; a hotbar holds the potion slot. Tap the potion to arm it, then tap a wounded applied member to heal. Invalid targets never highlight.
- Evidence: tests/browser/partyScreen.e2e.ts arms the slot, heals through the card and persists; screenshot inspected.

## Map-wide squad changes (2026-12-04)

- L9 (verbatim): "che en el mapra me aparece la parti pero no deja si eno estoy en el primer step ... sale asi"
- Fix: the party panel no longer locks after the first node. Applying at any map boundary rebuilds from the checkpoint, keeps the HP and uses of members that stay, gives joining members full health, and cannot remove a fallen sheet (leaving and rejoining must never revive it).
- Limitation: removed living members have no bench record, so they rejoin at full health.
- Evidence: party test reapplies a squad from the map button; 103 files / 883 unit tests, product menu suite and build pass.

## Tactics-style party window (2026-12-04)

- L10 (verbatim): "iguale el parte de item tampoco me gusto porque selecciono el apartadod e item y lo unioc que hace es mostar una parte mas de items ... que sea un ventana tipo transcion asi como tftactic ... para que puedas meterte ver el personaje habilidades ydescripcion"
- L11 (verbatim): "lo de la habilidad capas lo vemos despues vmaos a lo de este menu"
- Change: full-frame party window (blue diamond field, top tabs, roster left, sheet right, hotbar below) instead of a centered modal. Squad tab handles membership with an explicit add/remove action; Status tab shows Move/Speed/Attack/Defense plus every ability with name, description and remaining uses. Items live in the always-visible hotbar, armed before targeting.
- Deferred by the user: limiting the number of active abilities (loadout).
- Evidence: party browser suite passes and both screenshots were inspected; 103 files / 883 unit tests, typechecks and build pass.

## FFTA-style command menu (2026-12-04)

- L12 (verbatim): "no me gusta repensalo todo no hagas coolo agrandar que sea un mueno de juego"
- L13 (verbatim): "tipo de ff tactic que te pase las imagenese"
- L14 (verbatim, approval): "si"
- Direction taken from the three FFTA references: heroes standing on a diamond field with a lit selection ellipse, a compact portrait/HP plate, and a separate command window; the sheet is its own screen, not a sidebar beside the roster.
- Pages: home (lineup + Characters/Formation/Bag/Return), characters (roster field), sheet (stats, ability list, description panel), formation (4 positional slots), pick (replacement/swaps), bag (item list + item detail), target (only healable applied members are enabled).
- Formation drafts stay local: leaving without Confirm discards them and the saved party bytes are untouched (pinned by test). Falling members cannot be moved; the removal path is disabled for them.
- Keyboard: Arrows/Home/End cycle commands, Enter activates, Escape returns one level. Focus returns to the clicking control when the window closes, and the covered map is inert while it is open.
- Responsive: single column under 760px, figures shrink and the command window goes below the lineup; no horizontal overflow (pinned by test).
- Asset limit: papafrita/negro/papasito/johnny use the approved battle figures; solago/warrior/maxi have only portraits, so they show a framed portrait instead of an invented sprite.
- Evidence: 6 party browser tests, 5 product-menu tests, 103 files/883 unit tests, typecheck:web, build:web, git diff --check.

## Party menu aligned to the concept sheet (2026-12-04)

- L15 (verbatim): "sabes que proba utiliza esta skill por lo menos una vesporque no se porque cambiante todo el diseño ademas agregaste equipamento cuando dijismo que no iba estas vbasntte mal"
- L16 (verbatim): "yo nunca te dije eso de usar a tomy"
- L17 (verbatim): "si esto tenes de imagen de concepto" (attached: Menú de Party, UI responsive PC + Celular)
- Corrections: Equipment tab removed for good; the inferred maxi→tomi portrait change was reverted (never requested).
- Structure follows the concept: Party plaque plus four tabs (Summary, Formation, Abilities, Inventory); roster column with gold selected row and pointer; Summary shows bust portrait, name, role, HP bar, 2x2 stats box, focused ability description and Party/Reserve strips; Formation shows all seven combat sprites in one row with numerals and dimmed reserves; mobile stacks the roster as a horizontal strip.
- Not shown because the game has no such data: level, experience, mana and equipment.
- Evidence: typecheck:web, build:web, git diff --check, desktop 1440x1000 and mobile 390x844 screenshots inspected. Browser tests remain paused at the user's request and still target the earlier layout.

## Party window fixes after review (2026-12-04)

- L18 (verbatim): "hce hiciste algo por esto porque ... esto se ve mal mucho escacio no se porque cada uno tiene un tamaño disitinto y ... porque eesta el apartdao del parti ahi no tendria que estar en otro lado"
- Standees had content-based widths, so long names stretched the sprite; every standee now has one fixed width.
- Party and Reserve strips removed from Summary and Inventory; Summary shows the focused ability description and the hero's combat figure instead.
- The window is sized to its content and centered; a short-screen media query keeps it from scrolling on 800px-high displays.
- Evidence: typecheck:web, build:web, git diff --check; screenshots at 1907x797 and 1440x1000 inspected. Browser tests still paused and outdated.

## Approved concept implementation (2026-12-04)

- L19 (verbatim): "ok vamos pero acordate que tienen niveleslos personajes"
- L20 (verbatim): "poque es dcis en ka planilla que mpo lo pusite en ningun lado solo te lo acorde parsa ahora que implentes los concepts"
- Implemented the approved mockups, not another redesign: Overview summarizes the applied group; Characters uses the seven actual combat sprites as a selector and contains Status, Abilities and Outfits; Formation edits a local draft; Inventory targets only wounded applied members. Current party is a shared shell element in every view. Equipment remains absent. Outfits only shows the existing appearance; biography remains explicitly unauthored.
- Existing formation/healing callbacks remain the persistence boundary. No progression rules, save schema, battle balance or character identities were changed.
- Level evidence: `src/content/combatFiles.ts` defines authored unlock tiers 1–5 and flattens them into actor abilities. `src/integration/campaignBattle.ts` defines current sheet resources without a level or XP field. Ability descriptions now expose their authored unlock level; the screen supports a supplied current level (browser fixture verifies level 3), while the app honestly supplies null until a runtime level source exists. A dash is not level 1 and the highest unlock tier is not a current character level.
- Observed RED: the approved-concept browser probe failed on the missing group Overview before implementation. Observed GREEN: 8 party and 5 product-menu browser tests; 103 unit-test files / 883 tests; `npm run typecheck:web`; `npm run build:web`; `git diff --check`.
- Screenshots of all six states inspected at 1440×900 and 844×390. Landscape Overview, Status, Outfits, Formation and Inventory fit without page scrolling; the ability list and its description have bounded internal scrolling. Current party and Return remain visible.
- An initial fallen-save probe was invalid because it omitted campaign death records. Replaced it with a public-screen browser fixture, proving fallen members remain inspectable but cannot move or receive items. No production persistence change was made to accommodate a malformed fixture.
- Risk: none for this UI delta; no stored data format, progression rules, dependencies or shared combat helpers changed. Existing bench-resource loss on removal and disconnected combat inventory are prior limitations, not resolved here. Work remains uncommitted alongside concurrent edits.
