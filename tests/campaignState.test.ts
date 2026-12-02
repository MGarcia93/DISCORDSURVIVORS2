import { expect, test } from 'vitest';
import { createCampaign } from '../src/campaign/campaignState.js';
import type { ActivityResultRequest, CampaignChoiceRequest, CampaignCommands, CampaignEvents } from '../src/campaign/campaignState.js';
import { createDispatcher } from '../src/application/events/dispatcher.js';
import type { Command, Fact } from '../src/application/events/dispatcher.js';
import type { CampaignDefinition, CampaignReferences } from '../src/campaign/campaignDefinition.js';

const references: CampaignReferences = { encounters: new Set(['arena']), events: new Set(['scene']),
  rests: new Set(), specials: new Set(), scenes: new Set() };
function definition(prefix = 'fixture'): CampaignDefinition {
  return { schemaVersion: 1, id: prefix, contentRevision: '1', entryStepId: `${prefix}.entry`, chapters: [{
    id: `${prefix}.chapter`, title: 'Development chapter', stages: [
      { id: `${prefix}.opening`, title: 'Opening', steps: [{ id: `${prefix}.entry`, type: 'event', eventId: 'scene', routes: [
        { id: `${prefix}.choose-right`, when: (context) => context.flags.route === 'right', target: { kind: 'step', id: `${prefix}.right` } },
        { id: `${prefix}.choose-left`, target: { kind: 'step', id: `${prefix}.left` } },
      ] }] },
      { id: `${prefix}.left-stage`, title: 'Left route', steps: [{ id: `${prefix}.left`, type: 'combat', encounterId: 'arena',
        routes: [{ id: `${prefix}.left-end`, target: { kind: 'end' } }] }] },
      { id: `${prefix}.right-stage`, title: 'Right route', steps: [{ id: `${prefix}.right`, type: 'combat', encounterId: 'arena',
        routes: [{ id: `${prefix}.right-end`, target: { kind: 'end' } }] }] },
    ],
  }] };
}
function setup(input = definition()) {
  const result = createCampaign(input, references, { instanceId: 'run1' });
  if (!result.ok) throw new Error(result.error.message);
  const campaign = result.value;
  type Commands = CampaignCommands & {
    'fixture.result': Omit<ActivityResultRequest, 'instanceId' | 'expectedRevision'>;
    'fixture.choice': Omit<CampaignChoiceRequest, 'instanceId' | 'expectedRevision'>;
  };
  const bus = createDispatcher<Commands, CampaignEvents>({ sessionId: 'session1', streamId: 'stream1',
    onSubscriberError: () => {} });
  bus.registerHandler('activity.start', campaign.startHandler);
  bus.registerHandler('fixture.result', { owner: 'campaign', currentRevision: campaign.startHandler.currentRevision,
    prepare: (command) => campaign.prepareResult({ ...command.payload, instanceId: command.target.instanceId,
      expectedRevision: command.target.expectedRevision }) });
  bus.registerHandler('fixture.choice', { owner: 'campaign', currentRevision: campaign.startHandler.currentRevision,
    prepare: (command) => campaign.prepareChoice({ ...command.payload, instanceId: command.target.instanceId,
      expectedRevision: command.target.expectedRevision }) });
  let counter = 0;
  const send = <K extends keyof Commands>(type: K, payload: Commands[K], revision = campaign.view().revision) => bus.dispatch({
    schemaVersion: 1, id: `request${++counter}`, type, sessionId: 'session1',
    target: { owner: 'campaign', instanceId: 'run1', expectedRevision: revision }, payload,
  } as Command<Commands>);
  const facts: Fact<CampaignEvents>[] = [];
  const names: (keyof CampaignEvents)[] = ['activity.started', 'activity.completed', 'stage.entered', 'stage.completed',
    'campaign.completed', 'campaign.defeated', 'dialogue.requested', 'choice.resolved', 'sheet.died'];
  for (const name of names) bus.subscribe(name, (fact) => { facts.push(fact); });
  const finish = (method: ActivityResultRequest['method'], deaths?: ActivityResultRequest['deaths']) => send('fixture.result', {
    activityInstanceId: campaign.view().activeActivity!.id, method, ...(deaths ? { deaths } : {}),
  });
  return { campaign, bus, send, facts, finish };
}

