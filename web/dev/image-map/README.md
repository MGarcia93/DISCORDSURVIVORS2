# M03 image-backed board prototype

Open `/dev/image-map.html` on the existing local preview server.

- Isolated development page: no campaign map, roster, kit, progress or saved data is replaced.
- Original M03 illustration and its source panels come from the supplied `DS2_Negro_Warrior.html`.
- Four source panels on the visible boulder pile beside the path were removed: `(108,92)`, `(116,96)`, `(108,100)` and `(124,100)`. They covered rock, not ground. The remaining 104 source panels stay.
- One panel at source `(148,40,H0)` fills the existing stair gap between the lower region and upper platform. No background pixels are changed.
- Ten H1 panels make low rock tops climbable from the surrounding path: nine across the central rock plateau (`164,48` through `164,64`) and one on the middle outcrop beside the descending path (`220,52`). No background pixels are changed; this is a prototype board overlay, not a claim that the source HTML already marked the rocks as walkable.
- 44 H0 ground panels complete the visible lower clearing and the four user-marked gaps: 33 lower-clearing cells (including five right-edge meadow panels at `(204,100)`, `(204,108)`, `(196,112)`, `(204,116)` and `(212,120)`) plus 11 marked-gap cells — left-of-stairs `(124,44)`, `(132,40)`; diagonal strip below-left of the central rock `(116,80)`, `(124,84)`, `(132,88)`, `(140,92)`, `(148,96)` (the existing panel `(108,76)` completes that row); lower-left notch `(76,108)`; lower-right hole `(180,104)`, `(196,104)`, `(188,108)`. Also 18 H1 panels complete the top plateau. Added panels avoid depicted cliff faces, stone staircase edges and backdrop; the lower-left meadow panel `(44,124)` is walkable ground, while `(140,28)` and `(148,24)` on the upper stone/stair edge remain unpanelled. Elevated rock-shelf terraces at the far sides remain unpanelled. Total board panels: 177 (104 retained source + 73 added).
- Source screen coordinates are inverted onto the editor's regular isometric lattice. Rendering uses the original panel centers; it does not apply elevation a second time.
- Movement, allowances, occupied destinations, climbs, turns, abilities and enemy actions use the existing combat engine. The new canvas is presentation and hit testing only. There is no prototype-specific climb cap or stair gate: the campaign actor definitions' own `maxStep` and the board terrain decide movement. Negro retains `maxStep: 2`; surrounding actors use their existing stats.
- Every mapped panel remains a real board tile even when an actor's `maxStep` prevents standing there. Inaccessible height does not remove targeting, area, range or line-of-sight information. Only absent terrain, void or real obstacles are blocked.
- The illustration is one opaque background. There are no scenery transparency masks, foreground layers or attempts to rebuild it from tiles.
- Four existing campaign heroes and the original M03 enemies retain their kits and definitions. The reference's Warrior was a visual marker, not a new roster requirement.

Choose **Move** and click a cyan panel. **End turn** advances the existing turn engine; the action selector also submits existing abilities. **Reset prototype** creates fresh in-memory resources.

## Source extraction

```sh
python3 scripts/import-image-map-reference.py /path/to/DS2_Negro_Warrior.html
```

This extracts only M03 to `web/assets/image-maps/m03-reference.png` and `web/dev/image-map/m03.json`, without executing or modifying the HTML. It does not import any embedded character sprite or register a new campaign map.

Status: isolated visual prototype, not accepted production art or a verified full encounter. Tests, suites, builds and typechecks remain deferred during the current visual-first iteration. Panel placement, occlusion from the flattened artwork and character-relative scale still need user feedback.
