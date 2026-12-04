import { describe, expect, it } from 'vitest';
import { squadContent } from '../src/content/squadEncounters.js';
import { initializeRunResources } from '../src/integration/campaignBattle.js';
import type { ActorBinding } from '../src/integration/campaignBattle.js';
import type { Content } from '../src/content/types.js';

function actor(id: string, maxHp = 10) {
  return { id, name: id, maxHp, speed: 5, attackBonus: 1, defense: 0,
    movement: { allowance: 3, maxStep: 1 }, abilityIds: [] as readonly string[] };
}

const base: Content = {
  schemaVersion: 2,
  abilities: [],
  actors: [actor('negro'), actor('papafrita'), actor('solago'), actor('jhony'), actor('warrior'), actor('goblin')],
  encounters: [{
    id: 'ambush',
    combatants: [
      { id: 'ally-1', actorId: 'negro', side: 'ally', position: 0, cell: { x: 2, y: 3 }, elevation: 0 },
      { id: 'ally-2', actorId: 'papafrita', side: 'ally', position: 1, cell: { x: 3, y: 3 }, elevation: 0 },
      { id: 'ally-3', actorId: 'negro', side: 'ally', position: 2, cell: { x: 4, y: 3 }, elevation: 0 },
      { id: 'ally-4', actorId: 'papafrita', side: 'ally', position: 3, cell: { x: 5, y: 3 }, elevation: 0 },
      { id: 'enemy-1', actorId: 'goblin', side: 'enemy', position: 0, cell: { x: 8, y: 3 }, elevation: 0 },
    ],
  }],
};

function bindings(ids: readonly string[]): readonly ActorBinding[] {
  return ids.map((actorDefinitionId, index) => ({
    actorInstanceId: `ally-${index + 1}`, actorDefinitionId,
    sheetId: `sheet-${index + 1}`, memberId: `member-${index + 1}`,
  }));
}

describe('squadContent', () => {
  it('rebinds only the ally slots it needs and keeps authored cells and enemies', () => {
    const content = squadContent(base, ['solago', 'negro']);
    const encounter = content.encounters[0]!;
    expect(encounter.combatants.filter((entry) => entry.side === 'ally').map((entry) => entry.actorId))
      .toEqual(['solago', 'negro']);
    expect(encounter.combatants.filter((entry) => entry.side === 'ally').map((entry) => entry.cell))
      .toEqual([{ x: 2, y: 3 }, { x: 3, y: 3 }]);
    expect(encounter.combatants.filter((entry) => entry.side === 'enemy')).toHaveLength(1);
    expect(content.actors).toEqual(base.actors);
  });

  it('never mutates the authored content', () => {
    squadContent(base, ['solago']);
    expect(base.encounters[0]!.combatants.map((entry) => entry.actorId))
      .toEqual(['negro', 'papafrita', 'negro', 'papafrita', 'goblin']);
  });

  it('feeds resource initialization for a smaller squad', () => {
    const content = squadContent(base, ['solago', 'negro']);
    const resources = initializeRunResources(content, 'ambush', bindings(['solago', 'negro']));
    expect(resources.ok).toBe(true);
    if (resources.ok) expect(resources.value.map((sheet) => sheet.actorDefinitionId)).toEqual(['solago', 'negro']);
  });

  it('rejects duplicates, unknown heroes and oversized squads', () => {
    expect(() => squadContent(base, ['negro', 'negro'])).toThrow('Duplicate squad hero');
    expect(() => squadContent(base, ['tomi'])).toThrow('Unknown squad hero');
    expect(() => squadContent(base, ['negro', 'papafrita', 'solago', 'jhony', 'warrior']))
      .toThrow('Squad exceeds ally slots');
  });
});
