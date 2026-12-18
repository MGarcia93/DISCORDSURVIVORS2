import { expect, test } from 'vitest';
import stageOne from '../data/encounters/c1-stage1.json' with { type: 'json' };
import stageTwo from '../data/encounters/c1-stage2.json' with { type: 'json' };
import chapterTwo from '../data/encounters/c2-campaign.json' with { type: 'json' };
import chapterThree from '../data/encounters/c3-campaign.json' with { type: 'json' };
import chapterFour from '../data/encounters/c4-campaign.json' with { type: 'json' };
import heroes from '../data/combat/heroes.json' with { type: 'json' };
import enemies from '../data/combat/enemies.json' with { type: 'json' };
import { encounterPreview, encountersForMap, type PreviewEncounter } from '../web/dev/encounterPreview.js';

const actors = [...heroes.heroes, ...enemies.enemies];
const sheets = new Set(['negro', 'johnny', 'jhony', 'papafrita', 'papasito', 'maxi', 'warrior', 'solago',
  'enemies/goblin-guerrero', 'enemies/goblin-arquero', 'enemies/goblin-guardia']);
const encounters = [...stageOne, ...stageTwo, ...chapterTwo, ...chapterThree, ...chapterFour] as readonly PreviewEncounter[];

test('preview preserves real deployments, names and identities without writing source data', () => {
  const encounter = encounters.find((entry) => entry.id === 'c1-s1-ambush')!;
  const terrain = encounter.combatants.map((unit) => ({ cell: unit.cell, elevation: 1 }));
  const before = JSON.stringify({ encounter, actors, terrain });
  const preview = encounterPreview(encounter, actors, sheets, terrain);
  expect(preview.map((unit) => unit.cell)).toEqual(encounter.combatants.map((unit) => unit.cell));
  expect(preview.map((unit) => unit.combatantId)).toEqual(encounter.combatants.map((unit) => unit.id));
  expect(preview.filter((unit) => unit.side === 'ally')).toHaveLength(4);
  expect(preview.filter((unit) => unit.side === 'enemy')).toHaveLength(2);
  expect(preview.every((unit) => unit.elevation === 1 && unit.artStatus === 'ready')).toBe(true);
  expect(preview.find((unit) => unit.actorId === 'johnny')?.sheetId).toBe('johnny');
  expect(preview.find((unit) => unit.actorId === 'papafrita')?.name).toBe(heroes.heroes[0]!.name);
  expect(preview[0]!.cell).not.toBe(encounter.combatants[0]!.cell);
  expect(JSON.stringify({ encounter, actors, terrain })).toBe(before);
});

test('shared maps expose each actual encounter while unrelated maps stay separate', () => {
  const matches = encountersForMap(encounters, 'c2.village-street');
  expect(matches.map((entry) => entry.id)).toEqual(['c2-s1-redbrands', 'c2-s1-street']);
  expect(encountersForMap(encounters, 'no-encounters')).toEqual([]);
  expect(encounterPreview(null, actors, sheets, [])).toEqual([]);
});

test('every combatant in every authored encounter resolves to a drawable sprite sheet', () => {
  for (const encounter of encounters) {
    const terrain = encounter.combatants.map((unit) => ({ cell: unit.cell, elevation: 0 }));
    const preview = encounterPreview(encounter, actors, sheets, terrain);
    expect(preview, encounter.id).toHaveLength(encounter.combatants.length);
    expect(preview.every((unit) => unit.artStatus === 'ready' && unit.sheetId !== null), encounter.id).toBe(true);
  }
});

test('borrowed prototype enemy sheets render instead of hiding as placeholder markers', () => {
  const encounter: PreviewEncounter = { id: 'art-probe', mapId: 'probe', combatants: [
    { id: 'wolf', actorId: 'wolf', side: 'enemy', cell: { x: 0, y: 0 } },
    { id: 'goblin', actorId: 'goblin-veteran', side: 'enemy', cell: { x: 1, y: 0 } },
    { id: 'unknown', actorId: 'unknown-actor', side: 'enemy', cell: { x: 2, y: 0 } },
  ] };
  const terrain = encounter.combatants.map((unit) => ({ cell: unit.cell, elevation: 0 }));
  const preview = encounterPreview(encounter, actors, sheets, terrain);
  expect(preview[0]).toMatchObject({ actorId: 'wolf', artStatus: 'ready', sheetId: 'enemies/goblin-guerrero' });
  expect(preview[1]).toMatchObject({ artStatus: 'ready', sheetId: 'enemies/goblin-guerrero' });
  expect(preview[2]).toMatchObject({ artStatus: 'missing', sheetId: null });
  expect(encounterPreview(encounter, actors, new Set(), terrain).every((unit) => unit.sheetId === null)).toBe(true);
});
