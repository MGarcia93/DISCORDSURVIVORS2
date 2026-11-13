import { describe, expect, it } from 'vitest';
import prototype from '../data/prototype/content.json' with { type: 'json' };
import { attackTarget, createEncounter, createRandomState, loadContent } from '../src/index.js';
import type { AttackTargetInput, AttackTargetResult, EncounterState, RandomState } from '../src/index.js';

const seedForMiss = 4071982377;
const seedForHit = 1327033443;
const seedForCritical = 2777441841;

function encounter(): EncounterState {
  const loaded = loadContent(JSON.stringify(prototype));
  if (!loaded.ok) throw new Error(loaded.error.message);
  const created = createEncounter(loaded.value, 'test-4v2');
  if (!created.ok) throw new Error(created.error.message);
  return created.value;
}

function random(seed: number): RandomState {
  const created = createRandomState(seed);
  if (!created.ok) throw new Error(created.error.message);
  return created.value;
}

function unwrap(result: AttackTargetResult) {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function hpOf(state: EncounterState, id: string): number {
  const found = state.combatants.find((entry) => entry.id === id);
  if (!found) throw new Error(`Missing ${id}`);
  return found.hp;
}

const strike: AttackTargetInput = {
  attackerId: 'ally-1', targetId: 'enemy-1', attackBonus: 3, defense: 12, baseDamage: 5,
};

describe('attack action composed with damage', () => {
  it('misses on a natural one and leaves every HP unchanged', () => {
    const before = encounter();
    const result = unwrap(attackTarget(before, strike, random(seedForMiss)));
    expect(result.attack).toMatchObject({ naturalRoll: 1, hit: false, critical: false, damage: 0 });
    expect(result.encounter.combatants.map((entry) => entry.hp))
      .toEqual(before.combatants.map((entry) => entry.hp));
    expect(result.encounter).not.toBe(before);
  });

  it('applies resolved damage to exactly one enemy and returns the advanced RNG state', () => {
    const before = encounter();
    const state = random(seedForHit);
    const result = unwrap(attackTarget(before, strike, state));
    expect(result.attack).toMatchObject({ naturalRoll: 9, hit: true, damage: 5 });
    expect(hpOf(result.encounter, 'enemy-1')).toBe(7);
    expect(hpOf(result.encounter, 'enemy-2')).toBe(12);
    expect(hpOf(before, 'enemy-1')).toBe(12);
    expect(result.attack.random).not.toEqual(state);
  });

  it('applies double damage on a natural twenty and kills a low-HP enemy', () => {
    const result = unwrap(attackTarget(encounter(), { ...strike, baseDamage: 6 }, random(seedForCritical)));
    expect(result.attack).toMatchObject({ naturalRoll: 20, critical: true, damage: 12 });
    const target = result.encounter.combatants.find((entry) => entry.id === 'enemy-1');
    expect(target).toMatchObject({ hp: 0, status: 'dead' });
  });

  it('downs an ally when damage is applied to an ally target rather than inventing friendly fire rules', () => {
    const result = unwrap(attackTarget(encounter(), { ...strike, targetId: 'ally-2', baseDamage: 20 }, random(seedForHit)));
    const target = result.encounter.combatants.find((entry) => entry.id === 'ally-2');
    expect(target).toMatchObject({ hp: 0, status: 'downed' });
  });

  it('does not mutate the input encounter or the input RNG state', () => {
    const before = encounter();
    const state = random(seedForCritical);
    const encounterSnapshot = JSON.stringify(before);
    const randomSnapshot = JSON.stringify(state);
    const result = unwrap(attackTarget(before, strike, state));
    expect(JSON.stringify(before)).toBe(encounterSnapshot);
    expect(JSON.stringify(state)).toBe(randomSnapshot);
    expect(result.attack.random).not.toEqual(state);
  });

  it('replays identically from the same seed and advances when continuing from the returned state', () => {
    const first = unwrap(attackTarget(encounter(), strike, random(42)));
    const replay = unwrap(attackTarget(encounter(), strike, random(42)));
    expect(replay).toEqual(first);
    const continued = unwrap(attackTarget(first.encounter, strike, first.attack.random));
    expect(continued.attack.random).not.toEqual(first.attack.random);
  });

  it.each([
    ['attackerId', 'missing', 'unknown-combatant'],
    ['targetId', 'missing', 'unknown-combatant'],
  ] as const)('rejects unknown %s without consuming randomness', (field, value, code) => {
    const state = random(42);
    const before = JSON.stringify(state);
    const result = attackTarget(encounter(), { ...strike, [field]: value }, state);
    expect(result).toMatchObject({ ok: false, error: { code, path: field } });
    expect(JSON.stringify(state)).toBe(before);
  });

  it('rejects a downed attacker and a dead target', () => {
    const downed = unwrap(attackTarget(encounter(), { ...strike, targetId: 'ally-3', baseDamage: 20 }, random(seedForHit)));
    expect(attackTarget(downed.encounter, { ...strike, attackerId: 'ally-3' }, random(seedForHit))).toMatchObject({
      ok: false, error: { code: 'invalid-target', path: 'attackerId' },
    });
    const dead = unwrap(attackTarget(encounter(), { ...strike, baseDamage: 12 }, random(seedForCritical)));
    expect(attackTarget(dead.encounter, { ...strike, targetId: 'enemy-1' }, random(seedForHit))).toMatchObject({
      ok: false, error: { code: 'invalid-target', path: 'targetId' },
    });
  });

  it('rejects invalid attack values and unknown fields before rolling', () => {
    const state = random(42);
    const before = JSON.stringify(state);
    expect(attackTarget(encounter(), { ...strike, baseDamage: 0 }, state)).toMatchObject({
      ok: false, error: { code: 'invalid-attack', path: 'baseDamage' },
    });
    const extended = { ...strike, extra: true };
    expect(attackTarget(encounter(), extended as AttackTargetInput, state)).toMatchObject({
      ok: false, error: { code: 'invalid-action', path: 'extra' },
    });
    expect(attackTarget(encounter(), strike, { ...state, value: 0 })).toMatchObject({
      ok: false, error: { code: 'invalid-random-state' },
    });
    expect(JSON.stringify(state)).toBe(before);
  });
});
