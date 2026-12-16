/** Deterministic, offline authoring. Runtime only consumes committed schema-1 JSON. */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadBattleMap } from '../src/content/battleMap.ts';
import { canTraverseStep } from '../src/combat/board.ts';
import { chapter1, paintChapter1 } from './story-map-chapter1.mjs';
import { deployCragmawGuards } from './story-map-cragmaw-approach.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
const architecture = read('web/assets/tilesets/architecture/ds2_architecture.json');
const alphabets = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+,-/:;<=>?@[]^_{|}~';
const key = (cell) => `${cell.x},${cell.y}`;

export class AuthoredBoard {
  constructor(recipe) {
    this.recipe = recipe;
    this.architectureFrames = recipe.architectureFrames ?? architecture.frames;
    this.groundMaterial = { forest: 'grass', village: 'road', ruins: 'road', dungeon: 'flagstone' }[recipe.biome] ?? 'stone';
    [this.width, this.height] = recipe.size;
    const dir = join(root, 'web/assets/tilesets', recipe.biome);
    const props = readdirSync(dir).find((name) => name.includes('props') && name.endsWith('.json'));
    this.propFrames = JSON.parse(readFileSync(join(dir, props), 'utf8')).frames;
    this.props = [];
    this.tiles = Array.from({ length: this.width * this.height }, (_, index) => ({
      cell: { x: index % this.width, y: Math.floor(index / this.width) },
      material: 'void', elevation: 0, blocked: true, blocksSight: false,
    }));
  }

  at(x, y) { return this.tiles[y * this.width + x]; }

  rect(x0, y0, x1, y1, values) {
    for (let y = Math.max(0, y0); y <= Math.min(this.height - 1, y1); y++) {
      for (let x = Math.max(0, x0); x <= Math.min(this.width - 1, x1); x++) Object.assign(this.at(x, y), values);
    }
  }

  rim(material) {
    this.rect(0, 0, this.width - 1, 1, { material, elevation: 1 });
    this.rect(0, this.height - 2, this.width - 1, this.height - 1, { material, elevation: 1 });
    this.rect(0, 0, 1, this.height - 1, { material, elevation: 1 });
    this.rect(this.width - 2, 0, this.width - 1, this.height - 1, { material, elevation: 1 });
  }

  prop(sprite, x, y, solid = false) {
    const frame = this.propFrames[sprite];
    if (!frame) throw new Error(`Unknown ${this.recipe.biome} prop ${sprite}`);
    const tile = this.at(x, y);
    if (!tile) throw new Error(`Prop outside ${this.recipe.id}: ${sprite}`);
    if (tile.material === 'void') Object.assign(tile, { material: this.groundMaterial,
      elevation: 0, blocked: solid, blocksSight: solid && (frame.blocksSight ?? true) });
    this.props.push({ cell: { x, y }, sprite,
      ...(frame.contentBounds?.h <= 96 ? { layer: 'ground' } : {}) });
    if (solid) for (const [dx, dy] of frame.footprint ?? [[0, 0]]) {
      this.rect(x + dx, y + dy, x + dx, y + dy, { blocked: true, blocksSight: frame.blocksSight ?? true });
    }
  }

  architecture(sprite, x, y, solid = true) {
    const frame = this.architectureFrames[sprite];
    if (!frame) throw new Error(`Unknown architecture ${sprite}`);
    const { w, h } = frame.footprintSize;
    const footprint = [];
    // The art anchor is its frontmost contact; suggested atlas offsets require author alignment.
    for (let dy = 1 - h; dy <= 0; dy++) for (let dx = 1 - w; dx <= 0; dx++) {
      if (x + dx < 0 || y + dy < 0 || x + dx >= this.width || y + dy >= this.height) {
        throw new Error(`Architecture footprint outside ${this.recipe.id}: ${sprite}`);
      }
      footprint.push({ x: dx, y: dy });
      const tile = this.at(x + dx, y + dy);
      if (tile.material === 'void') Object.assign(tile, { material: this.groundMaterial });
      if (solid) Object.assign(tile, { blocked: true, blocksSight: frame.blocksSight ?? true });
    }
    this.props.push({ cell: { x, y }, sprite, atlas: 'architecture', footprint });
  }

  serialize(ambience) {
    const legend = {}, symbols = new Map();
    const rows = Array.from({ length: this.height }, () => '');
    for (const tile of this.tiles) {
      const value = { material: tile.material, elevation: tile.elevation,
        blocked: tile.blocked, blocksSight: tile.blocksSight };
      const identity = JSON.stringify(value);
      if (!symbols.has(identity)) {
        const symbol = alphabets[symbols.size];
        if (!symbol) throw new Error(`Too many legend entries in ${this.recipe.id}`);
        symbols.set(identity, symbol); legend[symbol] = value;
      }
      rows[tile.cell.y] += symbols.get(identity);
    }
    return { schemaVersion: 1, id: this.recipe.id, tileset: this.recipe.biome,
      ...(ambience ? { ambience } : {}), rows, legend, props: this.props };
  }

