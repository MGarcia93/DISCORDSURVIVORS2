import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { activityScreen, resultMessage } from '../web/app/flow.js';
import { appFixtures } from '../web/app/fixtures.js';
import { createCampaign } from '../src/campaign/campaignState.js';
import type { CampaignCommands, CampaignOwner } from '../src/campaign/campaignState.js';
import { validateNarrativeScene } from '../src/narrative/narrativeScene.js';
import { createNarrativePlayer } from '../src/narrative/narrativeSession.js';
import type { Command } from '../src/application/events/dispatcher.js';

const fixture = appFixtures[0]!;

function owner(which = fixture): CampaignOwner {
  const created = createCampaign(which.definition, which.references, { instanceId: `${which.id}-probe` });
  if (!created.ok) throw new Error(created.error.message);
  return created.value;
}
function start(campaign: CampaignOwner, nodeId: string) {
  const view = campaign.view();
  const command: Command<CampaignCommands> = { schemaVersion: 1, id: `probe-${nodeId}`, type: 'activity.start',
    sessionId: 'probe', target: { owner: 'campaign', instanceId: view.instanceId, expectedRevision: view.revision },
    payload: { nodeId } };
  return campaign.startHandler.prepare(command);
}

describe('independent S16/T15 routing probes', () => {
  test('every step kind routes deterministically; unknown kinds stay unimplemented', () => {
    expect(['event', 'combat', 'boss', 'rest', 'special'].map((kind) => activityScreen(kind as never)))
      .toEqual(['dialogue', 'battle', 'battle', 'rest', null]);
    expect(activityScreen('nonsense' as never)).toBeNull();
    expect(activityScreen(undefined as never)).toBeNull();
    expect(activityScreen(null as never)).toBeNull();
  });

  test('result precedence: defeat first, then completion, then victory', () => {
    expect(resultMessage('defeated', 'defeat')).toEqual({ title: 'Defeat', detail: 'Run ended — the defeat dialogue is not authored yet.' });
    expect(resultMessage('defeated', null).title).toBe('Defeat');
    expect(resultMessage('completed', 'defeat').title).toBe('Defeat');
    expect(resultMessage('ready', 'defeat').title).toBe('Defeat');
    expect(resultMessage('completed', 'victory').title).toBe('Campaign complete');
    expect(resultMessage('completed', null).title).toBe('Campaign complete');
    expect(resultMessage('ready', 'victory').title).toBe('Victory');
    expect(resultMessage('ready', 'escaped').title).toBe('Escaped');
    expect(resultMessage('completed', 'escaped').title).toBe('Campaign complete');
    expect(resultMessage('ready', 'ongoing').title).toBe('Result');
    expect(resultMessage('ready', null).title).toBe('Result');
  });

  test('both fixtures validate, differ only in content, and never reference real chapters', () => {
    const shapes = appFixtures.map((entry) => {
      const created = createCampaign(entry.definition, entry.references, { instanceId: `${entry.id}-x` });
      expect(created.ok).toBe(true);
      const steps = entry.definition.chapters.flatMap((c) => c.stages.flatMap((s) => s.steps));
      return steps.map((step) => ({ type: step.type, payloadKind: step.type === 'event' ? 'event' : step.type === 'combat' ? step.encounterId : '?',
        targets: step.routes.map((route) => route.target.kind) }));
    });
    expect(shapes[0]).toEqual(shapes[1]);
    expect(shapes[0]!.map((row) => row.type)).toEqual(['event', 'combat', 'event']);
    expect(new Set(appFixtures.map((entry) => entry.definition.id)).size).toBe(2);
    const serialized = JSON.stringify(appFixtures.map((entry) => ({ id: entry.id,
      steps: entry.definition.chapters.flatMap((c) => c.stages.flatMap((s) => s.steps.map((x) => x.id))) })));
    expect(serialized).not.toMatch(/phandalin|klarg|goblin|cragmaw|iarno|sildar/i);
    for (const entry of appFixtures) {
      for (const scene of Object.values(entry.scenes)) {
        expect(validateNarrativeScene(scene)).toMatchObject({ ok: true });
      }
      const debrief = entry.scenes[`${entry.id}.scene.debrief`]!;
      expect(debrief.steps.some((step) => step.kind === 'choice')).toBe(false);
    }
  });

  test('the debrief reacts only to the committed route flag; no choice, unconditional fallback last', () => {
    for (const entry of appFixtures) {
      const debrief = entry.scenes[`${entry.id}.scene.debrief`]!;
      const variant = debrief.steps.find((step) => step.kind === 'variant');
      if (variant?.kind !== 'variant') throw new Error('missing variant');
      expect(variant.variants.at(-1)!.when).toBeUndefined();
      expect(variant.variants[0]!.when!({ ...entry.context, flags: { route: 'ridge' } })).toBe(true);
      expect(variant.variants[0]!.when!({ ...entry.context, flags: { route: 'road' } })).toBe(false);
      expect(variant.variants[0]!.when!({ ...entry.context, flags: {} })).toBe(false);
    }
  });

  test('shell modules import no authored chapter or canonical story module', () => {
    const sources = ['web/app/app.ts', 'web/app/shell.ts', 'web/app/flow.ts', 'web/app/menuScreen.ts',
      'web/app/fixtures.ts', 'web/shell.ts', 'web/shell.html'].map((path) => readFileSync(path, 'utf8')).join('\n');
    expect(sources).not.toMatch(/context\/histories|chapters\/|src\/story\/campaign/);
  });
});