test('follows a linear fallback, returns to ready without autostart, and completes the final stage/campaign', async () => {
  const { campaign, send, finish, facts } = setup();
  expect(campaign.view()).toMatchObject({ phase: 'ready', availableStepId: 'fixture.entry', revision: 0 });
  expect((await send('activity.start', { nodeId: 'fixture.entry' })).ok).toBe(true);
  expect(campaign.view().activeActivity).toMatchObject({ id: 'run1.activity.1', nodeId: 'fixture.entry', kind: 'event' });
  expect((await finish('completed')).ok).toBe(true);
  expect(campaign.view()).toMatchObject({ phase: 'ready', availableStepId: 'fixture.left', activeActivity: null });
  expect(campaign.view().nodes['fixture.entry']).toBe('resolved');
  expect(campaign.view().nodes['fixture.right']).toBe('skipped');
  expect(facts.filter((fact) => fact.type === 'activity.started')).toHaveLength(1);
  await send('activity.start', { nodeId: 'fixture.left' });
  expect((await finish('victory')).ok).toBe(true);
  expect(campaign.view()).toMatchObject({ phase: 'completed', availableStepId: null, activeActivity: null });
  expect(campaign.view().completedStageIds).toEqual(['fixture.opening', 'fixture.left-stage']);
  expect(facts.filter((fact) => fact.type === 'campaign.completed')).toHaveLength(1);
});

test('commits a choice before selecting its route; negotiated combat resolves a node rather than skipping it', async () => {
  const { campaign, send, finish } = setup();
  await send('activity.start', { nodeId: 'fixture.entry' });
  expect((await send('fixture.choice', { choiceId: 'route-prompt', optionId: 'right', flags: { route: 'right' } })).ok).toBe(true);
  await finish('completed');
  expect(campaign.view().nodes['fixture.left']).toBe('skipped');
  expect(campaign.view().nodes['fixture.right']).toBe('available');
  await send('activity.start', { nodeId: 'fixture.right' });
  await finish('negotiated');
  expect(campaign.view().resolutions).toContainEqual({ stepId: 'fixture.right', method: 'negotiated' });
  expect(campaign.view().nodes['fixture.right']).toBe('resolved');
});

test('defeat terminates the run, requests future dialogue once, and never marks victory or offers retry', async () => {
  const { campaign, send, finish, facts } = setup();
  await send('activity.start', { nodeId: 'fixture.entry' });
  await finish('completed');
  await send('activity.start', { nodeId: 'fixture.left' });
  const id = campaign.view().activeActivity!.id;
  expect((await finish('defeat', [{ memberId: 'member1', sheetId: 'sheet1', encounterId: 'encounter1' }])).ok).toBe(true);
  expect(campaign.view()).toMatchObject({ phase: 'defeated', activeActivity: null, availableStepId: null,
    pendingDialogue: { reason: 'defeat', activityInstanceId: id } });
  expect(campaign.view().nodes['fixture.left']).toBe('failed');
  expect(campaign.view().resolutions).not.toContainEqual({ stepId: 'fixture.left', method: 'victory' });
  expect(campaign.view().deaths).toEqual([{ memberId: 'member1', sheetId: 'sheet1', encounterId: 'encounter1' }]);
  expect(facts.filter((fact) => fact.type === 'dialogue.requested')).toHaveLength(1);
  expect(facts.some((fact) => fact.type === 'campaign.completed')).toBe(false);
  const before = JSON.stringify(campaign.view());
  expect((await send('activity.start', { nodeId: 'fixture.left' })).ok).toBe(false);
  expect((await send('fixture.result', { activityInstanceId: id, method: 'defeat' })).ok).toBe(false);
  expect(JSON.stringify(campaign.view())).toBe(before);
});

test('ordinary victory never invents deaths, and zero HP is not inferred by campaign state', async () => {
  const { campaign, send, finish } = setup();
  await send('activity.start', { nodeId: 'fixture.entry' }); await finish('completed');
  await send('activity.start', { nodeId: 'fixture.left' }); await finish('victory');
  expect(campaign.view().deaths).toEqual([]);
});

