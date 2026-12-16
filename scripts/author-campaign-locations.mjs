/** Offline campaign authoring from the numbered briefs. No tests or build are invoked. */
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AuthoredBoard } from './author-story-maps.mjs';
import { chapter1, paintChapter1 } from './story-map-chapter1.mjs';
import { caveLocations } from './story-map-cave-locations.mjs';
import { chapter2Locations } from './story-map-chapter2.mjs';
import { chapter3Locations } from './story-map-chapter3.mjs';
import { chapter4Locations } from './story-map-chapter4.mjs';
import { paintLocation } from './story-map-location-tools.mjs';
import { loadBattleMap } from '../src/content/battleMap.ts';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const read = path => JSON.parse(readFileSync(join(root, path), 'utf8'));
const write = (path, value) => { mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), JSON.stringify(value, null, 2) + '\n'); };
const configuration = { c1: [...chapter1.filter(recipe => !['c1.cave-mouth', ...caveLocations.map(r => r.id)].includes(recipe.id)), ...caveLocations],
  c2: chapter2Locations, c3: chapter3Locations, c4: chapter4Locations };
const argument = process.argv[2] ?? 'all';
if (argument === '--help') {
  console.log('Usage: node scripts/author-campaign-locations.mjs [all|c1|c2|c3|c4|--manifest]\nAuthors M02–M06 and M08–M50; preserves M01/M07. --manifest only documents current outputs. No tests or builds.');
} else if (argument === '--manifest') {
  const rows = [], placements = [];
  for (const [chapter, recipes] of Object.entries(configuration)) {
    const encounters = readdirSync(join(root, 'data/encounters')).filter(name => name.startsWith(`${chapter}-`) && name.endsWith('.json'))
      .flatMap(name => read(`data/encounters/${name}`));
    for (const recipe of recipes) {
      const number = recipe.number ?? chapter1.findIndex(entry => entry.encounter === recipe.encounter) + 2;
      const path = `data/maps/${chapter}/${recipe.id.split('.').slice(1).join('.')}.json`;
      const map = read(path), cells = map.rows.flatMap(row => [...row].map(symbol => map.legend[symbol]));
      const walkable = cells.filter(tile => !tile.blocked);
      rows.push(`| M${String(number).padStart(2, '0')} | \`${recipe.encounter}\` | \`${recipe.id}\` | ${map.rows[0].length}×${map.rows.length} | ${walkable.length} | ${Math.min(...walkable.map(tile => tile.elevation))}–${Math.max(...walkable.map(tile => tile.elevation))} |`);
      const encounter = encounters.find(entry => entry.id === recipe.encounter);
      placements.push(`### M${String(number).padStart(2, '0')} — ${recipe.encounter}\nMap: \`${path}\`. Initial cells: ` +
        encounter.combatants.map(unit => `\`${unit.id}: (${unit.cell.x},${unit.cell.y}) h${unit.elevation}\``).join('; ') + '.');
    }
  }
  const text = '# Campaign map generation — local preview\n\n' +
    'Status: generated, not functionally verified or visually approved. Tests, builds and typechecks were explicitly omitted under S22. M01 and the approved M07 geometry/art/deployments are preserved.\n\n' +
    'Source: the numbered briefs in `story-map-layouts.md` and the project map skill. Bare supported ground is normally walkable; only real obstacles, walls, water and absent terrain block movement. Character movement stats and combat rules are unchanged.\n\n' +
    '## Outputs\n\n| Fight | Encounter | Map | Container | Walkable cells | Walkable heights |\n| --- | --- | --- | --- | --- | --- |\n' + rows.join('\n') +
    '\n\n## Authoring and existing assets\n\n' +
    '- Generate existing-asset architecture with `node scripts/assemble-campaign-architecture.mjs`; no source atlas is modified.\n' +
    '- Generate a chapter with `node --experimental-strip-types scripts/author-campaign-locations.mjs c1` (or c2/c3/c4/all).\n' +
    '- Refresh this data-derived manifest with `node --experimental-strip-types scripts/author-campaign-locations.mjs --manifest`.\n' +
    '- Natural environments reuse forest/cave/mine packs; constructed locations reuse dungeon/village/ruins, global architecture and V4 roof/wall modules.\n' +
    '- M26 uses existing stone bridge expansion art; M45/M46 reuse the existing bunks; M47 reuses the existing waterwheel plus mine furnaces. These are not new hand-painted assets.\n' +
    '- M11/M12 use the original Phandalin placements/crops/scales/offsets and walkable cells, not a flattened replacement. M31/M32 share Grol\'s exact room, and M28/M33 share entry/exit geometry without reflection. Encounter effects remain separate.\n\n' +
    '## Narrative precedence\n\n' +
    '- M21 includes the office beyond its antechamber because its bound script places the armed opponent inside.\n' +
    '- M40 is the broad firelit chamber after entering the cave, following its actual script rather than moving the fight outside for a decorative mouth.\n' +
    '- M41 is a road encounter with three mercenaries; the bound script does not establish a fortified gate, so no mandatory fortification is invented.\n' +
    '- M48 places the encounter in the western ruined quarters, while retaining both buildings inside the cavern.\n\n' +
    '## Preview and limitations\n\n' +
    'Open `/dev/maps.html` for the numbered selector, or `/dev/story-battle.html?encounter=<encounter>` using an ID above. Map hides the HUD; existing camera controls pan large scenes. Characters and global zoom are not rescaled to fit screenshots.\n\n' +
    'Eight representative overviews were captured during authoring (M03/M08/M11/M13/M26/M45/M47/M50); this is not a playthrough or proof of every route, alarm, spawn visibility or resolution. Full visual acceptance, real traversal and automated regressions remain pending. Existing enemy-art limitations remain unchanged.\n\n' +
    '## Initial deployments\n\n' + placements.join('\n\n') + '\n';
  writeFileSync(join(root, 'odd/design/story-map-rollout.md'), text);
  console.log('Generated current-output manifest for 48 encounter layouts; no tests run.');
} else {
  if (!(argument === 'all' || Object.hasOwn(configuration, argument))) throw new Error('Unknown chapter; use --help');
  const architectureFrames = read('web/assets/tilesets/campaign-architecture/campaign_architecture.json').frames;
  for (const chapter of argument === 'all' ? Object.keys(configuration) : [argument]) {
    const files = readdirSync(join(root, 'data/encounters')).filter(name => name.startsWith(`${chapter}-`) && name.endsWith('.json'));
    const encounters = new Map(files.map(name => [name, read(`data/encounters/${name}`)]));
    const maps = new Map();
    for (const recipe of configuration[chapter]) {
      const file = files.find(name => encounters.get(name).some(entry => entry.id === recipe.encounter));
      if (!file) throw new Error(`Unknown encounter ${recipe.encounter}`);
      const entries = encounters.get(file), index = entries.findIndex(entry => entry.id === recipe.encounter), old = entries[index];
      const board = new AuthoredBoard({ ...recipe, architectureFrames });
      if (recipe.source === 'phandalin') {
        const source = read('web/dev/phandalin/map.json');
        for (const cell of source.cells) Object.assign(board.at(cell.x, cell.y), {
          material: 'road', elevation: cell.walkable ? cell.z : cell.ground, blocked: !cell.walkable, blocksSight: false });
        board.props = source.placements.map((placement, i) => ({ cell: { x: placement.x, y: placement.y },
          sprite: `phandalin_${i}`, layer: placement.layer < 4.5 ? 'ground' : 'standing' }));
      } else if (chapter === 'c1' && !recipe.number) {
        paintChapter1(board, recipe);
        if (recipe.chest) board.prop('crate_stack_01', ...recipe.chest, true);
      } else paintLocation(board, recipe);
      const terrainDirectory = join(root, 'web/assets/tilesets', recipe.biome);
      const terrainFile = readdirSync(terrainDirectory).find(name => name.includes('terrain') && name.endsWith('.json'));
      const terrainFrames = JSON.parse(readFileSync(join(terrainDirectory, terrainFile), 'utf8')).frames;
      const materials = new Set(Object.values(terrainFrames).filter(frame => frame.type === 'ground').map(frame => frame.terrain));
      for (const tile of board.tiles) if (tile.material !== 'void' && !materials.has(tile.material)) {
        throw new Error(`Unsupported ${recipe.biome} material ${tile.material} in ${recipe.id}`);
      }
      let ambience;
      try { ambience = read(`data/maps/${chapter}/${old.mapId.split('.').slice(1).join('.')}.json`).ambience; } catch { /* New location. */ }
      const map = board.serialize(ambience);
      try { loadBattleMap(map); } catch (error) { throw new Error(`${recipe.id}: ${error.message}`); }
      // Keep the already-correct chapter-one alarm opening and all existing spawns.
      entries[index] = chapter === 'c1' && !recipe.number ? old : board.deploy(old);
      maps.set(`data/maps/${chapter}/${recipe.id.split('.').slice(1).join('.')}.json`, map);
    }
    // Paint/deployment/schema rejection aborts before any file in this chapter is written.
    for (const [path, map] of maps) write(path, map);
    for (const [file, value] of encounters) write(`data/encounters/${file}`, value);
    console.log(`${chapter}: ${configuration[chapter].length} encounter layouts authored (${maps.size} distinct maps); no tests run`);
  }
}
