import { describe, expect, it } from 'vitest';
import { sessionFixture, value } from './helpers/tacticalSessionFixture.js';
import { beginTacticalTurn } from '../src/combat/tacticalTurn.js';
import { useTacticalPotion, inspectTacticalLocation, potionTargetIds } from '../src/combat/interaction.js';
import type { ActiveCondition } from '../src/combat/conditionCombat.js';
import type { TacticalSession } from '../src/combat/tacticalSession.js';

const ANTIDOTE = { id: 'antidote', healing: 0, cures: ['poisoned'], target: 'ally', range: 1, maxElevationDelta: 0 } as const;
const STIMULANT = { id: 'stimulant', healing: 0, cures: ['stunned'], target: 'ally', range: 1, maxElevationDelta: 0 } as const;
const VITALITY = { id: 'vitality', healing: 12, target: 'self', range: 0, maxElevationDelta: 0 } as const;

function withPotions(base: TacticalSession, potions: readonly unknown[], stock: readonly { potionId: string; quantity: number }[]):
TacticalSession {
  return { ...base, potions: [...base.potions, ...potions], inventory: [...base.inventory, ...stock] } as unknown as TacticalSession;
}
function poisoned(actorId: string): ActiveCondition {
  return { actorId, type: 'poisoned', turns: 2, damage: 2, fresh: false };
}
function stunned(actorId: string): ActiveCondition {
  return { actorId, type: 'stunned', turns: 1, fresh: false };
}
function withCondition(base: TacticalSession, condition: ActiveCondition): TacticalSession {
  return { ...base, snapshot: { ...base.snapshot,
    combat: { ...base.snapshot.combat, conditions: [...base.snapshot.combat.conditions, condition] } } };
}