describe('independent choice coordination probes', () => {
  function openAtChoice() {
    const campaign = owner();
    const started = start(campaign, `${fixture.id}.briefing`);
    if (!started.ok) throw new Error(started.message);
    started.commit();
    const player = createNarrativePlayer();
    const activity = campaign.view().activeActivity!;
    const scene = fixture.scenes[activity.definitionId]!;
    const opened = player.open(scene, { ...fixture.context, flags: campaign.view().flags });
    if (!opened.ok) throw new Error(opened.message);
    const session = opened.value;
    expect(session.advance().ok).toBe(true);
    expect(session.advance().ok).toBe(true);
    expect(session.view().phase).toBe('awaiting-choice');
    return { campaign, session };
  }

  test('an option the campaign cannot accept leaves campaign and cursor unchanged', () => {
    const { campaign, session } = openAtChoice();
    const before = campaign.view();
    expect(session.prepareChoice('ridge')).toMatchObject({ ok: false, code: 'ineligible' });
    expect(campaign.view()).toEqual(before);
    // campaign rejection: stale revision, mirroring a rejected coordinator proposal
    const prepared = session.prepareChoice('road');
    if (!prepared.ok) throw new Error(prepared.message);
    const rejected = campaign.prepareChoice({ instanceId: before.instanceId, expectedRevision: before.revision - 1,
      choiceId: prepared.value.proposal.choiceId, optionId: 'road', flags: prepared.value.proposal.flags! });
    expect(rejected).toMatchObject({ ok: false, code: 'stale-revision' });
    expect(campaign.view()).toEqual(before);
    expect(campaign.view().flags).toEqual({});
    expect(campaign.view().choices).toEqual({});
    expect(session.view().phase).toBe('awaiting-choice');
    expect(session.view().selection).toBeNull();
  });

  test('accepted coordination commits once; duplicate commits throw and preserve state', () => {
    const { campaign, session } = openAtChoice();
    const first = session.prepareChoice('road');
    if (!first.ok) throw new Error(first.message);
    const before = campaign.view();
    const proposal = campaign.prepareChoice({ instanceId: before.instanceId, expectedRevision: before.revision,
      choiceId: first.value.proposal.choiceId, optionId: 'road', flags: first.value.proposal.flags! });
    if (!proposal.ok) throw new Error(proposal.message);
    proposal.commit();
    first.value.commit();
    const after = campaign.view();
    expect(after.flags.route).toBe('road');
    expect(Object.values(after.choices)).toEqual(['road']);
    expect(after.revision).toBe(before.revision + 1);
    expect(session.view().phase).toBe('finished');
    expect(session.view().selection).toMatchObject({ optionId: 'road' });
    expect(() => proposal.commit()).toThrow(/Stale prepared campaign transition/);
    expect(() => first.value.commit()).toThrow(/Stale prepared narrative transition/);
    expect(campaign.view()).toEqual(after);
    // a superseded prepared narrative choice cannot commit, and no state changes
    const sessionTwo = openAtChoice();
    const stale = sessionTwo.session.prepareChoice('road');
    if (!stale.ok) throw new Error(stale.message);
    const current = sessionTwo.session.prepareChoice('road');
    if (!current.ok) throw new Error(current.message);
    expect(() => stale.value.commit()).toThrow(/Stale prepared narrative transition/);
    expect(sessionTwo.session.view().phase).toBe('awaiting-choice');
    expect(sessionTwo.campaign.view().flags).toEqual({});
    // second campaign choice for the same activity is rejected and state preserved
    expect(campaign.prepareChoice({ instanceId: after.instanceId, expectedRevision: after.revision,
      choiceId: first.value.proposal.choiceId, optionId: 'road' })).toMatchObject({ ok: false, code: 'ineligible' });
    expect(campaign.view()).toEqual(after);
  });

  test('event completion uses the coordinator capability and never a UI result', () => {
    const { campaign, session } = openAtChoice();
    const prepared = session.prepareChoice('road');
    if (!prepared.ok) throw new Error(prepared.message);
    const choice = campaign.prepareChoice({ instanceId: campaign.view().instanceId, expectedRevision: campaign.view().revision,
      choiceId: prepared.value.proposal.choiceId, optionId: 'road', flags: prepared.value.proposal.flags! });
    if (!choice.ok) throw new Error(choice.message);
    choice.commit(); prepared.value.commit();
    const activity = campaign.view().activeActivity!;
    const wrong = campaign.prepareResult({ instanceId: campaign.view().instanceId, expectedRevision: campaign.view().revision,
      activityInstanceId: activity.id, method: 'victory' });
    expect(wrong).toMatchObject({ ok: false, code: 'ineligible' });
    expect(campaign.view().phase).toBe('active');
    const done = campaign.prepareResult({ instanceId: campaign.view().instanceId, expectedRevision: campaign.view().revision,
      activityInstanceId: activity.id, method: 'completed' });
    if (!done.ok) throw new Error(done.message);
    done.commit();
    expect(campaign.view().phase).toBe('ready');
    expect(campaign.view().availableStepId).toBe(`${fixture.id}.skirmish`);
    expect(campaign.prepareResult({ instanceId: campaign.view().instanceId, expectedRevision: campaign.view().revision,
      activityInstanceId: activity.id, method: 'completed' })).toMatchObject({ ok: false, code: 'stale-target' });
  });
});

