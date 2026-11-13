import { describe, expect, it } from 'vitest';
import { createRandomState, resolveAttack, rollD20 } from '../src/index.js';
import type { AttackInput, RandomResult } from '../src/index.js';

function unwrap<T>(result: RandomResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

const profile: AttackInput = { attackBonus: 3, defense: 12, baseDamage: 5 };
// Fixed inverse-xorshift test vectors; expected faces are not calculated by the implementation.
const seedForOne = 4071982377;
const seedForNine = 1327033443;
const seedForTwenty = 2777441841;

describe('explicit deterministic d20 state', () => {
  it('produces a known roll and next state without modifying the seed', () => {
    const state = unwrap(createRandomState(1));
    const before = JSON.stringify(state);
    const first = unwrap(rollD20(state));
    expect(first).toEqual({ roll: 9, random: { algorithm: 'xorshift32-v1', value: 270369 } });
    expect(unwrap(rollD20(state))).toEqual(first);
    expect(JSON.stringify(state)).toBe(before);
    expect(Object.isFrozen(state)).toBe(true);
    expect(Object.isFrozen(first.random)).toBe(true);
  });

  it('continues from returned state rather than restarting the sequence', () => {
    const first = unwrap(rollD20(unwrap(createRandomState(1))));
    const resumed = unwrap(createRandomState(first.random.value));
    expect(unwrap(rollD20(resumed))).toEqual({
      roll: 9, random: { algorithm: 'xorshift32-v1', value: 67634689 },
    });
    expect(unwrap(rollD20(resumed))).toEqual(unwrap(rollD20(first.random)));
  });

  it('rejects the upper incomplete bucket before mapping to a d20 face', () => {
    // The first raw output is 0xffffffff, outside the evenly divisible accepted range.
    const state = unwrap(createRandomState(1584200935));
    expect(unwrap(rollD20(state))).toEqual({
      roll: 3, random: { algorithm: 'xorshift32-v1', value: 253983 },
    });
  });

  it('keeps successive dice inside 1..20 with replayable state', () => {
    let state = unwrap(createRandomState(42));
    for (let index = 0; index < 500; index++) {
      const roll = unwrap(rollD20(state));
      expect(Number.isInteger(roll.roll)).toBe(true);
      expect(roll.roll).toBeGreaterThanOrEqual(1);
      expect(roll.roll).toBeLessThanOrEqual(20);
      expect(unwrap(rollD20(state))).toEqual(roll);
      state = roll.random;
    }
  });

  it.each([0, -1, 1.5, NaN, Infinity, 4294967296])('rejects invalid seed %s', (seed) => {
    expect(createRandomState(seed)).toMatchObject({ ok: false, error: { code: 'invalid-random-state' } });
    const malformed = { ...unwrap(createRandomState(1)), value: seed };
    expect(rollD20(malformed)).toMatchObject({ ok: false, error: { path: 'random.value' } });
  });

  it('rejects unknown algorithms and fields rather than ignoring them', () => {
    const state = { ...unwrap(createRandomState(1)) };
    Reflect.set(state, 'algorithm', 'other');
    expect(rollD20(state)).toMatchObject({ ok: false, error: { path: 'random.algorithm' } });
    const extended = { ...unwrap(createRandomState(1)), extra: true };
    expect(rollD20(extended)).toMatchObject({ ok: false, error: { path: 'random.extra' } });
  });
});

describe('simplified d20 attack resolution', () => {
  it.each([
    ['equal defense hits', seedForNine, profile, 9, 12, true, false, 5],
    ['below defense misses', seedForNine, { ...profile, defense: 13 }, 9, 12, false, false, 0],
    ['natural one always misses', seedForOne, { ...profile, attackBonus: 100, defense: 1 }, 1, 101, false, false, 0],
    ['natural twenty always hits for double damage', seedForTwenty, { ...profile, attackBonus: -50, defense: 999 }, 20, -30, true, true, 10],
    ['modified twenty is not a critical', seedForNine, { ...profile, attackBonus: 11 }, 9, 20, true, false, 5],
    ['negative bonuses work', seedForNine, { ...profile, attackBonus: -3, defense: 6 }, 9, 6, true, false, 5],
  ] as const)('%s', (_name, seed, input, naturalRoll, total, hit, critical, damage) => {
    const random = unwrap(createRandomState(seed));
    const before = JSON.stringify({ input, random });
    const result = resolveAttack(input, random);
    expect(result).toEqual({ ok: true, value: {
      naturalRoll, total, hit, critical, damage,
      random: { algorithm: 'xorshift32-v1', value: naturalRoll },
    } });
    expect(JSON.stringify({ input, random })).toBe(before);
  });

  it.each([
    ['attackBonus', NaN], ['attackBonus', 0.5], ['attackBonus', Number.MAX_SAFE_INTEGER],
    ['defense', Infinity], ['defense', 2.5],
    ['baseDamage', 0], ['baseDamage', -1], ['baseDamage', 1.5], ['baseDamage', Number.MAX_SAFE_INTEGER],
  ] as const)('rejects invalid %s=%s without consuming random state', (field, value) => {
    const random = unwrap(createRandomState(42));
    const input = { ...profile, [field]: value };
    const before = JSON.stringify({ input, random });
    expect(resolveAttack(input, random)).toMatchObject({ ok: false, error: { code: 'invalid-attack', path: field } });
    expect(JSON.stringify({ input, random })).toBe(before);
    expect(rollD20(random)).toEqual(rollD20(unwrap(createRandomState(42))));
  });

  it('rejects unsupported options and invalid RNG state', () => {
    const random = unwrap(createRandomState(42));
    const extended = { ...profile, criticalChance: 1 };
    expect(resolveAttack(extended, random)).toMatchObject({
      ok: false, error: { code: 'invalid-attack', path: 'criticalChance' },
    });
    expect(resolveAttack(profile, { ...random, value: 0 })).toMatchObject({
      ok: false, error: { code: 'invalid-random-state' },
    });
  });
});
