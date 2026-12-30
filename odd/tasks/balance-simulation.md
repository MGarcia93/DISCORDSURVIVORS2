# Tactical balance simulation (T16 follow-up)

Objective: replace the static survival-envelope check with a reproducible tactical simulation where a competent ally AI tries to win authored campaign fights using the real board rules, and keep a guard test over the result.
Branch: `feat/balance-simulation`. Delivery strategy: single feature branch, work-unit commits. Test runner: `vitest run`.

## Specs
- S1: User: "che vamos a hacer lo detest de balanceo fijate vos intenta hacer un ia buena que intente ganar con mecanicas de juegos tactic". Build a reproducible balance simulation driven by a good ally AI that tries to win using tactical mechanics (movement, range, line of sight, area abilities, focus fire/lethals, healing, items, chest inspection, wait).
- S2: The simulation plays the authored campaign fights on the real tactical engine with the production enemy planner, default squad, level-gated abilities from progression, persistent HP/uses between fights, rests, carried consumables and chest loot. The player AI is deterministic and never rolls dice while planning.
- S3: Report per-fight outcome and margins; add an automated guard test and keep the existing static envelope test. No balance number is changed without evidence from the simulation.

## Tasks
- T1 [S1] complete: `src/balance/tacticalAllyAi.ts` enumerates legal move/ability/item/inspect/wait plans using the same range, elevation, sight, area and target-policy rules, then scores damage, kills, statuses, healing, items, chests, formation/cohesion, threat avoidance, burst-down risk and item/spell economy. Chests are pursued as an explicit objective even during combat (approach + inspect), and cure items are valued for poison/stun removal. Planning never rolls or mutates state.
- T2 [S2] complete: `src/balance/campaignSimulation.ts` exposes isolated-fight and full-campaign runs with per-encounter enemy profiles, exclusive route selection (`thundertree`/`wyvern-tor`), persistent sheets/inventory for the campaign run, rests, chest loot, story inventory rewards, and between-fight party-screen potion use.
- T3 [S3] complete: `tests/balanceSimulation.test.ts` guards that the AI wins at least 90% of isolated fights on both authored routes and reports every fight with `BALANCE_REPORT=1`. The full campaign run is an opt-in diagnostic (`BALANCE_CAMPAIGN=1`). Report below records observed outliers; no authored numbers changed in this pass.
- T4 [S1–S3] complete: engine snapshot validation reuse keeps the 95-fight simulation practical; targeted tactical/snapshot tests pass (17 files/212 tests) and the full unit suite passes except the pre-existing `chapter1ImageMaps.test.ts` M03 tile failure unrelated to this branch.

## Observed results (seed 2)
- Isolated fights, route `thundertree`: 50 fights, 48 victories. Defeats: `c3.s3a.step4` (`c3-s3a-venomfang`, L4) and `c4.s2.step1` (`c4-s2-south`, L5). Several victories still lose a sheet (e.g. Glasstaff loses Negro; c3.s1.road loses Johnny; Nezznar wins with Papafrita and Negro dead).
- Isolated fights, route `wyvern-tor`: 48 fights, 47 victories. Defeat: `c4.s3.step2` (`c4-s3-nezznar`, L5). `c3.s3b.step3` (Brughor+Gog) is fought at L4 on this route; the static guard counts it at L5 because it plays both exclusive branches in index order.
- Full campaign run (`thundertree`, seed 2): 22 victories then defeat at `c2.s4.step4` (Glasstaff) after Negro died in `c2.s3.step5` (guards) and the party entered the boss with 49 HP and no potions/heals left. Across seeds 1–4 the same attrition zone (four-fight stages in chapter 2 with one rest and finite potions) produced at least one permanent death before chapter 3.

## Findings and caveats
- The tactical AI is strong enough to clear 48/50 (A) and 47/48 (B) isolated fights, but the tight static-envelope outliers (Venomfang slack 1.05, Nezznar 0.19, c4-s2-south 1.46) remain losses; Ghoul stun chains and Nezznar's burst/stun are the main causes.
- The campaign persistence diagnostic shows the static guard's per-fight full-heal model is optimistic: four-fight stages share one rest's healing charges and a nearly finite potion stock. That is the first candidate for a later balance pass, not a reason to weaken the AI.
- Route B's real level curve is lower than the old linear index model (Brughor+Gog and s4 mercenaries at L4). Both routes are now explicit in the simulation and test.
- AI heuristic weights are tuning defaults, not canonical balance; `simulateIsolatedFights` and `simulateCampaignBalance` are read-only over authored data and can be rerun per step with `BALANCE_ONLY=<stepIds>`.

## Log
- L1 (2026-12-29): User: "che vamos a hacer lo detest de balanceo fijate vos intenta hacer un ia buena que intente ganar con mecanicas de juegos tactic".
- L2 (2026-12-29): Implemented ally AI, isolated and campaign simulations, engine validation reuse, tests and balance report. No balance numbers changed; recommended next step is a targeted pass on the flagged outliers and chapter-2 attrition economy.
- L3 (2026-12-30): User: "esyo rs hagarranfo tdos los items y usanolos". Strengthened chest looting (explicit approach plan while enemies are present, higher inspect value), made cure items (antidote/stimulant) beat ordinary attacks when a matching condition is present, and added `chestsAttempted` reporting + guard assertion that every c1-s1 chest is attempted. A failed d20 check still locks the chest by authored rules; the AI attempts all three and carries any successes.
- L4 (2026-12-30): User: "pdfo tendeia que saberlo y es mas hace trampa y pensa en donde usarlo sabien que viene tanyo el camvio de personaje como el uso de habilidad". Added campaign foresight ("cheat"): the simulation precomputes fights until the next rest, whether the current fight is a boss, and whether a boss is still ahead before resting, then adjusts limited-ability/heal/item reserves (spend on bosses and the last fight before rest, conserve when a boss awaits). Enemy threat now respects exhausted enemy ability charges. Chest looting is assigned to one closest eligible looter with a commitment bonus only while healthy, so the rest of the squad keeps fighting instead of all detouring.
