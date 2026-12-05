# Character progression (T11)
Objective: XP, levels and authored ability unlocks that persist with the run and are narrated in-world by the DM and each character's own source. Runner: Vitest, TypeScript, Playwright.

## Specs
- S1 (user): "ok pero pensa eso a nivel sde la historia y quien da cada uno". Progression must be narrated in the story: Tomy awards the party XP; each character's new abilities come from its own in-world source.
- S2 (plan S11): "a todo esto pensa que los personaje ganan exp asique tiene nivels ... poder aprender habilidades que ya estan definida a que nivel aprenden". Reuse the authored learning table; do not invent thresholds or standard D&D behavior silently.
- S3 (policy confirmed): D&D 5e 2014 thresholds `0/300/900/2700/6500` (levels 1–5); XP on a closed combat/boss resolution with victory, negotiation or escape (never defeat, never mid-battle); every active party member earns the full amount, including downed members; leveling never heals, never raises stats; learned abilities are usable immediately. Provisional encounter rewards: normal 150, boss 400 (editable in `data/progression/rewards.json`).
- S4: old saves without progression start every character at level one.

## Narrative sources (who gives each one)
- Maxi: the unnamed pact.
- Negro: training.
- Papafrita: the rage (Boca).
- Jhony: the ki.
- Papasito: the music.
- Solago: the oath.
- Warrior: the Circle of Spores.
Tomy announces the XP and the source line announces each unlock on the result screen.

## Tasks
- T1 [S2,S3] complete: `src/progression/progression.ts` (thresholds, learning table, award-once, cap, multi-level, content projection) and `data/progression/{progression,rewards}.json`; focus tests below.
- T2 [S3,S4] complete: optional `progression` in the campaign snapshot with structural validation; legacy saves decode unchanged; malformed progress is rejected.
- T3 [S1,S3] complete: `app.ts` applies one reward per resolved step, refreshes the learned roster used by the next battle, persists through autosave and shows a Tomy/source summary on the result screen. Dev fixtures without authored heroes skip progression.
- T4 [S1–S4] complete: `tests/progression.test.ts`, `tests/progressionSnapshot.test.ts` and `tests/browser/progression.e2e.ts` (two fights: 150 XP persisted, level 2 unlocked with "La furia" line and awarded steps). Full unit 108 files/900 tests, both typechecks, core/web builds and `git diff --check` pass. Independent verifier PASS (12 focused tests, both typechecks, 10 probes; no blockers); its advisory that dev saves gained an empty `progression` object was fixed by omitting the field when no character has progress.

## Log
- L1 (2026-12-05): User: "dale" to starting T11, then "ok pero pensa eso a nivel sde la historia y quien da cada uno".
- L2: The policy above was proposed to the user and accepted with "ok". Narrative givers come from `context/discord_survivors_2_habilidades.md` (class/patron/oath/circle/training/rage/music).
- L3: Learning levels are already authored in `data/combat/heroes.json`; thresholds and source lines live in `data/progression/progression.json` so no value is duplicated by hand in code.
- L4: Ledger fix: the combat preflight now ignores authored charges for abilities the character has not learned, and `carryTacticalResources` preserves those charges instead of dropping them. This keeps the persisted sheet aligned with the full authored table.
- L5: Dev fixtures (`test-ally`) have no hero progression and skip the feature, so their saves and browser flows are unchanged.
- L6: Known pre-existing red: the full Stage 1 battle-circuit browser test still loses the reinforcements fight with the current naive harness (documented in `odd/tasks/story-campaign-loader.md`); it is not caused by progression.
- Risk: items 1 and 3 (persisted snapshot format and shared combat ledger/preflight semantics).
- L7: Independent verifier PASS, no blockers. Advisory fixed: `progression` is omitted from the snapshot when the state has no characters, so dev-fixture save bytes stay identical to baseline.
