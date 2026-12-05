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
- A fight is flagged when rounds-to-kill exceeds the rounds the party survives. The tuned bosses must also keep at least 0.9 rounds of slack.

## Tasks
- T1 [S1,S2] complete: computed the audit for all 50 fights. Only the final Nezznar encounter exceeded the envelope (Nezznar + two giant spiders, 262 HP / 34 DPR at level 5).
- T2 [S2] complete: removed one giant spider from `c4-s3-nezznar` (now Nezznar + one giant spider, 226 HP). The final fight moves from kill 6.5 / survive 4.3 to kill 5.7 / survive 5.8.
- T3 [S1–S3] complete: `tests/balance.test.ts` reproduces the table and fails if any fight exceeds the envelope; it also requires an authored encounter for all 50 fights. Full unit 109 files/901 tests, both typechecks, builds and `git diff --check` pass.

- T4 [S2,S3] complete: second pass on the borderline bosses. Venomfang 200→175 HP, Brughor 95→85, Gog 105→90, Mormesk 130→100 and its curse 14→12. Slack is now Brughor+Gog 1.03, Venomfang 1.05, Mormesk 1.08; the guard requires kill ≤ survive plus ≥0.9 slack on those three. 116 files/926 tests.

## Findings and caveats
- Venomfang, Brughor+Gog and Mormesk were the borderline bosses under the pessimistic model and received a second pass (see T4). Nezznar remains the intentionally tight finale (0.19 slack).
- The model ignores positioning, ability targeting, conditions, deaths and action economy, so it is a guard against gross outliers, not a difficulty certification.
- The naïve browser battle helper still loses the Stage 1 reinforcements fight; that is a harness/tactics limitation (the model and a human using the stronger abilities can win), documented separately.
- No player stat growth was added; if playtests show the late campaign is still too hard, the next decision is either lower later enemy numbers further or authorize level-based HP growth.

## Log
- L1 (2026-12-05): User: "fijate vos" after asking whether to simulate or playtest.
- L2: Audit flagged only the final Nezznar fight; adjusted its adds.
- L3: Added the reproducible balance guard test; no other numeric changes without play feedback.
- L4 (2026-12-05): User: "dale" to balance Venomfang, Brughor+Gog and Mormesk. Applied T4 and tightened the guard.
