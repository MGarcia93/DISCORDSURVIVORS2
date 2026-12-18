# Chapter three and four Canteros image maps

Objective: integrate the supplied Canteros C3 (M24–M41) and C4 (M42–M50) painted maps into every chapter-three and chapter-four story battle. Branch: `feat/chapter1-image-maps`; delivery strategy: `ask-on-risk`; runner: Vitest (`node node_modules/vitest/vitest.mjs run`) plus `tsc -p tsconfig.web.json --noEmit`.

## Specs

- S1: Import `DS2_Canteros_C3` M24–M41 into the 18 chapter-three encounters and `DS2_Canteros_C4` M42–M50 into the 9 chapter-four encounters, preserving every encounter ID, map ID, combatant, actor, story effect and save shape. Copy the PNGs into `web/assets/image-maps/`, author the c3/c4 map JSONs, and add every new image to the story image URL resolver.
- S2: Preserve source `cells`, `neighbors`, `jumps` and `maxJump: 1`; store compact board coordinates starting at `(1,1)`, each map's derived `imageMap` origin, and `maxStep: 1`. M31/M32 are identical and share `c3.grol-room`; M28/M33 are identical and share `c3.castle-entry`.
- S3: Every combatant starts on a unique open panel, all open cells remain connected under a one-level step cap, and every enemy is reachable from the party. All 27 encounters resolve through `storyBattleSetups` and prepare through `prepareTacticalCampaignBattle`.
- S4: Existing chapter-one and chapter-two data, combat rules, encounter IDs, story/saves and extra legacy map files stay unchanged.
- S5: Run the full Vitest suite, web typecheck, and Playwright loads for all 27 new battles with no page errors; keep the local server available at `http://127.0.0.1:5173/dev/story-battle.html?encounter=...`.

## Tasks

- T1 (S1, S2, S3) — Extend `scripts/import-chapter1-image-maps.py` with C3/C4 definitions and encounter files; run it and inspect generated maps, images and placements. Route: inline.
- T2 (S1, S3, S4) — Add C3/C4 image imports/URLs and regression tests covering image maps, shared maps, legal unique spawns, connectivity and enemy reachability. Route: inline.
- T3 (S5) — Update design notes; run focused/full tests, web typecheck, Playwright all-27 smoke and representative captures; verify server. Route: inline.

## Log

- L1: User supplied `\\wsl.localhost\Ubuntu-24.04\home\max\ds2_50_mapas_v3\DS2_Canteros_C3` and `\\wsl.localhost\Ubuntu-24.04\home\max\ds2_50_mapas_v3\DS2_Canteros_C4` immediately after the C1/C2 Canteros integration and pathfinding fix, continuing the same authorized map-replacement work for chapters three and four.
- L2: Source audit: C3 has 18 maps M24–M41 (2240×1280 PNG, diamond 16×8, origin `[1120,-347]`, maxJump 1, neighbor graphs valid, each map one connected component); M31/M32 and M28/M33 are byte-identical with identical cells/jumps. C4 has 9 maps M42–M50 with the same projection contract and connected components. Existing c3/c4 unused legacy map JSONs (`c3.castle-boss`, `c3.castle-hall`, `c3.castle-yard`, `c3.dragon-tower`, `c3.forest-camp`, `c3.thundertree`, `c4.mine-forge`, `c4.mine-gallery`, `c4.spider-lair`) are referenced by `devHub.e2e.ts` (`c4.mine-forge`) and have no supplied replacement art, so they are left untouched.
- L3: T1–T3 complete. The importer now supports C3/C4 and emits fractional reference `origin.y` (`… .625`) for the source's `-347` pixel origin while leaving C1/C2 output byte-identical. 25 new PNgs and 25 used c3/c4 map JSONs plus their 27 encounter settlements are generated; extra legacy maps remain. Added `tests/chapter34ImageMaps.test.ts`; full suite 133 files / 977 tests passed, `tsc -p tsconfig.web.json --noEmit` passed, and Playwright loaded all 50 story battles with zero page errors or failed requests (including all 27 new C3/C4 encounters). Representative captures reviewed for c3-s1-road, c3-s2-gate, c4-s2-mormesk and c4-s3-nezznar show painted backgrounds aligned with the tactical grid/HUD; server responds 200 on port 5173.
- L4: Follow-up "meté a todos y poneles el sprite y fijate si no queda ninguno volando": dev encounter preview now resolves and draws declared sprite sheets for every combatant (including borrowed prototype enemy sheets) instead of placeholder markers, with a unit regression across all 50 encounters; painted story battles reserve a right rail for the fixed Party/Log panel while HUD is visible (desktop >=1024px) so all initial combatants are uncovered, and the Map overview reclaims full width. Audit across all 50 story battles at 1440×1000 found no unit outside the canvas or covered by HUD; preview and story captures show every sprite grounded on its panel. Updated preview e2e; unit suite 133 files / 978 tests pass, web typecheck passes. Remaining pre-existing stale browser assertions in storyMapPatrol/storyMapReinforcements/cragmawApproach reference pre-Canteros cells/paths unrelated to this follow-up.
