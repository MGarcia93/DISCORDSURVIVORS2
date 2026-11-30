import { describe, expect, it } from 'vitest';
import { sessionFixture, value } from './helpers/tacticalSessionFixture.js';
import { beginTacticalTurn } from '../src/combat/tacticalTurn.js';
import { useTacticalPotion, inspectTacticalLocation } from '../src/combat/interaction.js';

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