describe('independent defeat probes', () => {
  test('defeat ends the run once, marks the node failed and offers no retry', () => {
    const campaign = owner();
    const briefing = start(campaign, `${fixture.id}.briefing`);
    if (!briefing.ok) throw new Error(briefing.message);
    briefing.commit();
    const briefingDone = campaign.prepareResult({ instanceId: campaign.view().instanceId,
      expectedRevision: campaign.view().revision, activityInstanceId: campaign.view().activeActivity!.id, method: 'completed' });
    if (!briefingDone.ok) throw new Error(briefingDone.message);
    briefingDone.commit();
    const started = start(campaign, `${fixture.id}.skirmish`);
    if (!started.ok) throw new Error(started.message);
    started.commit();
    const activity = campaign.view().activeActivity!;
    const defeat = campaign.prepareResult({ instanceId: campaign.view().instanceId, expectedRevision: campaign.view().revision,
      activityInstanceId: activity.id, method: 'defeat' });
    if (!defeat.ok) throw new Error(defeat.message);
    expect(defeat.facts.some((fact) => fact.type === 'campaign.completed')).toBe(false);
    expect(defeat.facts.some((fact) => fact.type === 'dialogue.requested')).toBe(true);
    defeat.commit();
    const view = campaign.view();
    expect(view.phase).toBe('defeated');
    expect(view.nodes[`${fixture.id}.skirmish`]).toBe('failed');
    expect(view.availableStepId).toBeNull();
    expect(view.pendingDialogue).toMatchObject({ reason: 'defeat' });
    expect(campaign.prepareResult({ instanceId: view.instanceId, expectedRevision: view.revision,
      activityInstanceId: activity.id, method: 'defeat' })).toMatchObject({ ok: false, code: 'ineligible' });
    expect(campaign.prepareResult({ instanceId: view.instanceId, expectedRevision: view.revision,
      activityInstanceId: activity.id, method: 'victory' })).toMatchObject({ ok: false, code: 'ineligible' });
    expect(start(campaign, `${fixture.id}.debrief`)).toMatchObject({ ok: false, code: 'ineligible' });
    expect(campaign.view()).toEqual(view);
  });
});

