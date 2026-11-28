import { expect, test } from 'vitest';
import { prepareRestRecovery } from '../src/rest/restRecovery.js';
import type { RunResources } from '../src/integration/campaignBattle.js';
import { createCampaign } from '../src/campaign/campaignState.js';
import { createEncounterController } from '../src/application/encounters/encounterController.js';
import { createDispatcher } from '../src/application/events/dispatcher.js';
import type { EncounterCommands, EncounterEvents } from '../src/application/encounters/encounterController.js';
import type { CampaignDefinition } from '../src/campaign/campaignDefinition.js';

const resources: RunResources = [
  { sheetId: 'live', memberId: 'player', actorDefinitionId: 'actor', hp: 2, maxHp: 20, status: 'alive',
    uses: [{ abilityId: 'spell', maxUses: 3, remaining: 0 }, { abilityId: 'basic', maxUses: null, remaining: null }] },
  { sheetId: 'dead', memberId: 'other', actorDefinitionId: 'actor', hp: 0, maxHp: 20, status: 'dead',
    uses: [{ abilityId: 'spell', maxUses: 3, remaining: 1 }] },
];
const deaths = [{ sheetId: 'dead', memberId: 'other' }];

test('confirmed rest fully heals living sheets and uses without touching dead or unlimited resources', () => {
  const before = JSON.stringify(resources);
  const result = prepareRestRecovery(resources, deaths);
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(result.value[0]).toEqual({ ...resources[0], hp: 20,
    uses: [{ abilityId: 'spell', maxUses: 3, remaining: 3 }, { abilityId: 'basic', maxUses: null, remaining: null }] });
  expect(result.value[1]).toEqual(resources[1]);
  expect(JSON.stringify(resources)).toBe(before);
  expect(Object.isFrozen(result.value[0])).toBe(true);
});

const definition: CampaignDefinition = { schemaVersion: 1, id: 'rest-test', contentRevision: '1', entryStepId: 'battle',
  chapters: [{ id: 'chapter', title: 'Chapter', stages: [
    { id: 'before', title: 'Before', steps: [
      { id: 'battle', type: 'combat', encounterId: 'arena', routes: [{ id: 'to-rest', target: { kind: 'step', id: 'rest' } }] },
      { id: 'rest', type: 'rest', restId: 'camp', routes: [{ id: 'next-stage', target: { kind: 'step', id: 'after' } }] },
    ] },
    { id: 'after-stage', title: 'After', steps: [{ id: 'after', type: 'event', eventId: 'scene',
      routes: [{ id: 'end', target: { kind: 'end' } }] }] },
  ] }] };
const references = { encounters: new Set(['arena']), rests: new Set(['camp']), events: new Set(['scene']),
  scenes: new Set<string>(), specials: new Set<string>() };
function setup(registered = true, input = definition) {
  const made = createCampaign(input, references, { instanceId: 'run' });
  if (!made.ok) throw new Error(made.error.message);
  const campaign = made.value;
  const initial = campaign.startHandler.prepare({ schemaVersion: 1, id: 'battle', sessionId: 's', type: 'activity.start',
    target: { owner: 'campaign', instanceId: 'run', expectedRevision: 0 }, payload: { nodeId: 'battle' } });
  if (!initial.ok) throw new Error(initial.message);
  initial.commit();
  const closed = campaign.prepareResult({ instanceId: 'run', expectedRevision: 1,
    activityInstanceId: campaign.view().activeActivity!.id, method: 'victory', deaths });
  if (!closed.ok) throw new Error(closed.message);
  closed.commit();
  const controller = createEncounterController({ campaign, resources,
    rests: new Set(registered ? ['camp'] : []), roster: () => { throw new Error('Rest must not initialize combat'); } });
  const bus = createDispatcher<EncounterCommands, EncounterEvents>({ sessionId: 's', streamId: 'stream', onSubscriberError() {} });
  bus.registerHandler('activity.start', controller.startHandler);
  bus.registerHandler('rest.confirm', controller.restHandler);
  let id = 0;
  const send = (type: 'activity.start' | 'rest.confirm', payload: any, revision = campaign.view().revision) => bus.dispatch({
    schemaVersion: 1, id: `r-${++id}`, type, sessionId: 's',
    target: { owner: 'campaign', instanceId: 'run', expectedRevision: revision }, payload });
  return { campaign, controller, send, bus };
}

test('opening does nothing; confirmation commits recovery and next-stage progress once; restore never recovers again', async () => {
  const { campaign, controller, send } = setup();
  expect((await send('activity.start', { nodeId: 'rest' })).ok).toBe(true);
  expect(controller.resources()).toEqual(resources);
  expect(campaign.view().stageId).toBe('before');
  const activityInstanceId = campaign.view().activeActivity!.id;
  expect((await send('rest.confirm', { activityInstanceId })).ok).toBe(true);
  expect(controller.resources()[0]!.hp).toBe(20);
  expect(controller.resources()[0]!.uses[0]!.remaining).toBe(3);
  expect(controller.resources()[1]).toEqual(resources[1]);
  expect(campaign.view()).toMatchObject({ phase: 'ready', stageId: 'after-stage', availableStepId: 'after' });
  const before = JSON.stringify({ view: campaign.view(), resources: controller.resources() });
  expect((await send('rest.confirm', { activityInstanceId })).ok).toBe(false);
  expect(JSON.stringify({ view: campaign.view(), resources: controller.resources() })).toBe(before);
  const restored = createCampaign(definition, references, { instanceId: 'run', checkpoint: campaign.checkpoint() });
  expect(restored.ok).toBe(true);
  if (restored.ok) expect(restored.value.view()).toEqual(campaign.view());
});

