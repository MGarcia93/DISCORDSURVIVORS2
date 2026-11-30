import { describe, expect, it } from 'vitest';
import { sessionFixture, value } from './helpers/tacticalSessionFixture.js';
import { beginTacticalTurn, endTacticalTurn, moveTacticalUnit, previewTacticalAbility, confirmTacticalAbility } from '../src/combat/tacticalTurn.js';
import { rollD20 } from '../src/combat/random.js';

describe('tactical turn economy', () => {
  it('splits movement before and after one action without refilling resources', () => {
    const initial = sessionFixture();
    const before = JSON.stringify(initial);
    let state = value(beginTacticalTurn(initial));
    state = value(moveTacticalUnit(state, { x: 0, y: 1 }));
    expect(state.snapshot.movement?.remaining).toBe(2);
    const acted = value(confirmTacticalAbility(state, 'test-strike', { x: 0, y: 2 }));
    expect(acted.state.snapshot.combat.turn?.acted).toBe(true);
    expect(acted.state.snapshot.movement?.remaining).toBe(2);
    state = value(moveTacticalUnit(acted.state, { x: 1, y: 1 }));
    expect(state.snapshot.movement?.remaining).toBe(1);
    expect(state.snapshot.combat.turn?.acted).toBe(true);
    expect(confirmTacticalAbility(state, 'test-strike', { x: 0, y: 2 })).toMatchObject({ ok: false });
    state = value(moveTacticalUnit(state, { x: 2, y: 1 }));
    expect(state.snapshot.combat.turn).toBeNull();
    expect(state.snapshot.movement).toBeNull();
    expect(JSON.stringify(initial)).toBe(before);
  });

  it('does not auto-end after exhausting movement until the action is spent', () => {
    const started = value(beginTacticalTurn(sessionFixture()));
    const moved = value(moveTacticalUnit(started, { x: 2, y: 1 }));
    expect(moved.snapshot.movement?.remaining).toBe(0);
    expect(moved.snapshot.combat.turn?.acted).toBe(false);
    const result = value(confirmTacticalAbility(moved, 'test-strike', { x: 0, y: 2 }));
    expect(result.state.snapshot.combat.turn).toBeNull();
  });

  it('ends manually without spending an action and allocates the next actor own movement', () => {
    const started = value(beginTacticalTurn(sessionFixture()));
    expect(beginTacticalTurn(started)).toMatchObject({ ok: false });
    const ended = value(endTacticalTurn(started));
    expect(ended.snapshot.combat.turn).toBeNull();
    expect(ended.snapshot.movement).toBeNull();
    const next = value(beginTacticalTurn(ended));
    expect(next.snapshot.combat.turn?.actorId).toBe('ally-2');
    expect(next.snapshot.movement?.remaining).toBe(3);
  });

  it('uses one action and one charge for an area and only one deterministic die per target', () => {
    const started = value(beginTacticalTurn(sessionFixture()));
    const before = JSON.stringify(started);
    const preview = value(previewTacticalAbility(started, 'test-strike', { x: 0, y: 2 }));
    expect(preview.targetIds).toEqual(['enemy-1', 'enemy-2']);
    expect(JSON.stringify(started)).toBe(before);
    const first = value(rollD20(started.snapshot.combat.random));
    const second = value(rollD20(first.random));
    const result = value(confirmTacticalAbility(started, 'test-strike', { x: 0, y: 2 }));
    expect(result.executions.map((execution) => execution.kind === 'attack' ? execution.attack.naturalRoll : null)).toEqual([first.roll, second.roll]);
    expect(result.state.snapshot.combat.random).toEqual(second.random);
    expect(result.state.snapshot.uses.find((entry) => entry.actorId === 'ally-1' && entry.abilityId === 'test-strike')?.remaining).toBe(2);
    expect(result.state.snapshot.movement?.remaining).toBe(3);
  });

  it('keeps dead cells occupied but excludes dead units from ability targets', () => {
    const raw = sessionFixture();
    raw.snapshot.combat.encounter.combatants[1]!.hp = 0;
    raw.snapshot.combat.encounter.combatants[1]!.status = 'dead';
    const state = { ...raw, snapshot: { ...raw.snapshot, combat: { ...raw.snapshot.combat,
      timeline: { ...raw.snapshot.combat.timeline, actors: raw.snapshot.combat.timeline.actors.filter((actor) => actor.id !== 'ally-2') },
    } } };
    const started = value(beginTacticalTurn(state));
    expect(moveTacticalUnit(started, { x: 1, y: 0 })).toMatchObject({ ok: false });
    expect(moveTacticalUnit(started, { x: 1, y: 1 })).toMatchObject({ ok: true });
    expect(value(previewTacticalAbility(started, 'test-heal', { x: 1, y: 0 })).targetIds).toEqual([]);
  });

  it('skips stunned and poison-downed turns without permitting actions or replenishing charges', () => {
    const raw = sessionFixture();
    const stunned = { ...raw, snapshot: { ...raw.snapshot, combat: { ...raw.snapshot.combat,
      conditions: [{ actorId: 'ally-1', type: 'stunned' as const, turns: 1, fresh: false }],
    } } };
    const skipped = value(beginTacticalTurn(stunned));
    expect(skipped.snapshot.combat.turn).toBeNull();
    expect(skipped.snapshot.movement).toBeNull();
    expect(skipped.snapshot.combat.conditions).toEqual([]);
    raw.snapshot.combat.encounter.combatants[0]!.hp = 1;
    const poisoned = { ...raw, snapshot: { ...raw.snapshot, combat: { ...raw.snapshot.combat,
      conditions: [{ actorId: 'ally-1', type: 'poisoned' as const, turns: 1, fresh: false, damage: 1 }],
    } } };
    const downed = value(beginTacticalTurn(poisoned));
    expect(downed.snapshot.combat.encounter.combatants[0]?.status).toBe('downed');
    expect(downed.snapshot.combat.turn).toBeNull();
    expect(downed.snapshot.uses).toEqual(raw.snapshot.uses);
  });

  it('rolls back a late-target failure, including charge, RNG, action and HP', () => {
    const state = value(beginTacticalTurn(sessionFixture()));
    const missing = { ...state.snapshot.content.actors[1]!, id: 'missing-defense' };
    delete missing.defense;
    const actors = [...state.snapshot.content.actors, missing];
    const combatants = state.snapshot.combat.encounter.combatants.map((actor) => actor.id === 'enemy-2' ? { ...actor, actorId: 'missing-defense' } : actor);
    const invalid = { ...state, snapshot: { ...state.snapshot,
      content: { ...state.snapshot.content, actors },
      combat: { ...state.snapshot.combat, encounter: { ...state.snapshot.combat.encounter, combatants } },
    } };
    const before = JSON.stringify(invalid);
    expect(confirmTacticalAbility(invalid, 'test-strike', { x: 0, y: 2 })).toMatchObject({ ok: false });
    expect(JSON.stringify(invalid)).toBe(before);
  });

  it('previews non-targeted support immediately and applies it only on confirmation', () => {
    const raw = sessionFixture();
    raw.snapshot.combat.encounter.combatants[0]!.hp = 10;
    raw.snapshot.combat.encounter.combatants[1]!.hp = 8;
    const content = { ...raw.snapshot.content, abilities: raw.snapshot.content.abilities.map((ability) => ability.id === 'test-heal'
      ? { ...ability, tactical: { ...ability.tactical!, range: 0, area: [{ x: 0, y: 0 }, { x: 1, y: 0 }] } } : ability) };
    const started = value(beginTacticalTurn({ ...raw, snapshot: { ...raw.snapshot, content } }));
    const before = JSON.stringify(started);
    expect(value(previewTacticalAbility(started, 'test-heal')).targetIds).toEqual(['ally-1', 'ally-2']);
    expect(JSON.stringify(started)).toBe(before);
    const confirmed = value(confirmTacticalAbility(started, 'test-heal'));
    expect(confirmed.state.snapshot.combat.encounter.combatants.slice(0, 2).map((actor) => actor.hp)).toEqual([12, 10]);
    expect(confirmed.state.snapshot.combat.random).toEqual(started.snapshot.combat.random);
    expect(confirmed.state.snapshot.movement?.remaining).toBe(3);
  });

  it('uses the same eligibility policy in preview and confirmation, including legacy self targeting', () => {
    const raw = sessionFixture();
    const content = { ...raw.snapshot.content, abilities: raw.snapshot.content.abilities.map((ability) => ability.id === 'test-heal'
      ? { ...ability, target: 'self' as const } : ability) };
    const started = value(beginTacticalTurn({ ...raw, snapshot: { ...raw.snapshot, content } }));
    expect(value(previewTacticalAbility(started, 'test-heal', { x: 1, y: 0 })).targetIds).toEqual([]);
    expect(confirmTacticalAbility(started, 'test-heal', { x: 1, y: 0 })).toMatchObject({ ok: false });
  });

  it('rejects unsupported self-damaging areas during preview rather than promising an executable attack', () => {
    const raw = sessionFixture();
    const content = { ...raw.snapshot.content, abilities: raw.snapshot.content.abilities.map((ability) => ability.id === 'test-strike'
      ? { ...ability, target: 'any' as const, tactical: { ...ability.tactical!, targetFactions: ['ally' as const, 'enemy' as const] } } : ability) };
    const started = value(beginTacticalTurn({ ...raw, snapshot: { ...raw.snapshot, content } }));
    expect(previewTacticalAbility(started, 'test-strike', { x: 0, y: 0 })).toMatchObject({ ok: false });
    expect(confirmTacticalAbility(started, 'test-strike', { x: 0, y: 0 })).toMatchObject({ ok: false });
  });
});
