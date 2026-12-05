# First-pass balance audit (T16)
Objective: find and fix combat nodes that are clearly outside the party's survival envelope, using a reproducible model. Final feel still needs human play; this pass is not a claim of balanced difficulty.

## Specs
- S1: "fijate vos". The user delegated the first balance judgment after content and progression were complete.
- S2 (plan T16): audit existing numeric data, tune HP/defense/speed/damage/healing/resources where applicable, preserve authored identities and rules, and separate provisional values from human play feedback.
- S3: no stat growth on level-up (approved policy); the party's HP/healing is fixed and progression only adds abilities, so late encounters must fit that power.

## Model
- Walk the authored combat/boss steps in order; assign the level reached by accumulated XP (thresholds 0/300/900/2700/6500; normal 150, boss 400).
- Party: default four (papafrita, negro, papasito, johnny). HP from heroes; healing = twice the best heal + two potions; damage per round = best limited damage for its uses plus the best unlimited ability for the remaining rounds of a six-round window.
- Enemy: total max HP and summed best single-target damage per round from `data/combat/abilities.json`.
- A fight is flagged when rounds-to-kill exceeds the rounds the party survives, with a 1.3× tolerance.

## Tasks
- T1 [S1,S2] complete: computed the audit for all 50 fights. Only the final Nezznar encounter exceeded the envelope (Nezznar + two giant spiders, 262 HP / 34 DPR at level 5).
- T2 [S2] complete: removed one giant spider from `c4-s3-nezznar` (now Nezznar + one giant spider, 226 HP). The final fight moves from kill 6.5 / survive 4.3 to kill 5.7 / survive 5.8.
- T3 [S1–S3] complete: `tests/balance.test.ts` reproduces the table and fails if any fight exceeds the envelope; it also requires an authored encounter for all 50 fights. Full unit 109 files/901 tests, both typechecks, builds and `git diff --check` pass.

## Findings and caveats
- Venomfang (228 HP), Brughor+Gog (200 HP) and Mormesk (188 HP) are borderline under the pessimistic model; killing their adds first should make them playable, but they need a real playtest.
- The model ignores positioning, ability targeting, conditions, deaths and action economy, so it is a guard against gross outliers, not a difficulty certification.
- The naïve browser battle helper still loses the Stage 1 reinforcements fight; that is a harness/tactics limitation (the model and a human using the stronger abilities can win), documented separately.
- No player stat growth was added; if playtests show the late campaign is still too hard, the next decision is either lower later enemy numbers further or authorize level-based HP growth.

## Log
- L1 (2026-12-05): User: "fijate vos" after asking whether to simulate or playtest.
- L2: Audit flagged only the final Nezznar fight; adjusted its adds.
- L3: Added the reproducible balance guard test; no other numeric changes without play feedback.