describe('tactical party interactions', () => {
  it('uses a shared potion for healing, spending one action and retaining movement', () => {
    const initial = sessionFixture();
    initial.snapshot.combat.encounter.combatants[0]!.hp = 10;
    const started = value(beginTacticalTurn(initial));
    const result = value(useTacticalPotion(started, 'small', 'ally-1'));
    expect(result.state.snapshot.combat.encounter.combatants[0]?.hp).toBe(15);
    expect(result.state.inventory).toEqual([{ potionId: 'small', quantity: 1 }]);
    expect(result.state.snapshot.combat.turn?.acted).toBe(true);
    expect(result.state.snapshot.movement?.remaining).toBe(3);
    expect(result.state.snapshot.combat.random).toEqual(started.snapshot.combat.random);
    expect(useTacticalPotion(result.state, 'small', 'ally-1')).toMatchObject({ ok: false });
    expect(started.inventory[0]?.quantity).toBe(2);
  });

  it('inspection success stores one shared potion without healing and exposes the check', () => {
    const started = value(beginTacticalTurn(sessionFixture()));
    const result = value(inspectTacticalLocation(started, 'chest'));
    expect(result.success).toBe(true);
    expect(result.total).toBe(result.roll + result.modifier);
    expect(result.state.inventory[0]?.quantity).toBe(3);
    expect(result.state.searches[0]).toMatchObject({ attempted: true, found: true, cell: { x: 0, y: 1 } });
    expect(result.state.snapshot.combat.encounter).toEqual(started.snapshot.combat.encounter);
    expect(result.state.snapshot.combat.turn?.acted).toBe(true);
    expect(result.state.snapshot.movement?.remaining).toBe(3);
  });

  it('inspection failure spends the action, finds nothing and preserves movement', () => {
    const initial = sessionFixture();
    const started = value(beginTacticalTurn({ ...initial, searches: initial.searches.map((point) => ({ ...point, difficulty: 100 })) }));
    const result = value(inspectTacticalLocation(started, 'chest'));
    expect(result.success).toBe(false);
    expect(result.state.inventory).toEqual(started.inventory);
    expect(result.state.searches[0]).toMatchObject({ attempted: true, found: false });
    expect(result.state.snapshot.combat.turn?.acted).toBe(true);
    expect(result.state.snapshot.movement?.remaining).toBe(3);
  });

  it('cures poisoned and stunned allies with the shared condition items', () => {
    const antidoteBase = withCondition(withPotions(sessionFixture(), [ANTIDOTE], [{ potionId: 'antidote', quantity: 1 }]),
      poisoned('ally-1'));
    const antidote = value(useTacticalPotion(value(beginTacticalTurn(antidoteBase)), 'antidote', 'ally-1'));
    expect(antidote.cured).toEqual(['poisoned']);
    expect(antidote.healed).toBe(0);
    expect(antidote.state.snapshot.combat.conditions).toEqual([]);
    expect(antidote.state.inventory.find((entry) => entry.potionId === 'antidote')?.quantity).toBe(0);
    expect(antidote.state.snapshot.combat.turn?.acted).toBe(true);

    const stimulantBase = withCondition(withPotions(sessionFixture(), [STIMULANT], [{ potionId: 'stimulant', quantity: 1 }]),
      stunned('ally-2'));
    const stimulant = value(useTacticalPotion(value(beginTacticalTurn(stimulantBase)), 'stimulant', 'ally-2'));
    expect(stimulant.cured).toEqual(['stunned']);
    expect(stimulant.state.snapshot.combat.conditions).toEqual([]);
    expect(stimulant.state.inventory.find((entry) => entry.potionId === 'stimulant')?.quantity).toBe(0);
  });

  it('rejects condition items when nothing matches or the target is out of reach, without side effects', () => {
    const base = withPotions(sessionFixture(), [ANTIDOTE, STIMULANT], [
      { potionId: 'antidote', quantity: 1 }, { potionId: 'stimulant', quantity: 1 }]);
    const started = value(beginTacticalTurn(base));
    const before = JSON.stringify(started);
    expect(useTacticalPotion(started, 'antidote', 'ally-1')).toMatchObject({ ok: false });
    expect(JSON.stringify(started)).toBe(before);
    const far = value(beginTacticalTurn(withCondition(base, stunned('ally-3'))));
    expect(useTacticalPotion(far, 'stimulant', 'ally-3')).toMatchObject({ ok: false });
  });

  it('heals a larger provisional vitality amount and lists only useful item targets', () => {
    const base = withPotions(sessionFixture(), [ANTIDOTE, STIMULANT, VITALITY], [
      { potionId: 'antidote', quantity: 1 }, { potionId: 'stimulant', quantity: 1 }, { potionId: 'vitality', quantity: 1 }]);
    const initial = withCondition(base, poisoned('ally-1'));
    initial.snapshot.combat.encounter.combatants[0]!.hp = 5;
    const started = value(beginTacticalTurn(initial));
    expect(potionTargetIds(started, 'antidote')).toEqual(['ally-1']);
    expect(potionTargetIds(started, 'stimulant')).toEqual([]);
    expect(potionTargetIds(started, 'vitality')).toEqual(['ally-1']);
    const healed = value(useTacticalPotion(started, 'vitality', 'ally-1'));
    expect(healed.healed).toBe(12);
    expect(healed.state.snapshot.combat.encounter.combatants[0]?.hp).toBe(15);
  });

  it('rejects unavailable items or inspections atomically without rolling or spending resources', () => {
    const started = value(beginTacticalTurn(sessionFixture()));
    const empty = { ...started, inventory: [] };
    const before = JSON.stringify(empty);
    expect(useTacticalPotion(empty, 'small', 'ally-1')).toMatchObject({ ok: false });
    expect(useTacticalPotion(started, 'small', 'enemy-1')).toMatchObject({ ok: false });
    expect(inspectTacticalLocation(started, 'missing')).toMatchObject({ ok: false });
    const exhausted = { ...started, searches: started.searches.map((point) => ({ ...point, attempted: true })) };
    expect(inspectTacticalLocation(exhausted, 'chest')).toMatchObject({ ok: false });
    expect(JSON.stringify(empty)).toBe(before);
    expect(started.snapshot.combat.turn?.acted).toBe(false);
  });
});
