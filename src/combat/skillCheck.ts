import type { ConditionResult } from './conditionCombat.js';
import { rollD20, type RandomState } from './random.js';

/** Engine-side check: d20 + modifier against a caller-supplied DC. It knows no story or outcome. */
export interface SkillCheckRequest {
  readonly dc: number;
  readonly modifier: number;
  readonly random: RandomState;
}
export interface SkillCheckOutcome {
  readonly success: boolean;
  readonly roll: number;
  readonly total: number;
  readonly random: RandomState;
}

export function resolveSkillCheck(request: SkillCheckRequest): ConditionResult<SkillCheckOutcome> {
  if (!Number.isSafeInteger(request.dc) || request.dc < 1 || request.dc > 99) {
    return { ok: false, error: { code: 'invalid-check', path: 'dc', message: 'Expected a DC between 1 and 99' } };
  }
  if (!Number.isSafeInteger(request.modifier)) {
    return { ok: false, error: { code: 'invalid-check', path: 'modifier', message: 'Expected an integer modifier' } };
  }
  const rolled = rollD20(request.random);
  if (!rolled.ok) return rolled;
  const total = rolled.value.roll + request.modifier;
  return { ok: true, value: { success: total >= request.dc, roll: rolled.value.roll, total, random: rolled.value.random } };
}