test('rejects stale/duplicate completion, invalid type/result, and locked-node starts without mutation', async () => {
  const { campaign, send, finish } = setup();
  const initial = JSON.stringify(campaign.view());
  expect((await send('activity.start', { nodeId: 'fixture.right' })).ok).toBe(false);
  expect(JSON.stringify(campaign.view())).toBe(initial);
  await send('activity.start', { nodeId: 'fixture.entry' });
  const id = campaign.view().activeActivity!.id;
  const active = JSON.stringify(campaign.view());
  expect((await send('activity.start', { nodeId: 'fixture.entry' })).ok).toBe(false);
  expect((await finish('victory')).ok).toBe(false);
  expect((await send('fixture.result', { activityInstanceId: 'old', method: 'completed' })).ok).toBe(false);
  expect((await send('fixture.result', { activityInstanceId: id, method: 'completed' }, 0)).ok).toBe(false);
  expect(JSON.stringify(campaign.view())).toBe(active);
  await finish('completed');
  const completed = JSON.stringify(campaign.view());
  expect((await send('fixture.result', { activityInstanceId: id, method: 'completed' })).ok).toBe(false);
  expect(JSON.stringify(campaign.view())).toBe(completed);
});

test('rejects repeated choices and malformed flags atomically', async () => {
  const { campaign, send } = setup();
  await send('activity.start', { nodeId: 'fixture.entry' });
  await send('fixture.choice', { choiceId: 'prompt', optionId: 'one', flags: { valid: true } });
  const before = JSON.stringify(campaign.view());
  expect((await send('fixture.choice', { choiceId: 'prompt', optionId: 'two', flags: { valid: false } })).ok).toBe(false);
  expect((await send('fixture.choice', { choiceId: 'other', optionId: 'one', flags: { invalid: Infinity } })).ok).toBe(false);
  expect(JSON.stringify(campaign.view())).toBe(before);
});

test('failed/invalid route predicates reject completion without partial progress', async () => {
  for (const when of [() => { throw new Error('bad predicate'); }, (() => 'yes') as unknown as () => boolean]) {
    const input = definition();
    const chapter = input.chapters[0]!; const stage = chapter.stages[0]!; const step = stage.steps[0]!;
    const altered = { ...input, chapters: [{ ...chapter, stages: [{ ...stage, steps: [{ ...step,
      routes: [{ ...step.routes[0]!, when }, step.routes[1]!],
    }] }, ...chapter.stages.slice(1)] }] };
    const { campaign, send, finish } = setup(altered);
    await send('activity.start', { nodeId: 'fixture.entry' });
    const before = JSON.stringify(campaign.view());
    expect((await finish('completed')).ok).toBe(false);
    expect(JSON.stringify(campaign.view())).toBe(before);
  }
});

test('the same owner handles two replacement fixtures without chapter imports or mutable view aliases', async () => {
  for (const prefix of ['first', 'second']) {
    const { campaign, send, finish } = setup(definition(prefix));
    const before = campaign.view();
    expect(Object.isFrozen(before.nodes)).toBe(true);
    expect(Object.isFrozen(before.deaths)).toBe(true);
    await send('activity.start', { nodeId: `${prefix}.entry` }); await finish('completed');
    expect(before.revision).toBe(0);
    expect(campaign.view().availableStepId).toBe(`${prefix}.left`);
  }
});

test('creation reuses definition validation rather than accepting invalid campaign data', () => {
  expect(createCampaign({}, references, { instanceId: 'run1' }).ok).toBe(false);
  expect(createCampaign(definition(), references, { instanceId: '' }).ok).toBe(false);
});

test('routes observe newly confirmed deaths while dead members remain valid narrative identities', async () => {
  const input = definition();
  const chapter = input.chapters[0]!;
  const battle = chapter.stages[1]!.steps[0]!;
  const altered: CampaignDefinition = { ...input, chapters: [{ ...chapter, stages: [
    chapter.stages[0]!, { ...chapter.stages[1]!, steps: [{ ...battle, routes: [
      { id: 'after-death', when: (context) => context.deadSheetIds?.includes('sheet1') === true,
        target: { kind: 'step', id: 'fixture.right' } },
      { id: 'without-death', target: { kind: 'end' } },
    ] }] }, chapter.stages[2]!,
  ] }] };
  const { campaign, send, finish, facts } = setup(altered);
  await send('activity.start', { nodeId: 'fixture.entry' }); await finish('completed');
  await send('activity.start', { nodeId: 'fixture.left' });
  await finish('victory', [{ memberId: 'member1', sheetId: 'sheet1', encounterId: 'encounter1' }]);
  expect(campaign.view().availableStepId).toBe('fixture.right');
  await send('activity.start', { nodeId: 'fixture.right' });
  expect((await send('fixture.choice', { choiceId: 'member1-scene', optionId: 'speak' })).ok).toBe(true);
  await finish('negotiated', [{ memberId: 'member1', sheetId: 'sheet1', encounterId: 'encounter1' }]);
  expect(campaign.view().deaths).toHaveLength(1);
  expect(facts.filter((fact) => fact.type === 'sheet.died')).toHaveLength(1);
});