describe('independent battle terminal-result probe', () => {
  test('a finished encounter commits its campaign result once and rejects further actions', async () => {
    const { loadContent } = await import('../src/index.js');
    const { createDispatcher } = await import('../src/application/events/dispatcher.js');
    const { createEncounterController } = await import('../src/application/encounters/encounterController.js');
    const { initializeRunResources } = await import('../src/integration/campaignBattle.js');
    const bindings = [1, 2, 3, 4].map((index) => ({ actorInstanceId: `ally-${index}`, actorDefinitionId: 'test-ally',
      sheetId: `sheet-${index}`, memberId: `member-${index}` }));
    const loaded = loadContent(JSON.stringify(fixture.content));
    if (!loaded.ok) throw new Error(loaded.error.message);
    const campaign = owner();
    const briefing = start(campaign, `${fixture.id}.briefing`);
    if (!briefing.ok) throw new Error(briefing.message);
    briefing.commit();
    const briefingDone = campaign.prepareResult({ instanceId: campaign.view().instanceId,
      expectedRevision: campaign.view().revision, activityInstanceId: campaign.view().activeActivity!.id, method: 'completed' });
    if (!briefingDone.ok) throw new Error(briefingDone.message);
    briefingDone.commit();
    const resources = initializeRunResources(loaded.value, fixture.encounterId!, bindings);
    if (!resources.ok) throw new Error(resources.error.message);
    const controller = createEncounterController({ campaign, resources: resources.value,
      roster: () => ({ content: loaded.value, seed: 2, bindings }),
      tactical: () => ({ setup: fixture.tactical!.setup, profile: fixture.tactical!.profile }) });
    const dispatcher = createDispatcher<never, never>({ sessionId: 'probe', streamId: 'probe-stream', onSubscriberError: () => {} });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const reg = dispatcher as any;
    reg.registerHandler('activity.start', controller.startHandler);
    reg.registerHandler('combat.open', controller.openHandler);
    reg.registerHandler('combat.act', controller.actionHandler);
    const completed: string[] = [];
    reg.subscribe('activity.completed', (fact: { payload: { nodeId: string } }) => { completed.push(fact.payload.nodeId); });
    const view = campaign.view();
    const started = await reg.dispatch({ schemaVersion: 1, id: 'c1', type: 'activity.start', sessionId: 'probe',
      target: { owner: 'campaign', instanceId: view.instanceId, expectedRevision: view.revision }, payload: { nodeId: `${fixture.id}.skirmish` } });
    expect(started.ok).toBe(true);
    const encounter = controller.view()!;
    const opened = await reg.dispatch({ schemaVersion: 1, id: 'c2', type: 'combat.open', sessionId: 'probe',
      target: { owner: 'encounter', instanceId: encounter.instanceId, expectedRevision: encounter.revision }, payload: {} });
    expect(opened.ok).toBe(true);
    for (let step = 0; step < 300 && controller.view()!.phase !== 'finished'; step++) {
      const current = controller.view()!;
      const acted = await reg.dispatch({ schemaVersion: 1, id: `act-${step}`, type: 'combat.act', sessionId: 'probe',
        target: { owner: 'encounter', instanceId: current.instanceId, expectedRevision: current.revision }, payload: { action: { type: 'wait' } } });
      expect(acted.ok).toBe(true);
    }
    expect(controller.view()!.phase).toBe('finished');
    expect(completed).toEqual([`${fixture.id}.skirmish`]);
    const outcome = controller.view()!.battle!.outcome;
    expect(campaign.view().phase).toBe(outcome === 'defeat' ? 'defeated' : 'ready');
    const settledRevision = campaign.view().revision;
    const extra = await reg.dispatch({ schemaVersion: 1, id: 'late', type: 'combat.act', sessionId: 'probe',
      target: { owner: 'encounter', instanceId: controller.view()!.instanceId, expectedRevision: controller.view()!.revision },
      payload: { action: { type: 'wait' } } });
    expect(extra).toMatchObject({ ok: false, code: 'ineligible' });
    expect(campaign.view().revision).toBe(settledRevision);
    expect(completed).toEqual([`${fixture.id}.skirmish`]);
  });
});
