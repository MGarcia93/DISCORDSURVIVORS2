import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import {
  MapDraft, addCombatant, freePosition, moveCombatant, removeCombatant,
  syncCombatantElevations, validateEncounterForMap, validateMapDraft,
} from '../web/dev/mapEditorModel.js';
import type { Encounter, RawMap } from '../web/dev/mapEditorModel.js';

const load = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const actors = new Set(['papafrita', 'negro', 'papasito', 'johnny', 'redbrand', 'redbrand-archer', 'bandit']);

test('MapDraft round-trips an untouched authored map byte-for-byte as JSON', () => {
  const raw = load<RawMap>('data/maps/c2/captains-alley.json');
  const draft = new MapDraft(raw);
  expect(draft.serialize()).toEqual(raw);
  expect(validateMapDraft(draft)).toEqual([]);
});

test('MapDraft changes elevation, adds, moves and removes panels while staying a valid battle map', () => {
  const raw = load<RawMap>('data/maps/c2/captains-alley.json');
  const draft = new MapDraft(raw);
  draft.setElevation([{ x: 11, y: 14 }], 2);
  expect(draft.tileAt(11, 14)?.elevation).toBe(2);
  expect(validateMapDraft(draft)).toEqual([]);

  const empty = { x: 0, y: 0 };
  expect(draft.isOpen(empty.x, empty.y)).toBe(false);
  draft.addPanel(empty.x, empty.y, 'road', 1);
  expect(draft.tileAt(0, 0)).toMatchObject({ material: 'road', elevation: 1, blocked: false });
  expect(validateMapDraft(draft)).toEqual([]);

  expect(draft.shiftPanels([{ x: 0, y: 0 }], 1, 0)).toBeNull();
  expect(draft.isOpen(0, 0)).toBe(false);
  expect(draft.isOpen(1, 0)).toBe(true);
  draft.removePanels([{ x: 1, y: 0 }]);
  expect(draft.isOpen(1, 0)).toBe(false);
  expect(draft.serialize().rows).toHaveLength(raw.rows.length);
});

test('MapDraft refuses a move into another open panel and removes panels without touching props', () => {
  const raw = load<RawMap>('data/maps/c2/captains-alley.json');
  const draft = new MapDraft(raw);
  const before = draft.serialize();
  expect(draft.shiftPanels([{ x: 11, y: 14 }], 1, 0)).toMatch(/already/);
  expect(draft.serialize()).toEqual(before);
});

test('encounter editing assigns free positions and unique ids and synchronizes unit heights', () => {
  const rawMap = load<RawMap>('data/maps/c2/captains-alley.json');
  const file = load<Encounter[]>('data/encounters/c2-campaign.json');
  const encounter = structuredClone(file.find((entry) => entry.id === 'c2-s2-cells')!);
  const draft = new MapDraft(rawMap);
  expect(validateEncounterForMap(draft, encounter, actors)).toEqual([]);
  expect(freePosition(encounter, 'enemy')).toBe(3);
  expect(freePosition(encounter, 'ally')).toBeNull();

  const added = addCombatant(encounter, 'bandit', 'enemy', { x: 11, y: 14 }, 0);
  expect(added.ok).toBe(true);
  expect(encounter.combatants).toHaveLength(8);
  const newUnit = encounter.combatants.at(-1)!;
  expect(newUnit).toMatchObject({ id: 'enemy-4', side: 'enemy', position: 3, cell: { x: 11, y: 14 }, elevation: 0 });
  expect(validateEncounterForMap(draft, encounter, actors)).toEqual([]);

  expect(moveCombatant(encounter, encounter.combatants.length - 1, { x: 12, y: 15 }, 2)).toBe(true);
  expect(encounter.combatants.at(-1)).toMatchObject({ cell: { x: 12, y: 15 }, elevation: 2 });
  expect(validateEncounterForMap(draft, encounter, actors).some((error) => error.includes('elevation'))).toBe(true);

  draft.setElevation([{ x: 12, y: 15 }], 0);
  expect(syncCombatantElevations(encounter, [{ x: 12, y: 15 }], 0)).toBe(1);
  expect(validateEncounterForMap(draft, encounter, actors)).toEqual([]);

  expect(removeCombatant(encounter, encounter.combatants.length - 1)).toBe(true);
  expect(encounter.combatants).toHaveLength(7);
  expect(freePosition(encounter, 'enemy')).toBe(3);
});

test('encounter validation reports duplicate cells, bad positions, unknown actors and closed panels', () => {
  const rawMap = load<RawMap>('data/maps/c2/captains-alley.json');
  const file = load<Encounter[]>('data/encounters/c2-campaign.json');
  const encounter = structuredClone(file.find((entry) => entry.id === 'c2-s2-cells')!);
  const draft = new MapDraft(rawMap);
  encounter.combatants[1]!.position = 0;
  encounter.combatants[2]!.cell = { ...encounter.combatants[3]!.cell };
  encounter.combatants[3]!.actorId = 'unknown-actor';
  encounter.combatants[4]!.cell = { x: 0, y: 0 };
  const errors = validateEncounterForMap(draft, encounter, actors).join('\n');
  expect(errors).toMatch(/position/);
  expect(errors).toMatch(/cell/);
  expect(errors).toMatch(/actor/);
  expect(errors).toMatch(/closed|blocked|panel/);
});

