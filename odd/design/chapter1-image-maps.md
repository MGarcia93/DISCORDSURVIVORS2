# Chapter 1 painted image maps

Status: integrated into the real chapter-one battles in the isolated `feat/chapter1-image-maps` worktree.

- Source: `/home/max/ds2_50_mapas_v3/DS2_Bosque (1)` (`maps.json` plus `M01.png`–`M10.png`). `scripts/import-chapter1-image-maps.py` copies the ten PNGs to `web/assets/image-maps/` and authors `data/maps/c1/*.json` plus the c1 encounter placements. The supplied source folder is not modified.
- Every supplied PNG is 2240×1280 with a 280×160 reference frame, 16×8 diamond, 32px engine height step (4 in reference space). The map JSON uses the existing schema-1 terrain rows/legend for legal engine cells and an optional `imageMap` projection: `{ image, reference: 280x160, diamond: 16x8, origin, heightStep: 4 }`.
- The ten encounters keep their existing IDs, roster, kits, story bindings, ambience and progression. Their starting cells are the nearest unique panels to the supplied party/enemy markers, except `c1-s2-patrol`, whose two groups start one short step inward along the painted path so Negro retains the documented opening move-and-attack opportunity before the alarm. Existing map IDs are unchanged, including M01 `c1.road-ambush`. Supplied cells and elevations are taken as-is; the old HTML-derived panel patches are no longer applied.
- `web/tactical/screen.ts` handles image-backed maps as real tactical screens: the existing HUD, turns, abilities, targeting, movement, HP bars and campaign flow use the engine; only background/projection, elevation projection and image-space diamond drawing are custom. `web/tactical/chapter1ImageMaps.ts` resolves the ten bundled image URLs.
- `web/app/storyLoot.ts` keeps the three existing chests on valid panels and the map JSON keeps matching prop anchors for compatibility.
- Preview: run the local Vite server and open `/dev/story-battle.html?encounter=c1-s1-ambush` (or any c1 encounter ID).
