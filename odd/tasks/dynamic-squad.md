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

## Tasks

| ID | Spec | Route | Status | Evidence |
| --- | --- | --- | --- | --- |
| T1 | S1,S3,S5 | inline | done | `src/content/squadEncounters.ts`, `web/app/squad.ts`, `web/app/squadScreen.ts`, party-aware resolver in `src/persistence/campaignSnapshot.ts`. Unit `tests/squadEncounters.test.ts`; browser `tests/browser/squadSelection.e2e.ts` (8 passed with product menu); full unit 102 files/880 tests; typecheck and build pass. |
| T2 | S1,S2,S4 | inline | done | New game slot confirm opens the squad picker; default four, cap four, minimum one; saved party keeps the chosen order. |
| T3 | S6 | pending | — | Map party manager (swap/heal) not implemented yet. |
| T4 | S2 | pending | — | Battle HUD portraits for Maxi, Solago and Warrior still fall back to generic position art. |
| T5 | S1,S3 | pending | — | End-to-end battle with a reduced squad not verified: the concurrent prologue cinematic keeps the story scene open in the browser probe. Unit coverage proves encounter generation and resource initialization. |

## Log

- L1 (verbatim): "che el coso de mmanager de equipo"
- L2 (verbatim): "si pero no tendria que ser asi" — rejects the fixed four authored allies and the story naming them as the combat party.
- L3 (verbatim): "si" — confirms the model: squad up to 4 for combat, scenes show everyone, encounters generated from the squad.
- Baseline: encounters are authored with four fixed allies (`data/encounters/c1-stage1.json`), binding validation requires one binding per encounter ally with a matching definition, and snapshot decode resolved `initialResources` by fixture id only.
- Decision: a pure `squadContent` projects ally slots from the squad while preserving authored cells and enemies; the base content is never mutated.
- Decision: the save resolver now receives the saved party, so a two-member squad restores its own resources.
- Verification: 2-member party round-trips through localStorage and reload; four-member default produces the previous behaviour; development fixtures unchanged.
