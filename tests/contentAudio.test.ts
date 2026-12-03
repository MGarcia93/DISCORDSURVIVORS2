import { describe, expect, it } from 'vitest';
import { loadContent } from '../src/content/loadContent.js';
import { loadBattleMap } from '../src/content/battleMap.js';
import { validateCampaignDefinition } from '../src/campaign/campaignDefinition.js';
import type { CampaignReferences } from '../src/campaign/campaignDefinition.js';

function content(ability: Record<string, unknown>): string {
  return JSON.stringify({
    schemaVersion: 1,
    abilities: [{ id: 'strike', name: 'Strike', effects: [{ type: 'damage', amount: 5 }], ...ability }],
    actors: [{ id: 'hero', name: 'Hero', maxHp: 10, speed: 10, abilityIds: ['strike'] }],
    encounters: [{
      id: 'fight',
      combatants: [
        { id: 'ally', actorId: 'hero', side: 'ally', position: 0 },
        { id: 'enemy', actorId: 'hero', side: 'enemy', position: 1 },
      ],
    }],
  });
}

const audioIds = new Set(['sword-swing', 'sword-hit', 'sword-miss', 'wind', 'crickets', 'chapter-theme', 'stage-theme']);

function map(extra: Record<string, unknown> = {}): unknown {
  return {
    schemaVersion: 1, id: 'road', tileset: 'grass', rows: ['..', '..'],
    legend: { '.': { material: 'grass', elevation: 0, blocked: false, blocksSight: false } }, ...extra,
  };
}

function campaign(chapterMusic?: string, stageMusic?: string): unknown {
  return {
    schemaVersion: 1, id: 'c', contentRevision: 'rev', entryStepId: 's1',
    chapters: [{
      id: 'ch1', title: 'One', ...(chapterMusic === undefined ? {} : { music: chapterMusic }),
      stages: [{
        id: 'st1', title: 'Stage', ...(stageMusic === undefined ? {} : { music: stageMusic }),
        steps: [{ id: 's1', type: 'event', eventId: 'e1', routes: [{ id: 'r1', target: { kind: 'end' } }] }],
      }],
    }],
  };
}

const references: CampaignReferences = {
  encounters: new Set(), events: new Set(['e1']), rests: new Set(), specials: new Set(), scenes: new Set(),
};

describe('ability audio references', () => {
  it('decodes cast, hit and miss slots that exist in the catalog', () => {
    const loaded = loadContent(content({ audio: { cast: 'sword-swing', hit: 'sword-hit', miss: 'sword-miss' } }), audioIds);
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.value.abilities[0]!.audio).toEqual({ cast: 'sword-swing', hit: 'sword-hit', miss: 'sword-miss' });
  });

  it('keeps abilities without audio loading unchanged', () => {
    const loaded = loadContent(content({}), new Set());
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.value.abilities[0]!.audio).toBeUndefined();
  });

  it('rejects an unknown audio ID with its exact JSON path', () => {
    const loaded = loadContent(content({ audio: { cast: 'nope' } }), audioIds);
    expect(loaded).toEqual({ ok: false, error: {
      code: 'invalid-content', path: 'abilities[0].audio.cast', message: 'Unknown audio: nope' } });
  });

  it('rejects an empty audio object and unknown audio fields', () => {
    expect(loadContent(content({ audio: {} }), audioIds)).toEqual({ ok: false, error: {
      code: 'invalid-content', path: 'abilities[0].audio', message: 'Expected at least one audio reference' } });
    expect(loadContent(content({ audio: { volume: 1 } }), audioIds)).toEqual({ ok: false, error: {
      code: 'invalid-content', path: 'abilities[0].audio.volume', message: 'Unknown field' } });
  });

  it('only checks the audio shape when no catalog is supplied', () => {
    const loaded = loadContent(content({ audio: { cast: 'sword-swing' } }));
    expect(loaded.ok).toBe(true);
    expect(loadContent(content({ audio: { cast: 'Sword_Swing' } }))).toEqual({ ok: false, error: {
      code: 'invalid-content', path: 'abilities[0].audio.cast', message: 'Expected a lowercase kebab-case ID' } });
  });
});

describe('battle map ambience palette', () => {
  it('decodes a palette present in the catalog', () => {
    expect(loadBattleMap(map({ ambience: ['wind', 'crickets'] }), audioIds).ambience).toEqual(['wind', 'crickets']);
  });

  it('omits ambience when the map declares none', () => {
    expect('ambience' in loadBattleMap(map(), audioIds)).toBe(false);
  });

  it('rejects an unknown ID with its exact position', () => {
    expect(() => loadBattleMap(map({ ambience: ['wind', 'storm'] }), audioIds))
      .toThrow('Invalid battle map: ambience[1]: unknown audio storm');
  });

  it('rejects an empty palette, duplicates and non-kebab IDs', () => {
    expect(() => loadBattleMap(map({ ambience: [] }), audioIds)).toThrow('ambience: Expected a non-empty array');
    expect(() => loadBattleMap(map({ ambience: ['wind', 'wind'] }), audioIds)).toThrow('ambience[1]: Duplicate audio ID');
    expect(() => loadBattleMap(map({ ambience: ['Wind'] }), audioIds)).toThrow('ambience[0]: Expected a kebab-case audio ID');
  });

  it('only checks the shape when no catalog is supplied', () => {
    expect(loadBattleMap(map({ ambience: ['wind'] })).ambience).toEqual(['wind']);
    expect(() => loadBattleMap(map({ ambience: 'wind' }))).toThrow('ambience: Expected a non-empty array');
  });
});

describe('chapter and stage music', () => {
  it('accepts chapter music and a stage override present in the catalog', () => {
    const validated = validateCampaignDefinition(campaign('chapter-theme', 'stage-theme'), references, audioIds);
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.value.chapters[0]!.music).toBe('chapter-theme');
    expect(validated.value.chapters[0]!.stages[0]!.music).toBe('stage-theme');
  });

  it('accepts a stage override without chapter music', () => {
    expect(validateCampaignDefinition(campaign(undefined, 'stage-theme'), references, audioIds).ok).toBe(true);
  });

  it('rejects an unknown music ID at its exact path', () => {
    expect(validateCampaignDefinition(campaign('nope', undefined), references, audioIds)).toEqual({ ok: false, error: {
      code: 'invalid-campaign', path: '$.chapters[0].music', message: 'Unknown audio: nope' } });
  });

  it('rejects a music ID that is not lowercase kebab-case', () => {
    expect(validateCampaignDefinition(campaign('Menu_Theme', undefined), references, audioIds)).toEqual({ ok: false, error: {
      code: 'invalid-campaign', path: '$.chapters[0].music', message: 'Expected a lowercase kebab-case audio ID' } });
  });

  it('rejects music declared on a story step', () => {
    const doc = campaign('chapter-theme') as { chapters: { stages: { steps: Record<string, unknown>[] }[] }[] };
    doc.chapters[0]!.stages[0]!.steps[0]!.music = 'chapter-theme';
    const validated = validateCampaignDefinition(doc, references, audioIds);
    expect(validated.ok).toBe(false);
    if (validated.ok) return;
    expect(validated.error.path).toBe('$.chapters[0].stages[0].steps[0].music');
  });

  it('only checks the shape when no catalog is supplied', () => {
    expect(validateCampaignDefinition(campaign('chapter-theme', undefined), references).ok).toBe(true);
  });
});