test('rejects conflicting confirmed death identities without partial effects', async () => {
  const { campaign, send, finish } = setup();
  await send('activity.start', { nodeId: 'fixture.entry' }); await finish('completed');
  await send('activity.start', { nodeId: 'fixture.left' });
  const before = JSON.stringify(campaign.view());
  expect((await finish('victory', [{ memberId: 'member1', sheetId: 'sheet1' },
    { memberId: 'other', sheetId: 'sheet1' }])).ok).toBe(false);
  expect(JSON.stringify(campaign.view())).toBe(before);
});

test('campaign state is committed before observers, and observer failures cannot change its route', async () => {
  const { campaign, bus, send, finish } = setup();
  const observed: unknown[] = [];
  bus.subscribe('stage.entered', () => { throw new Error('renderer failed'); });
  bus.subscribe('activity.completed', () => {
    observed.push({ phase: campaign.view().phase, next: campaign.view().availableStepId });
  });
  await send('activity.start', { nodeId: 'fixture.entry' });
  expect((await finish('completed')).ok).toBe(true);
  expect(observed).toEqual([{ phase: 'ready', next: 'fixture.left' }]);
  expect(campaign.view().availableStepId).toBe('fixture.left');
});

async function campaignWithPriorDeath() {
  const input = definition(); const chapter = input.chapters[0]!;
  const stage = chapter.stages[1]!; const step = stage.steps[0]!;
  const h = setup({ ...input, chapters: [{ ...chapter, stages: [chapter.stages[0]!, { ...stage, steps: [{ ...step,
    routes: [{ id: 'continue-after-death', target: { kind: 'step', id: 'fixture.right' } }],
  }] }, chapter.stages[2]!] }] });
  await h.send('activity.start', { nodeId: 'fixture.entry' }); await h.finish('completed');
  await h.send('activity.start', { nodeId: 'fixture.left' });
  await h.finish('victory', [{ memberId: 'member1', sheetId: 'sheet1', encounterId: 'first' }]);
  await h.send('activity.start', { nodeId: 'fixture.right' });
  return h;
}

test.each(['same', 'omitted'])('repeated %s provenance preserves the death without duplicating facts', async (mode) => {
  const h = await campaignWithPriorDeath();
  const deaths = h.campaign.view().deaths;
  expect((await h.finish('victory', [{ memberId: 'member1', sheetId: 'sheet1',
    ...(mode === 'same' ? { encounterId: 'first' } : {}) }])).ok).toBe(true);
  expect(h.campaign.view().deaths).toEqual(deaths);
  expect(h.facts.filter((fact) => fact.type === 'sheet.died')).toHaveLength(1);
});

test.each(['member', 'encounter', 'mixed-batch'])('conflicting %s rejects the whole death batch without state or facts', async (mode) => {
  const h = await campaignWithPriorDeath();
  const before = JSON.stringify({ state: h.campaign.view(), facts: h.facts });
  const conflict = { memberId: mode === 'member' ? 'other' : 'member1', sheetId: 'sheet1',
    encounterId: mode === 'member' ? 'first' : 'different' };
  const deaths = mode === 'mixed-batch' ? [{ memberId: 'member2', sheetId: 'sheet2', encounterId: 'current' }, conflict] : [conflict];
  expect((await h.finish('victory', deaths)).ok).toBe(false);
  expect(JSON.stringify({ state: h.campaign.view(), facts: h.facts })).toBe(before);
});

