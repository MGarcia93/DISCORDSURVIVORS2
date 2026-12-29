# Author story maps without changing the combat engine

Each scenario has its own JSON file. The playable C1/S1 fights use `c1/road-ambush.json` (12×10), `c1/goblin-patrol.json` (18×12) and `c1/cragmaw-reinforcements.json` (20×14). Development boards remain in `web/app/tacticalContent.ts` and are not story maps.

## Edit a scenario

1. Edit its `rows`: each character is one cell; every row must have the same width. Coordinates start at `(0, 0)` in the first row. Width and height are derived, not repeated.
2. Define each character in `legend` with `material`, non-negative integer `elevation`, `blocked` (movement) and `blocksSight`. An optional `prop` names an exact sprite in the selected atlas. Decoration alone never creates collision.
3. Keep spawns on free cells in `data/encounters/c1-stage1.json`. The encounter references `mapId`; maps contain no actors or spawn positions.
4. Register new map files in `web/app/storyBattles.ts`. It validates map symbols and atlas materials/props before composition. The campaign references encounter IDs in `src/integration/firstStage.ts`.
5. Run `npm test -- tests/storyBattleMaps.test.ts tests/firstStage.test.ts` and `npm run typecheck:web`.

## Architecture and independently placed props

Schema version 1 also accepts an optional `props` array. Existing legend props keep
their original shape and are placed before explicit props. For example:

```json
{
  "cell": { "x": 5, "y": 4 },
  "sprite": "castle_gatehouse_open",
  "atlas": "architecture",
  "footprint": [{ "x": -1, "y": 0 }, { "x": 0, "y": 0 }]
}
```

`atlas` defaults to `props`; `architecture` selects the shared supplied architecture
image. `layer` can be `ground` or `standing` (default). Footprints are optional,
unique integer offsets relative to the anchor, within the board, for visual depth
ordering only. Author the offsets for the actual placement: the atlas's suggested
footprints are approximate, not automatic collision or alignment rules.

Every wall, house, ramp or bridge still needs explicit terrain heights, movement
blocking and sight blocking in `legend`. A staircase image alone does not permit
climbing. Use reachable step-by-step heights for the intended units. Multiple props
may share an anchor cell; maps still own no actors or deployment positions.

Check decoder, asset and legacy compatibility with
`npx vitest run tests/architectureProps.test.ts tests/storyBattleMaps.test.ts tests/tilesetDomainParity.test.ts`.

## Ownership

| Data | Location |
| --- | --- |
| Terrain, height, collision, sight, tileset and decoration | One JSON per map under `data/maps/` |
| Combatants, initial cells and map reference | `data/encounters/c1-stage1.json` |
| Abilities, hero kits and enemy kits | `data/combat/abilities.json`, `heroes.json`, `enemies.json` |
| Story progression and dialogue bindings | Authored story documents + `web/app/storyStageFixture.ts` (derived) |
| Data-to-engine adapter | `src/content/combatFiles.ts` + `web/app/storyBattles.ts` |

The first ambush remains unchanged. Later chapter-one maps use step-by-step heights,
distinct approaches and explicit cave/rock architecture. Trees block movement and
sight; rocks block movement; the ambush wagon blocks both. The patrol has no wagon
or dead horses, which belong to the earlier scene. Crate searches keep their original
cells. Sildar's side chamber has a separate map from the interior guard encounter.

## Reproduce authored chapter layouts

Run `node --experimental-strip-types scripts/author-story-maps.mjs c1` to regenerate
chapter-one terrain and deployments from curated recipes. Add `--check` to compare
without writing, or `--help` for usage. Runtime imports only the committed JSON;
the external V3 reference folder is not a runtime or generation dependency.

Recipes describe each place rather than rotating a generic arena. The authoring
tool uses the existing decoder and traversal rule, seals disconnected scenery
pockets before deployment, reserves visual footprints, and keeps combatants,
identities and kits intact. It refuses to author the first approved ambush.

## Limits

Enemy kits, counts and character identities remain explicitly prototype combat, not final narrative balance. Dead-horse art is missing from the forest atlas and is not substituted with invented artwork. Later story stages remain unintegrated. Large-map presentation must be checked on desktop and narrow screens; functional tests are not visual approval.

The story content revision changes to `story-stage1-maps-1`; previous prototype story saves are incompatible and are rejected by the existing decoder, not overwritten or migrated. Other fixture revisions and save formats are unchanged. Start a new story in an empty slot to keep an old save.
# Absent ground and clipped landscape outlines

The rectangular rows describe storage, not a requirement to fill the whole board with floor.
The reserved legend material `void` marks absent ground: it must have elevation 0,
`blocked: true`, `blocksSight: false`, and no inline prop. It is impassable but not
a sight wall. Do not place actors, searches or props on it. Use real blocked rock,
walls or water where the landscape needs visible mass instead of absence.

Both the battle and Dev painters omit its surface, cliff faces and blocked markers.
Real cells next to absent ground use normal outside-edge faces. Existing legend
materials retain their previous behavior. This does not add holes to combat storage,
underpasses, jumping, flying, or multiple walkable layers.

Chapter-one maps M02–M10 are generated by
`node --experimental-strip-types scripts/author-story-maps.mjs c1`;
append `--check` for a read-only consistency check. Recipes are in
`scripts/story-map-chapter1.mjs`, with explicit screen-space deployment anchors.
The generator refuses to replace M01. Chests keep their existing search cells.

Inspect deployment in `/dev/maps.html?world=c1.goblin-patrol&encounter=c1-s1-patrol&preview=1`.
For an isolated real fight, open `/dev/story-battle.html?encounter=c1-s1-patrol`;
the development-only page loads fresh healthy resources and never writes campaign
progress or saves. It also accepts other existing encounter IDs. It is not a new
production navigation route or a workaround for the known dead-party campaign bug.
Use the battle's Map control to hide its HUD when inspecting the scenery.
