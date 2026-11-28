import { expect, test } from 'vitest';
import data from '../data/prototype/console.json' with { type: 'json' };
import { loadContent } from '../src/index.js';
import { createCampaign } from '../src/campaign/campaignState.js';
import { createEncounterController } from '../src/application/encounters/encounterController.js';
import type { EncounterCommands, EncounterEvents } from '../src/application/encounters/encounterController.js';
import { createDispatcher } from '../src/application/events/dispatcher.js';
import type { Command, Fact } from '../src/application/events/dispatcher.js';
import { initializeRunResources } from '../src/integration/campaignBattle.js';
import { createBattleDialogue } from '../src/narrative/battleDialogue.js';
import { battleDialogueFixture } from '../web/app/fixtures.js';

async function trace(mode: 'absent' | 'active' | 'throws' | 'rejects', outcome: 'victory' | 'defeat') {
  const loaded = loadContent(JSON.stringify(data));
  if (!loaded.ok) throw new Error(loaded.error.message);
  const bindings = [1, 2, 3, 4].map((i) => ({ actorInstanceId: `ally-${i}`, actorDefinitionId: 'test-ally',
    sheetId: `sheet-${i}`, memberId: `member-${i}` }));
  const initial = initializeRunResources(loaded.value, 'test-4v2', bindings);
  if (!initial.ok) throw new Error(initial.error.message);
  const made = createCampaign(battleDialogueFixture.definition, battleDialogueFixture.references, { instanceId: 'run' });
  if (!made.ok) throw new Error(made.error.message);
  const campaign = made.value;
  const controller = createEncounterController({ campaign, resources: initial.value,
    roster: () => ({ content: loaded.value, seed: 2, bindings }) });
  const bus = createDispatcher<EncounterCommands, EncounterEvents>({ sessionId: 'session', streamId: 'stream', onSubscriberError() {} });
  bus.registerHandler('activity.start', controller.startHandler);
  bus.registerHandler('combat.open', controller.openHandler);
  bus.registerHandler('combat.act', controller.actionHandler);
  const facts: Fact<EncounterEvents>[] = [];
  for (const type of ['combat.transition', 'activity.completed', 'sheet.died', 'campaign.defeated', 'campaign.completed'] as const) {
    bus.subscribe(type, (fact) => { facts.push(fact); });
  }
  const consumer = createBattleDialogue(battleDialogueFixture.battleDialogue!);
  if (mode === 'active') bus.subscribe('combat.transition', (event) => {
    const actors = controller.view()!.battle!.snapshot.combat.encounter.combatants;
    consumer.accept({ id: event.id, sequence: event.sequence, streamId: event.streamId,
      encounterId: event.payload.encounterId, activityInstanceId: event.activityInstanceId!, fact: event.payload.fact },
    bindings.map((binding) => ({ memberId: binding.memberId, label: binding.memberId, present: true,
      sheetAlive: actors.find((actor) => actor.id === binding.actorInstanceId)?.status !== 'dead',
      combatActorId: binding.actorInstanceId, combatAlive: actors.find((actor) => actor.id === binding.actorInstanceId)?.status === 'alive' })));
    consumer.pause(); consumer.resume(); consumer.next();
  });
  if (mode === 'throws') bus.subscribe('combat.transition', () => { throw new Error('Broken consumer'); });
  if (mode === 'rejects') bus.subscribe('combat.transition', async () => { throw new Error('Rejected consumer'); });
  let sequence = 0;
  const reports: unknown[] = [];
  const send = async <K extends keyof EncounterCommands>(type: K, payload: EncounterCommands[K]) => {
    const encounter = controller.view();
    const result = await bus.dispatch({ schemaVersion: 1, id: `command-${++sequence}`, type, sessionId: 'session', payload,
      target: type === 'activity.start' ? { owner: 'campaign', instanceId: 'run', expectedRevision: campaign.view().revision }
        : { owner: 'encounter', instanceId: encounter?.instanceId ?? 'missing', expectedRevision: encounter?.revision ?? 0 },
    } as Command<EncounterCommands>);
    expect(result.ok).toBe(true);
    reports.push({ result, encounter: controller.view(), resources: controller.resources(), campaign: campaign.view() });
  };
  await send('activity.start', { nodeId: campaign.view().availableStepId! });
  consumer.begin({ encounterId: controller.view()!.instanceId, activityInstanceId: controller.view()!.activityInstanceId, streamId: 'stream' });
  await send('combat.open', {});
  for (let i = 0; i < 300 && controller.view()!.battle!.phase === 'player'; i++) {
    const target = controller.view()!.battle!.snapshot.combat.encounter.combatants.find((actor) => actor.side === 'enemy' && actor.status === 'alive')!;
    await send('combat.act', { action: outcome === 'defeat' ? { type: 'pass' }
      : { type: 'ability', abilityId: 'test-strike', targetId: target.id } });
  }
  expect(controller.view()!.battle!.outcome).toBe(outcome);
  consumer.end(); consumer.dispose(); bus.dispose(); controller.dispose();
  return JSON.stringify({ reports, facts });
}

test('absent, active, throwing and rejecting dialogue consumers preserve exact victory/defeat snapshots, RNG, resources, facts and command results', async () => {
  for (const outcome of ['victory', 'defeat'] as const) {
    const baseline = await trace('absent', outcome);
    for (const mode of ['active', 'throws', 'rejects'] as const) expect(await trace(mode, outcome)).toBe(baseline);
  }
});
