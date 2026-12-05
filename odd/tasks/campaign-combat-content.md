# Campaign combat content
Objective: give every authored combat and boss node in the campaign a map and an encounter, so no fight is blocked for missing content. Balance remains provisional (T16/T11).

## Specs
- S1: "hace de todo el juego". Author the content for every remaining combat node, not only Stage 2.
- S2: reuse the existing enemy roster (`data/combat/enemies.json`) and the existing tilesets; no invented stat blocks or new art.
- S3: balance is out of scope here. The campaign has no XP/level progression yet (T11), so later bosses are content-complete but not balance-complete.

## Tasks
- T1 [S1,S2] complete: 15 new maps under `data/maps/{c1,c2,c3,c4}` for cave interior, Klarg chamber, village street, Tresendar hall/vault/study, forest camp, castle yard/hall/boss, Thundertree, dragon tower, mine gallery, mine forge and spider lair; 22 maps total with the seven existing ones.
- T2 [S1,S2] complete: 43 new encounters in `data/encounters/{c1-stage3,c2-campaign,c3-campaign,c4-campaign}.json`; 50 encounters total with the 7 existing ones. Captains: Klarg, Glasstaff, Grol, Venomfang, Brughor+Gog, Mormesk, Spectator, Nezznar.
- T3 [S1] complete: all 43 remaining combat/boss activity bindings moved from `pending` to `specified`; story index regenerated to revision `27648f5a6317abbb`.
- T4 [S1–S3] complete: `tests/campaignContent.test.ts` proves all 50 fights have an encounter and a map, and composes every encounter with the default party and authored cells; unit 106 files/892 tests, both typechecks, core/web builds and `git diff --check` pass.

## Log
- L1 (2026-12-05): User: "hace de todo el juego", after Stage 2 was authored as the first slice.
- L2: Four chapter files keep the encounter data grouped; 15 new maps cover the distinct locations without duplicating terrain per fight.
- L3: Boss compositions: Klarg + goblin + wolf; Glasstaff + 2 redbrands; Grol + goblin + archer; Venomfang + cultist; Brughor + Gog; Mormesk + skeleton archer + skeleton; Spectator alone; Nezznar + 2 giant spiders.
- L4: Balance is explicitly not claimed. Without T11 (XP/levels) the party stays at the starting power, so late bosses are expected to be unwinnable until progression and T16 tuning exist.
- L5: The full-circuit browser test remains stale at the Stage 1 reinforcements fight (documented in `odd/tasks/story-campaign-loader.md`); the content test is the structural gate.
