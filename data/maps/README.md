# Author story maps without changing the combat engine

Each scenario has its own JSON file. The playable C1/S1 fights use `c1/road-ambush.json` (12×10), `c1/goblin-patrol.json` (18×12) and `c1/cragmaw-reinforcements.json` (20×14). Development boards remain in `web/app/tacticalContent.ts` and are not story maps.

## Edit a scenario

1. Edit its `rows`: each character is one cell; every row must have the same width. Coordinates start at `(0, 0)` in the first row. Width and height are derived, not repeated.
2. Define each character in `legend` with `material`, non-negative integer `elevation`, `blocked` (movement) and `blocksSight`. An optional `prop` names an exact sprite in the selected atlas. Decoration alone never creates collision.
3. Keep spawns on free cells in `data/encounters/c1-stage1.json`. The encounter references `mapId`; maps contain no actors or spawn positions.
4. Register new map files in `web/app/storyBattles.ts`. It validates map symbols and atlas materials/props before composition. The campaign references encounter IDs in `src/integration/firstStage.ts`.
5. Run `npm test -- tests/storyBattleMaps.test.ts tests/firstStage.test.ts` and `npm run typecheck:web`.

## Ownership

| Data | Location |
| --- | --- |
| Terrain, height, collision, sight, tileset and decoration | One JSON per map under `data/maps/` |
| Combatants, initial cells and map reference | `data/encounters/c1-stage1.json` |
| Abilities, hero kits and enemy kits | `data/combat/abilities.json`, `heroes.json`, `enemies.json` |
| Story progression and dialogue bindings | Authored story documents + `web/app/storyStageFixture.ts` (derived) |
| Data-to-engine adapter | `src/content/combatFiles.ts` + `web/app/storyBattles.ts` |

The three maps have connected side routes and separated spawns, not a requirement to wait through a fixed number of empty turns. Trees block movement and sight; rocks block movement; the ambush wagon blocks both. The patrol has no wagon or dead horses, which belong to the earlier scene. Heights are supported by the format but these road encounters remain flat.

## Limits

Enemy kits, counts and character identities remain explicitly prototype combat, not final narrative balance. Dead-horse art is missing from the forest atlas and is not substituted with invented artwork. Later story stages remain unintegrated. Large-map presentation must be checked on desktop and narrow screens; functional tests are not visual approval.

The story content revision changes to `story-stage1-maps-1`; previous prototype story saves are incompatible and are rejected by the existing decoder, not overwritten or migrated. Other fixture revisions and save formats are unchanged. Start a new story in an empty slot to keep an old save.
