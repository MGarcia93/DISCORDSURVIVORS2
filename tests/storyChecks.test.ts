import { expect, test } from 'vitest';
import { storyCampaignFixture } from '../web/app/fixtures.js';

test('authored checks roll the shared d20 engine and change the outcome', async () => {
  const trap = new Set<string>();
  for (let index = 0; index < 24; index += 1) {
    const outcome = await storyCampaignFixture.loadChoiceOutcome!('c1.s2.step4.event',
      'c1.s2.step4.option.investigate', { seed: `trap-${index}` });
    expect(outcome).toBeDefined();
    expect(outcome!.scene.steps.length).toBeGreaterThan(0);
    trap.add(String(outcome!.effects?.cragmaw_trampa_resultado));
  }
  expect(trap.has('evitada')).toBe(true);
  expect(trap.has('activada')).toBe(true);

  const stealth = new Set<string>();
  for (let index = 0; index < 24; index += 1) {
    const outcome = await storyCampaignFixture.loadChoiceOutcome!('c1.s2.step5.before',
      'c1.s2.step5.option.hide', { seed: `stealth-${index}` });
    expect(outcome).toBeDefined();
    const result = String(outcome!.effects?.cragmaw_patrulla_resultado ?? 'caught');
    stealth.add(result);
    expect(outcome!.startsActivity).toBe(result !== 'eludida');
  }
  expect(stealth.has('eludida')).toBe(true);
  expect(stealth.has('caught')).toBe(true);
  const attack = await storyCampaignFixture.loadChoiceOutcome!('c1.s2.step5.before',
    'c1.s2.step5.option.attack', { seed: 'any' });
  expect(attack?.startsActivity).toBe(true);
  const trapInvestigate = await storyCampaignFixture.loadChoiceOutcome!('c1.s2.step4.event',
    'c1.s2.step4.option.investigate', { seed: 'any' });
  expect(trapInvestigate?.startsActivity).toBe(false);
});

test('the same seed produces the same check outcome', async () => {
  const first = await storyCampaignFixture.loadChoiceOutcome!('c1.s2.step4.event',
    'c1.s2.step4.option.investigate', { seed: 'same' });
  const second = await storyCampaignFixture.loadChoiceOutcome!('c1.s2.step4.event',
    'c1.s2.step4.option.investigate', { seed: 'same' });
  expect(second!.effects).toEqual(first!.effects);
  expect(second!.scene.steps.map((step) => (step.kind === 'line' ? step.text : step.id)))
    .toEqual(first!.scene.steps.map((step) => (step.kind === 'line' ? step.text : step.id)));
});

test('reads authored activity-result effects for the combat hook', async () => {
  expect(await storyCampaignFixture.loadActivityEffects!('c1.s2.step2'))
    .toEqual({ cragmaw_centinelas_derrotados: true });
});
