# M05 — Root clearing

Status: implemented and functionally checked; desktop captures inspected; user visual feedback pending.

## Identity and composition

- T26; S1–S5/S20/S21. `c1.root-clearing`, `c1-s2-wolves`, `c1.s2.step3`.
- Binding inspected in `src/story/storyIndex.ts`; actual source: `context/histories/chapter-01-goblin-arrows/stage-02/03_step_3_goblins_y_lobos.md`. Goblins and wolves intercept the party among roots. Preserve the existing two goblins/two wolves and four allies, IDs/order/kits and subsequent story flag. No search, loot or root/height mechanic is added.
- M11 establishes supported surfaces, coherent masses and readable actors, not village art. M05 is a forest clearing, not M04's road or M07's cave.
- A: broad arrival at world (11,7), screen lower-right. B: low open bowl around (7,6). C: enemies around (5,5), screen upper-left; an offset woodland exit continues through (7,3).
- Keep the 16×14 container but author lobed grass/dirt ground. A dead trunk, rock and fallen log form the central rooted island (8–9,6–7); upper and lower passages reconnect at B. Another rooted timber projection from the rear woodland separates the bank from the open bowl. Neither route is a second highway or a one-cell labyrinth.
- Only five bank cells are walkable h1: (4–6,3) and (4–5,4). Enter from (7,3), cross (6,3), descend to (6,4); the bowl and arrival stay h0. No raised perimeter or layered traversal.
- Canonical `AuthoredBoard.rect/prop/connectScenery/serialize/deploy` own terrain, prop footprints, connectivity, serialization and placement. Only this encounter is merged into stage2; no whole-chapter write.

## Asset audit before authoring

Inspected both forest PNGs and relevant JSON frames, plus the approved Phandalin reference.

| Component | Existing source | Decision and contact/collision intent |
| --- | --- | --- |
| Clearing and bank | `forest_terrain_v3.png/json`, grass/dirt and existing cliff faces | Reuse at native 128×64 ground scale; h1 belongs only to the lateral bank, with existing support faces. |
| Woodland boundary and rooted trunk | `forest_props_v3.png/json`, `tree_big_01/02`, `dead_tree_01`, `stump_01` | Compose on blocked grass cells; 256px frame, (128,224) contact anchor. Keep tall crowns away from starting figures. |
| Fallen timber | Same atlas, `log_01` | Reuse; 70×47 visible bounds, canonical two-cell movement footprint; not a sight wall. Do not enlarge a small log into a mountain. |
| Root detail | Same atlas, `root_patch_01` | Reuse; 46×30 visible bounds, ground layer, no blocking or status. On the rooted island, blocked terrain is authored separately. |
| Supporting stone | Same atlas, `rock_medium_01`, `rock_cluster_01` | Reuse as small integrated masses at the root island and bank end, not cave architecture. |

No required asset gap found; no source art, actor art, renderer or appearance override changes. Actor-relative fit and occlusion remain to be inspected in the real battle camera. Wolf art is whatever the existing preview supplies; no substitute or new ability is introduced.

## Evidence

- RED: focused file observed 3 failures before implementation: old deployment, elevated center, and invalid wolf target from the proposed bank descent.
- Initial implementation: `node node_modules/vitest/vitest.mjs run tests/storyMapRootClearing.test.ts` produced 2 passes / 1 failure. The occupied-enemy-aware connectivity case exposed a rear log cutting bank access when wolves occupied (4,5)/(6,5). One bounded correction moved the rear log to (8,4), opening (7,4).
- GREEN for that defect: `node node_modules/vitest/vitest.mjs run tests/storyMapRootClearing.test.ts -t 'M05 has an open low clearing, usable side bank and two passages around rooted timber'` passed 1, skipped the 2 already-passing cases. No whole-file rerun after the correction, per S21. Roster/deployment and actual climb/descent/wolf attack plus immutable blocked-entry rejection passed in the preceding run.
- Final map: 16×14 container; 42 walkable cells, five at h1, the rest h0. Allies: (11,7), (11,6), (10,7), (12,7). Goblins: (5,5) h0 and (5,4) h1; wolves: (4,5), (6,5) h0. No searches. Rooted island: blocked (8–9,6–7), with upper passage through (9,5) and lower passage through (9,8), both reaching the low bowl without stepping onto enemies.
- One desktop authoring visit at 1440×1000: `http://127.0.0.1:5173/dev/story-battle.html?encounter=c1-s2-wolves`. Opened `/tmp/opencode/m05-desktop-D4a80S/initial-battle.png` and `/tmp/opencode/m05-desktop-D4a80S/map-overview.png`; no page errors. No browser assertion runner or new browser test file.
- Inspection: broad arrival, low bowl, rooted timber island and lateral bank read as one woodland clearing. Existing trees frame the rear rather than covering initial actors; the party/log HUD does not hide their bodies. Bank support uses existing forest stone faces, not M07 art. No camera/actor-scale changes; no body-pixel measurements claimed. Only desktop inspected, as delegated; narrow view and browser traversal omitted.
- Existing visual limitation: both wolf actors still render as goblins in the battle. `data/combat/enemies.json` already assigns wolf sprite `enemies/goblin-guerrero`; that protected actor definition was not changed. Wolf IDs, HP, movement, bite/pounce kit and behavior remain intact. These captures cannot prove wolf-specific silhouettes; actual wolf artwork is outside this map-only unit.
- Shared contracts, M01 and completed map files were not edited. Full suites, builds, typechecks, historical differentials, extra verifiers and native review intentionally omitted under the parent contract. The generic regression change only recognizes M05's specified h1 bank instead of requiring h2.
- Visual approval: not requested or claimed. Parent owns the feature log and Git lifecycle.
