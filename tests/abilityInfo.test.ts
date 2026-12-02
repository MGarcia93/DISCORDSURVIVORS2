import { describe, expect, it } from 'vitest';
import { describeAbility } from '../web/tactical/abilityInfo.js';
import type { AbilityDefinition } from '../src/content/types.js';

function ability(overrides: Partial<AbilityDefinition>): AbilityDefinition {
  return {
    id: 'test-ability',
    name: 'Test',
    effects: [{ type: 'damage', amount: 5 }],
    target: 'enemy',
    tactical: { range: 1, maxElevationDelta: 1, area: [{ x: 0, y: 0 }], targetFactions: ['enemy'] },
    ...overrides,
  };
}

describe('describeAbility', () => {
  it('summarizes a single-target ranged attack as authored content', () => {
    const facts = describeAbility(ability({
      id: 'bow-shot', name: 'Flechazo',
      effects: [{ type: 'damage', amount: 5 }],
      tactical: { range: 4, maxElevationDelta: 2, area: [{ x: 0, y: 0 }], targetFactions: ['enemy'] },
    }), null);

    expect(facts.effect).toBe('Damage 5');
    expect(facts.reach).toBe('Range 4');
    expect(facts.elevation).toBe('Elevation ±2');
    expect(facts.area).toBe('Single cell');
    expect(facts.target).toBe('Enemies');
    expect(facts.uses).toBe('Unlimited');
    expect(facts.onHit).toBeNull();
    expect(facts.description).toBeNull();
  });

  it('reports a cross area, remaining charges and a heal target', () => {
    const facts = describeAbility(ability({
      effects: [{ type: 'heal', amount: 10 }],
      target: 'ally',
      tactical: {
        range: 3, maxElevationDelta: 1,
        area: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }],
        targetFactions: ['ally'],
      },
    }), 1);

    expect(facts.effect).toBe('Heal 10');
    expect(facts.area).toBe('Cross, 5 cells');
    expect(facts.target).toBe('Allies');
    expect(facts.uses).toBe('1 use left');
  });

  it('names a full 3×3 area and the on-hit condition with its duration', () => {
    const area = [];
    for (let y = -1; y <= 1; y += 1) for (let x = -1; x <= 1; x += 1) area.push({ x, y });
    const facts = describeAbility(ability({
      effects: [{ type: 'damage', amount: 13 }],
      onHit: [{ type: 'poisoned', turns: 2, damage: 3 }],
      tactical: { range: 4, maxElevationDelta: 3, area, targetFactions: ['enemy'] },
    }), 2);

    expect(facts.area).toBe('3×3, 9 cells');
    expect(facts.uses).toBe('2 uses left');
    expect(facts.onHit).toBe('Poisoned 2 turns (3 damage each)');
  });

  it('calls a single turn singular and a flat board "same level only"', () => {
    const facts = describeAbility(ability({
      description: 'The arrow finds the gap in the armour.',
      onHit: [{ type: 'stunned', turns: 1 }],
      tactical: { range: 1, maxElevationDelta: 0, area: [{ x: 0, y: 0 }], targetFactions: ['enemy'] },
    }), undefined);

    expect(facts.description).toBe('The arrow finds the gap in the armour.');
    expect(facts.elevation).toBe('Same level only');
    expect(facts.onHit).toBe('Stunned 1 turn');
    expect(facts.uses).toBe('Unlimited');
  });
});