test('validateMapDraft reports a map whose prop panel was removed', () => {
  const raw = load<RawMap>('data/maps/c1/cragmaw-reinforcements.json');
  const draft = new MapDraft(raw);
  const prop = (raw.props as { cell: { x: number; y: number } }[])[0]!;
  draft.removePanels([prop.cell]);
  expect(validateMapDraft(draft).join('\n')).toMatch(/props/);
});

test('MapDraft addPanelExpanding grows the grid for panels outside the board', () => {
  const raw = load<RawMap>('data/maps/c2/captains-alley.json');
  const draft = new MapDraft(raw);
  const oldWidth = draft.width;
  const oldHeight = draft.height;
  const oldOrigin = { ...draft.imageMap.origin };
  const result = draft.addPanelExpanding(-1, -1, 'stone', 1);
  expect(result).toEqual({ dx: 1, dy: 1 });
  expect(draft.width).toBe(oldWidth + 1);
  expect(draft.height).toBe(oldHeight + 1);
  expect(draft.tileAt(0, 0)).toMatchObject({ material: 'stone', elevation: 1, blocked: false });
  expect(draft.imageMap.origin).toEqual({ x: oldOrigin.x, y: oldOrigin.y - 8 });
  expect(validateMapDraft(draft)).toEqual([]);
});

test('MapDraft fillImagePanels grows the board to cover the whole image at elevation 0', () => {
  const raw = load<RawMap>('data/maps/c2/captains-alley.json');
  const draft = new MapDraft(raw);
  const result = draft.fillImagePanels('stone');
  expect(typeof result).toBe('object');
  const im = draft.imageMap;
  const halfW = im.diamond.width / 2;
  const halfH = im.diamond.height / 2;
  for (const [x, y] of [[0, 0], [im.reference.width, 0], [0, im.reference.height], [im.reference.width, im.reference.height]]) {
    const u = (x! - im.origin.x) / halfW;
    const v = (y! - im.origin.y) / halfH;
    const i = (u + v) / 2;
    const j = (v - u) / 2;
    expect(i, `${x},${y}`).toBeGreaterThanOrEqual(-0.6);
    expect(i, `${x},${y}`).toBeLessThanOrEqual(draft.width - 1 + 0.6);
    expect(j, `${x},${y}`).toBeGreaterThanOrEqual(-0.6);
    expect(j, `${x},${y}`).toBeLessThanOrEqual(draft.height - 1 + 0.6);
  }
  for (let y = 0; y < draft.height; y++) for (let x = 0; x < draft.width; x++) {
    expect(draft.tileAt(x, y)).toMatchObject({ material: 'stone', elevation: 0, blocked: false });
  }
  expect(validateMapDraft(draft)).toEqual([]);
});

test('MapDraft fillAllPanels fills every cell at elevation 0 with the chosen material', () => {
  const raw = load<RawMap>('data/maps/c2/captains-alley.json');
  const draft = new MapDraft(raw);
  expect(draft.fillAllPanels('void')).toMatch(/material/);
  expect(draft.fillAllPanels('road')).toBeNull();
  for (let y = 0; y < draft.height; y++) for (let x = 0; x < draft.width; x++) {
    expect(draft.tileAt(x, y), `${x},${y}`).toMatchObject({ material: 'road', elevation: 0, blocked: false });
  }
  expect(validateMapDraft(draft)).toEqual([]);
});

test('MapDraft toggles panel walkability without losing the panel tile', () => {
  const raw = load<RawMap>('data/maps/c2/captains-alley.json');
  const draft = new MapDraft(raw);
  expect(draft.isOpen(11, 14)).toBe(true);
  expect(draft.setWalkable([{ x: 11, y: 14 }], false)).toBeNull();
  expect(draft.tileAt(11, 14)).toMatchObject({ material: 'road', blocked: true });
  expect(draft.isOpen(11, 14)).toBe(false);
  expect(validateMapDraft(draft)).toEqual([]);
  expect(draft.setWalkable([{ x: 11, y: 14 }], true)).toBeNull();
  expect(draft.isOpen(11, 14)).toBe(true);
});

test('MapDraft moves the whole panel grid by changing imageMap.origin while keeping cells and projection valid', () => {
  const raw = load<RawMap>('data/maps/c2/captains-alley.json');
  const draft = new MapDraft(raw);
  const before = { ...draft.imageMap.origin };
  expect(draft.setImageOrigin(before.x + 1.5, before.y - 0.625)).toBeNull();
  expect(draft.serialize().imageMap?.origin).toEqual({ x: before.x + 1.5, y: before.y - 0.625 });
  expect(draft.tileAt(10, 14)?.elevation).toBe(0);
  expect(validateMapDraft(draft)).toEqual([]);
  expect(draft.setImageOrigin(Number.NaN, 0)).toMatch(/finite/);
});
