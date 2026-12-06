import { expect, test } from 'vitest';
import { storyCampaignFixture } from '../web/app/fixtures.js';
import { validateNarrativeScene } from '../src/narrative/narrativeScene.js';
import { createNarrativeSession } from '../src/narrative/narrativeSession.js';

test('renders authored choices as the final scene step and catalogs their options', async () => {
  const scene = await storyCampaignFixture.loadScene!('c1.s2.step5.before');
  expect(validateNarrativeScene(scene).ok).toBe(true);
  const choice = scene.steps.at(-1);
  expect(choice?.kind).toBe('choice');
  if (choice?.kind !== 'choice') return;
  expect(choice.choiceId).toBe('c1.s2.step5.choice.patrol');
  expect(choice.options.map((option) => option.label)).toEqual([
    'Atacar', 'Ocultarse y dejar pasar la patrulla',
  ]);
  expect(storyCampaignFixture.choices?.[choice.choiceId]).toEqual(choice.options.map((option) => option.id));

  const opened = createNarrativeSession(scene, { flags: {}, actors: {}, members: {}, inventory: {},
    history: [], results: {}, consumed: [] });
  expect(opened.ok).toBe(true);
  if (!opened.ok) return;
  const session = opened.value;
  for (let guard = 0; guard < 100 && session.view().phase === 'active'; guard += 1) {
    const advanced = session.advance();
    if (!advanced.ok) throw new Error(advanced.message);
  }
  expect(session.view().phase).toBe('awaiting-choice');
  const prepared = session.prepareChoice('c1.s2.step5.option.attack');
  expect(prepared.ok).toBe(true);
  if (!prepared.ok) return;
  expect(prepared.value.proposal.choiceId).toBe('c1.s2.step5.choice.patrol');
  prepared.value.commit();
});

test('renders authored conditional branches instead of dropping them', async () => {
  const scene = await storyCampaignFixture.loadScene!('c1.s3.step4.before');
  expect(validateNarrativeScene(scene).ok).toBe(true);
  expect(scene.steps.some((step) => step.kind === 'line' && step.when !== undefined)).toBe(true);
});

test('collects authored setFlag effects for scenes and choice options', async () => {
  expect(await storyCampaignFixture.loadSceneEffects!('c1.s2.step1.event'))
    .toEqual({ cragmaw_sendero_descubierto: true });
  const options = await storyCampaignFixture.loadOptionEffects!('c1.s2.step4.event');
  expect(options['c1.s2.step4.option.advance']).toEqual({ cragmaw_trampa_resultado: 'activada' });
});

test('the c3 route choice writes the authored c3.route flag', async () => {
  const options = await storyCampaignFixture.loadOptionEffects!('c3.s2.step7.before');
  expect(options['c3.s2.step7.option.thundertree']).toEqual({ 'c3.route': 'thundertree' });
  expect(options['c3.s2.step7.option.wyvern-tor']).toEqual({ 'c3.route': 'wyvern-tor' });
});

test('builds the follow-up scene for a chosen option', async () => {
  const advance = await storyCampaignFixture.loadChoiceOutcome!('c1.s2.step4.event', 'c1.s2.step4.option.advance');
  expect(advance).toBeDefined();
  expect(advance!.scene.steps.length).toBeGreaterThan(0);
  expect(advance!.effects).toEqual({ cragmaw_trampa_resultado: 'activada' });
  expect(validateNarrativeScene(advance!.scene).ok).toBe(true);
  const hide = await storyCampaignFixture.loadChoiceOutcome!('c1.s2.step5.before', 'c1.s2.step5.option.hide');
  expect(hide).toBeDefined();
  expect(hide!.scene.steps.length).toBeGreaterThan(0);
  expect(validateNarrativeScene(hide!.scene).ok).toBe(true);
  expect(await storyCampaignFixture.loadChoiceOutcome!('c1.s2.step4.event', 'missing')).toBeUndefined();
});

test('c3.s2 after-combat scene presents the authored route choice', async () => {
  const scene = await storyCampaignFixture.loadScene!('c3.s2.step7.after');
  const choice = scene.steps.find((step) => step.kind === 'choice');
  expect(choice?.kind === 'choice' && choice.choiceId).toBe('c3.s2.step7.choice.stage3');
  const ids = choice?.kind === 'choice' ? choice.options.map((option) => option.id) : [];
  expect(ids).toContain('c3.s2.step7.option.thundertree');
  expect(ids).toContain('c3.s2.step7.option.wyvern-tor');
});

test('a successful check surfaces the authored nested choice', async () => {
  let found = false;
  for (let index = 0; index < 60 && !found; index += 1) {
    const outcome = await storyCampaignFixture.loadChoiceOutcome!('c1.s3.step3.event',
      'c1.s3.step3.option.negotiate', { seed: `nested-${index}` });
    const choice = outcome?.scene.steps.find((step) => step.kind === 'choice');
    if (choice?.kind === 'choice') {
      expect(choice.choiceId).toBe('c1.s3.step3.choice.trade');
      expect(choice.options.map((option) => option.id)).toContain('c1.s3.step3.option.accept');
      found = true;
    }
  }
  expect(found).toBe(true);
});

test('c3.s2.step3 surfaces the guards choice after the kennel', async () => {
  const before = await storyCampaignFixture.loadScene!('c3.s2.step3.before');
  const dogs = before.steps.find((step) => step.kind === 'choice');
  expect(dogs?.kind === 'choice' && dogs.choiceId).toBe('c3.s2.step3.choice.dogs');
  for (const option of ['c3.s2.step3.option.calm', 'c3.s2.step3.option.ignore']) {
    const outcome = await storyCampaignFixture.loadChoiceOutcome!('c3.s2.step3.before', option, { seed: 'guards' });
    const guards = outcome?.scene.steps.find((step) => step.kind === 'choice');
    expect(guards?.kind === 'choice' && guards.choiceId).toBe('c3.s2.step3.choice.guards');
  }
});

function contextWith(flags: Record<string, string>) {
  return { flags, actors: {}, members: {}, inventory: {}, history: [], results: {}, consumed: [] } as const;
}

function choiceOf(session: ReturnType<typeof createNarrativeSession>) {
  if (!session.ok) throw new Error(session.message);
  let view = session.value.view();
  for (let guard = 0; guard < 200 && view.phase === 'active'; guard += 1) {
    const advanced = session.value.advance();
    if (!advanced.ok) throw new Error(advanced.message);
    view = advanced.value;
  }
  return view;
}

test('c3.s2.step2 skips the route choice that does not match the entry', async () => {
  const scene = await storyCampaignFixture.loadScene!('c3.s2.step2.before');
  const messengers = choiceOf(createNarrativeSession(scene, contextWith({ castillo_entrada: 'mensajeros' })));
  expect(messengers.phase).toBe('awaiting-choice');
  expect(messengers.choice?.choiceId).toBe('c3.s2.step2.choice.escort');
  const depot = choiceOf(createNarrativeSession(scene, contextWith({ castillo_entrada: 'deposito' })));
  expect(depot.phase).toBe('awaiting-choice');
  expect(depot.choice?.choiceId).toBe('c3.s2.step2.choice.depot');
});