test('records an escaped combat result, routes on the method, and stays loadable', async () => {
  const base = definition('escape');
  const withMethodRoute: CampaignDefinition = { ...base, chapters: base.chapters.map((chapter) => ({ ...chapter,
    stages: chapter.stages.map((stage) => ({ ...stage, steps: stage.steps.map((step) => step.id === 'escape.left'
      ? { ...step, routes: [
        { id: 'escape.left-escaped', when: (context) => context.method === 'escaped', target: { kind: 'step', id: 'escape.right' } },
        { id: 'escape.left-end', target: { kind: 'end' } },
      ] }
      : step) })) })) };
  const { campaign, send, finish } = setup(withMethodRoute);
  expect((await send('activity.start', { nodeId: 'escape.entry' })).ok).toBe(true);
  expect((await finish('escaped')).ok).toBe(false);
  expect((await finish('completed')).ok).toBe(true);
  expect((await send('activity.start', { nodeId: 'escape.left' })).ok).toBe(true);
  expect((await finish('escaped')).ok).toBe(true);
  expect(campaign.view().resolutions.at(-1)).toEqual({ stepId: 'escape.left', method: 'escaped' });
  expect(campaign.view()).toMatchObject({ phase: 'ready', availableStepId: 'escape.right' });
  const restored = createCampaign(withMethodRoute, references, { instanceId: 'run1', checkpoint: campaign.checkpoint() });
  expect(restored.ok).toBe(true);
});

test('resolves a battle setup patch from authored state when the activity starts', async () => {
  const base = definition('rules');
  const withRules: CampaignDefinition = { ...base, chapters: base.chapters.map((chapter) => ({ ...chapter,
    stages: chapter.stages.map((stage) => ({ ...stage, steps: stage.steps.map((step) => step.id === 'rules.right'
      ? { ...step, encounterRules: [
        { id: 'rules.block', when: (context) => context.flags.route === 'right',
          setup: { deadline: { afterTurns: 5, onExpire: { escape: 'arena-boss' } } } },
        { id: 'rules.override', when: (context) => context.flags.route === 'right', setup: { deadlineBlocked: true } },
      ] }
      : step) })) })) };
  const { campaign, send, finish } = setup(withRules);
  await send('activity.start', { nodeId: 'rules.entry' });
  await send('fixture.choice', { choiceId: 'route-prompt', optionId: 'right', flags: { route: 'right' } });
  await finish('completed');
  await send('activity.start', { nodeId: 'rules.right' });
  expect(campaign.view().activeActivity).toMatchObject({ nodeId: 'rules.right', encounterSetup: {
    deadline: { afterTurns: 5, onExpire: { escape: 'arena-boss' } }, deadlineBlocked: true } });
});

test('omits the battle setup patch when no rule matches', async () => {
  const base = definition('rules');
  const withRules: CampaignDefinition = { ...base, chapters: base.chapters.map((chapter) => ({ ...chapter,
    stages: chapter.stages.map((stage) => ({ ...stage, steps: stage.steps.map((step) => step.id === 'rules.left'
      ? { ...step, encounterRules: [{ id: 'rules.block', when: (context) => context.flags.route === 'right', setup: { deadlineBlocked: true } }] }
      : step) })) })) };
  const { campaign, send, finish } = setup(withRules);
  await send('activity.start', { nodeId: 'rules.entry' });
  await finish('completed');
  await send('activity.start', { nodeId: 'rules.left' });
  expect(campaign.view().activeActivity).not.toHaveProperty('encounterSetup');
});

test('rejects an activity start when a setup rule predicate fails, leaving state untouched', async () => {
  const base = definition('rules');
  const withRules: CampaignDefinition = { ...base, chapters: base.chapters.map((chapter) => ({ ...chapter,
    stages: chapter.stages.map((stage) => ({ ...stage, steps: stage.steps.map((step) => step.id === 'rules.left'
      ? { ...step, encounterRules: [{ id: 'rules.broken', when: () => { throw new Error('boom'); }, setup: { deadlineBlocked: true } }] }
      : step) })) })) };
  const { campaign, send, finish } = setup(withRules);
  await send('activity.start', { nodeId: 'rules.entry' });
  await finish('completed');
  const before = JSON.stringify(campaign.view());
  expect((await send('activity.start', { nodeId: 'rules.left' })).ok).toBe(false);
  expect(JSON.stringify(campaign.view())).toBe(before);
});
