export interface RandomState {
  readonly algorithm: 'xorshift32-v1';
  readonly value: number;
}

export interface D20Roll {
  readonly roll: number;
  readonly random: RandomState;
}

export type RandomResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: {
    readonly code: 'invalid-random-state';
    readonly path: string;
    readonly message: string;
  } };

const UINT32_MAX = 0xffffffff;
// Xorshift32 visits nonzero uint32 values. Accept an exact multiple of twenty.
const D20_LIMIT = UINT32_MAX - (UINT32_MAX % 20);

function validSeed(value: number): boolean {
  return Number.isInteger(value) && value > 0 && value <= UINT32_MAX;
}

function invalid(path: string, message: string): RandomResult<never> {
  return { ok: false, error: { code: 'invalid-random-state', path, message } };
}

function state(value: number): RandomState {
  return Object.freeze({ algorithm: 'xorshift32-v1', value });
}

/** Deterministic gameplay randomness only; never use this generator for secrets. */
export function createRandomState(seed: number): RandomResult<RandomState> {
  if (!validSeed(seed)) return invalid('seed', 'Expected an integer seed from 1 to 4294967295');
  return { ok: true, value: state(seed) };
}

function next(value: number): number {
  value ^= value << 13;
  value ^= value >>> 17;
  value ^= value << 5;
  return value >>> 0;
}

/** Return a new explicit state. Rejected upper-bucket samples also advance that returned state. */
export function rollD20(random: RandomState): RandomResult<D20Roll> {
  if (typeof random !== 'object' || random === null || Array.isArray(random)) {
    return invalid('random', 'Expected an explicit random state');
  }
  for (const key of Object.keys(random)) {
    if (key !== 'algorithm' && key !== 'value') return invalid(`random.${key}`, 'Unknown random-state field');
  }
  if (random.algorithm !== 'xorshift32-v1') return invalid('random.algorithm', 'Unsupported random algorithm');
  if (!validSeed(random.value)) return invalid('random.value', 'Expected an integer state from 1 to 4294967295');
  let value = random.value;
  do {
    value = next(value);
  } while (value > D20_LIMIT);
  return { ok: true, value: Object.freeze({ roll: ((value - 1) % 20) + 1, random: state(value) }) };
}
