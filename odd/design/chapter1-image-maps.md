# Chapter 1 painted image maps

Status: integrated into the real chapter-one battles in the isolated `feat/chapter1-image-maps` worktree.

- Source: `DS2_Negro_Warrior.html` from the usual supplied-reference folder. `scripts/import-chapter1-image-maps.py` extracts its ten embedded PNGs to `web/assets/image-maps/` and authors `data/maps/c1/*.json` plus the c1 encounter placements. The source HTML is not modified.
- The map JSON uses the existing schema-1 terrain rows/legend for legal engine cells and an optional `imageMap` projection: `{ image, reference: 280x140, diamond, origin }`. M07 uses its supplied 12x6 diamond/6x3 lattice; the other nine use 16x8/8x4.
- The ten encounters keep their existing IDs, roster, kits, story bindings, ambience and progression. Their starting cells are the nearest unique panels to the source party/enemy markers. Existing map IDs are unchanged, including M01 `c1.road-ambush`.
- M03 carries the visual corrections confirmed during the isolated prototype (removed boulder-pile panels, stair/ground/plateau/rock-top panels, red-marked ground gaps). M04 and M10 receive the missing slope/stair panels needed to connect their previously disconnected areas.
- `web/tactical/screen.ts` handles image-backed maps as real tactical screens: the existing HUD, turns, abilities, targeting, movement, HP bars and campaign flow use the engine; only background/projection and image-space diamond drawing are custom. `web/tactical/chapter1ImageMaps.ts` resolves the ten bundled image URLs.
- `web/app/storyLoot.ts` keeps the three existing chests on valid panels and the map JSON keeps matching prop anchors for compatibility.
- Verification: all ten real story battles load without browser errors; first campaign fight reached from `/shell.html?fixtures=dev`; real move click on M01 changed cell and spent movement; full unit suite 973 passed; web typecheck and Vite production build passed.

Preview in this worktree: run the local Vite server and open `/dev/story-battle.html?encounter=c1-s1-ambush` (or any c1 encounter ID).
