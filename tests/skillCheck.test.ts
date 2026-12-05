import { expect, test } from 'vitest';
import { createRandomState } from '../src/combat/random.js';
import { resolveSkillCheck } from '../src/combat/skillCheck.js';

function random(seed: number) {
  const created = createRandomState(seed);
  if (!created.ok) throw new Error(created.error.message);
  return created.value;
}

test('resolves d20 + modifier against the supplied DC', () => {
  const rolled = resolveSkillCheck({ dc: 10, modifier: 3, random: random(7) });
  expect(rolled.ok).toBe(true);
  if (!rolled.ok) return;
  expect(rolled.value.roll).toBeGreaterThanOrEqual(1);
  expect(rolled.value.roll).toBeLessThanOrEqual(20);
  expect(rolled.value.total).toBe(rolled.value.roll + 3);
  expect(rolled.value.success).toBe(rolled.value.total >= 10);
});

test('reports failure when the total is below the DC and is deterministic', () => {
  const first = resolveSkillCheck({ dc: 40, modifier: 0, random: random(11) });
  const second = resolveSkillCheck({ dc: 40, modifier: 0, random: random(11) });
  expect(first.ok && second.ok).toBe(true);
  if (!first.ok || !second.ok) return;
  expect(first.value.success).toBe(false);
  expect(first.value.roll).toBe(second.value.roll);
});

test('rejects impossible DCs and non-integer modifiers', () => {
  expect(resolveSkillCheck({ dc: 0, modifier: 0, random: random(1) }).ok).toBe(false);
  expect(resolveSkillCheck({ dc: 100, modifier: 0, random: random(1) }).ok).toBe(false);
  expect(resolveSkillCheck({ dc: 10, modifier: 1.5, random: random(1) }).ok).toBe(false);
});
