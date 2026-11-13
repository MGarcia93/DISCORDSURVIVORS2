import type { RandomState } from './random.js';
import { rollD20 } from './random.js';

export interface AttackInput {
  readonly attackBonus: number;
  readonly defense: number;
  readonly baseDamage: number;
}

export interface AttackResolution {
  readonly naturalRoll: number;
  readonly total: number;
  readonly hit: boolean;
  readonly critical: boolean;
  readonly damage: number;
  readonly random: RandomState;
}

export type AttackResult =
  | { readonly ok: true; readonly value: AttackResolution }
  | { readonly ok: false; readonly error: {
    readonly code: 'invalid-attack' | 'invalid-random-state';
    readonly path: string;
    readonly message: string;
  } };

function invalid(path: string, message: string): AttackResult {
  return { ok: false, error: { code: 'invalid-attack', path, message } };
}

/** Resolve one attack roll; HP, targeting, resources and turn progression belong to the action layer. */
export function resolveAttack(input: AttackInput, random: RandomState): AttackResult {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return invalid('input', 'Expected attack parameters');
  }
  for (const key of Object.keys(input)) {
    if (key !== 'attackBonus' && key !== 'defense' && key !== 'baseDamage') {
      return invalid(key, 'Unknown attack field');
    }
  }
  if (!Number.isSafeInteger(input.attackBonus) || !Number.isSafeInteger(input.attackBonus + 20)) {
    return invalid('attackBonus', 'Expected an integer bonus with a safely representable d20 total');
  }
  if (!Number.isSafeInteger(input.defense)) return invalid('defense', 'Expected a safe integer defense');
  if (!Number.isSafeInteger(input.baseDamage) || input.baseDamage <= 0 || !Number.isSafeInteger(input.baseDamage * 2)) {
    return invalid('baseDamage', 'Expected positive integer damage with safely representable double damage');
  }

  const rolled = rollD20(random);
  if (!rolled.ok) return rolled;
  const naturalRoll = rolled.value.roll;
  const total = naturalRoll + input.attackBonus;
  const critical = naturalRoll === 20;
  const hit = naturalRoll !== 1 && (critical || total >= input.defense);
  return {
    ok: true,
    value: Object.freeze({
      naturalRoll,
      total,
      hit,
      critical,
      damage: hit ? input.baseDamage * (critical ? 2 : 1) : 0,
      random: rolled.value.random,
    }),
  };
}