test('wrong activity, unknown registry, malformed and stale confirmations preserve all state', async () => {
  for (const registered of [true, false]) {
    const { campaign, controller, send } = setup(registered);
    await send('activity.start', { nodeId: 'rest' });
    const before = JSON.stringify({ view: campaign.view(), resources: controller.resources() });
    for (const payload of [{}, { activityInstanceId: 'wrong' }, { activityInstanceId: campaign.view().activeActivity!.id, extra: true }]) {
      expect((await send('rest.confirm', payload)).ok).toBe(false);
      expect(JSON.stringify({ view: campaign.view(), resources: controller.resources() })).toBe(before);
    }
    expect((await send('rest.confirm', { activityInstanceId: campaign.view().activeActivity!.id }, 0)).ok).toBe(false);
    if (!registered) expect((await send('rest.confirm', { activityInstanceId: campaign.view().activeActivity!.id })).ok).toBe(false);
    expect(JSON.stringify({ view: campaign.view(), resources: controller.resources() })).toBe(before);
  }
});

test('disposal cannot partially apply a prepared recovery', async () => {
  const { campaign, controller, send } = setup();
  await send('activity.start', { nodeId: 'rest' });
  const prepared = controller.restHandler.prepare({ schemaVersion: 1, id: 'confirm', sessionId: 's', type: 'rest.confirm',
    target: { owner: 'campaign', instanceId: 'run', expectedRevision: campaign.view().revision },
    payload: { activityInstanceId: campaign.view().activeActivity!.id } });
  expect(prepared.ok).toBe(true);
  expect(controller.resources()).toEqual(resources);
  controller.dispose();
  if (prepared.ok) expect(() => prepared.commit()).toThrow();
  expect(controller.resources()).toEqual(resources);
  expect(campaign.view().phase).toBe('active');
});

test('a failing rest route rejects before resource or campaign publication', async () => {
  const input: CampaignDefinition = { ...definition, chapters: definition.chapters.map((chapter) => ({ ...chapter,
    stages: chapter.stages.map((stage) => ({ ...stage, steps: stage.steps.map((step) => step.type !== 'rest' ? step : {
      ...step, routes: [
        { id: 'throwing-route', when: () => { throw new Error('Route unavailable'); }, target: { kind: 'step' as const, id: 'after' } },
        ...step.routes,
      ],
    }) })),
  })) };
  const { campaign, controller, send } = setup(true, input);
  await send('activity.start', { nodeId: 'rest' });
  const before = JSON.stringify({ view: campaign.view(), resources: controller.resources() });
  expect(await send('rest.confirm', { activityInstanceId: campaign.view().activeActivity!.id })).toMatchObject({ ok: false, code: 'handler-failed' });
  expect(JSON.stringify({ view: campaign.view(), resources: controller.resources() })).toBe(before);
});

test('concurrent duplicate confirmations publish one consistent recovery to observers', async () => {
  const { campaign, controller, send, bus } = setup();
  await send('activity.start', { nodeId: 'rest' });
  const command = { schemaVersion: 1 as const, sessionId: 's', id: 'same-confirm', type: 'rest.confirm' as const,
    target: { owner: 'campaign', instanceId: 'run', expectedRevision: campaign.view().revision },
    payload: { activityInstanceId: campaign.view().activeActivity!.id } };
  let observed = 0;
  bus.subscribe('activity.completed', () => {
    observed++;
    expect(campaign.view().stageId).toBe('after-stage');
    expect(controller.resources()[0]!.hp).toBe(20);
    expect(controller.resources()[0]!.uses[0]!.remaining).toBe(3);
  });
  const results = await Promise.all([bus.dispatch(command), bus.dispatch(command), bus.dispatch({ ...command, id: 'other-confirm' })]);
  expect(results.map((result) => result.ok)).toEqual([true, false, false]);
  expect(results[1]).toMatchObject({ code: 'duplicate-command' });
  expect(results[2]).toMatchObject({ code: 'stale-revision' });
  expect(observed).toBe(1);
  expect(controller.resources()[1]).toEqual(resources[1]);
});

test('superseded prepared rest and invalid finite ledgers leave their inputs unchanged', async () => {
  for (const remaining of [-1, 4, null]) {
    const candidate = structuredClone(resources) as any;
    candidate[0].uses[0].remaining = remaining;
    const before = JSON.stringify(candidate);
    expect(prepareRestRecovery(candidate, deaths).ok).toBe(false);
    expect(JSON.stringify(candidate)).toBe(before);
  }
  const { campaign, controller, send } = setup();
  await send('activity.start', { nodeId: 'rest' });
  const prepared = controller.restHandler.prepare({ schemaVersion: 1, id: 'prepared', sessionId: 's', type: 'rest.confirm',
    target: { owner: 'campaign', instanceId: 'run', expectedRevision: campaign.view().revision },
    payload: { activityInstanceId: campaign.view().activeActivity!.id } });
  if (!prepared.ok) throw new Error(prepared.message);
  await send('rest.confirm', { activityInstanceId: campaign.view().activeActivity!.id });
  const before = JSON.stringify({ view: campaign.view(), resources: controller.resources() });
  expect(() => prepared.commit()).toThrow('Stale prepared rest confirmation');
  expect(JSON.stringify({ view: campaign.view(), resources: controller.resources() })).toBe(before);
});