  connectScenery(maxStep = 1) {
    const open = this.tiles.filter((tile) => !tile.blocked);
    const centre = { x: Math.floor(this.width / 2), y: Math.floor(this.height / 2) };
    const distance = (cell) => Math.abs(cell.x - centre.x) + Math.abs(cell.y - centre.y);
    const first = [...open].sort((a, b) => distance(a.cell) - distance(b.cell))[0]?.cell;
    if (!first) throw new Error(`No walkable terrain in ${this.recipe.id}`);
    const board = { width: this.width, height: this.height, tiles: this.tiles,
      units: [{ id: 'author-probe', cell: first, maxStep }] };
    const visited = new Set([key(first)]), queue = [first];
    for (let index = 0; index < queue.length; index++) {
      const cell = queue[index];
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        const next = { x: cell.x + dx, y: cell.y + dy };
        if (!visited.has(key(next)) && canTraverseStep(board, 'author-probe', cell, next)) {
          visited.add(key(next)); queue.push(next);
        }
      }
    }
    // Seal inaccessible scenery pockets before placing actors, rather than leave unreachable cells.
    for (const tile of open) if (!visited.has(key(tile.cell))) tile.blocked = true;
  }

  deploy(encounter) {
    const w = this.width, h = this.height;
    const directions = {
      up: [[w - 4, h - 4], [3, 3]], down: [[3, 3], [w - 4, h - 4]],
      right: [[3, h - 4], [w - 4, 3]], left: [[w - 4, 3], [3, h - 4]],
    };
    const anchors = this.recipe.deploy ?? directions[this.recipe.approach];
    if (!anchors) throw new Error(`Unknown approach ${this.recipe.approach}`);
    const reserved = new Set((this.recipe.deploymentIgnoresProps ? [] : this.props).flatMap((prop) => (prop.footprint ?? [{ x: 0, y: 0 }])
      .map((offset) => key({ x: prop.cell.x + offset.x, y: prop.cell.y + offset.y }))));
    const occupied = new Set(), allies = [];
    const combatants = encounter.combatants.map((unit) => {
      const [x, y] = anchors[unit.side === 'ally' ? 0 : 1];
      const candidates = this.tiles.filter((tile) => !tile.blocked && !occupied.has(key(tile.cell)) &&
        !reserved.has(key(tile.cell)) && (unit.side === 'ally' || allies.every((cell) =>
          Math.abs(cell.x - tile.cell.x) + Math.abs(cell.y - tile.cell.y) > 5)));
      candidates.sort((a, b) => (Math.abs(a.cell.x - x) + Math.abs(a.cell.y - y)) -
        (Math.abs(b.cell.x - x) + Math.abs(b.cell.y - y)) || a.cell.y - b.cell.y || a.cell.x - b.cell.x);
      const tile = candidates[0];
      if (!tile) throw new Error(`No legal deployment for ${encounter.id}:${unit.id}`);
      occupied.add(key(tile.cell));
      if (unit.side === 'ally') allies.push(tile.cell);
      return { ...unit, cell: { ...tile.cell }, elevation: tile.elevation };
    });
    return { ...encounter, mapId: this.recipe.id, combatants };
  }
}

const chapters = { c1: { recipes: chapter1, paint: paintChapter1 } };

export function authorChapter(chapter, check = false) {
  const configuration = chapters[chapter];
  if (!configuration) throw new Error(`Unknown chapter ${chapter}; expected ${Object.keys(chapters).join(', ')}`);
  const encounterFiles = readdirSync(join(root, 'data/encounters'))
    .filter((name) => name.startsWith(`${chapter}-`) && name.endsWith('.json')).sort();
  const encounters = new Map(encounterFiles.map((name) => [name, read(`data/encounters/${name}`)]));
  const outputs = new Map();
  for (const recipe of configuration.recipes) {
    if (recipe.encounter === 'c1-s1-ambush' || recipe.id === 'c1.road-ambush') throw new Error('First fight is protected');
    const file = encounterFiles.find((name) => encounters.get(name).some((encounter) => encounter.id === recipe.encounter));
    if (!file) throw new Error(`Unknown encounter ${recipe.encounter}`);
    const entries = encounters.get(file), index = entries.findIndex((encounter) => encounter.id === recipe.encounter);
    const old = entries[index];
    const ambiencePath = `data/maps/${chapter}/${(recipe.ambienceFrom ?? recipe.id).split('.').slice(1).join('.')}.json`;
    const ambience = existsSync(join(root, ambiencePath)) ? read(ambiencePath).ambience : undefined;
    const board = new AuthoredBoard(recipe);
    configuration.paint(board, recipe);
    if (recipe.chest) board.prop('crate_stack_01', ...recipe.chest, true);
    const openForest = recipe.biome === 'forest' && recipe.id !== 'c1.cave-mouth';
    if (!openForest) board.connectScenery();
    const map = board.serialize(ambience);
    loadBattleMap(map);
    entries[index] = recipe.id === 'c1.cave-mouth' ? deployCragmawGuards(board, old)
      : openForest ? { ...old, mapId: recipe.id } : board.deploy(old);
    const path = `data/maps/${chapter}/${recipe.id.split('.').slice(1).join('.')}.json`;
    outputs.set(path, `${JSON.stringify(map, null, 2)}\n`);
  }
  for (const [name, entries] of encounters) outputs.set(`data/encounters/${name}`, `${JSON.stringify(entries, null, 2)}\n`);
  for (const [path, bytes] of outputs) {
    if (check) {
      if (!existsSync(join(root, path)) || readFileSync(join(root, path), 'utf8') !== bytes) {
        throw new Error(`Authored map data is out of date: ${path}`);
      }
    } else writeFileSync(join(root, path), bytes);
  }
  return `${chapter}: ${configuration.recipes.length} encounters ${check ? 'checked' : 'authored'}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    console.log('Usage: node --experimental-strip-types scripts/author-story-maps.mjs <c1> [--check]');
  } else {
    try {
      if (args.length < 1 || args.some((arg, index) => index > 0 && arg !== '--check')) throw new Error('Use --help for authoring usage');
      console.log(authorChapter(args[0], args.includes('--check')));
    } catch (error) { console.error(error.message); process.exitCode = 1; }
  }
}
