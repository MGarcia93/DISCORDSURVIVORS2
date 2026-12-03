import { expect, test } from 'vitest';
import { createHash } from 'node:crypto';
import { shellFixtures, loadStoryStageFixture, resolveFixtureTactical } from '../web/app/fixtures.js';
import { partyOf } from '../web/app/fixtureTypes.js';
import type { AppFixture } from '../web/app/fixtures.js';
import { loadContent } from '../src/content/loadContent.js';
import { catalogIds } from '../web/audio/catalog.js';
import { audioCatalog } from '../web/audio/catalogData.js';
import { initializeRunResources } from '../src/integration/campaignBattle.js';
import { createCampaign } from '../src/campaign/campaignState.js';
import type { StepDefinition } from '../src/campaign/campaignDefinition.js';
import { createEncounterController } from '../src/application/encounters/encounterController.js';
import type { EncounterEvents } from '../src/application/encounters/encounterController.js';
import type { PreparedTransition, Rejection } from '../src/application/events/dispatcher.js';
import type { TacticalCommand } from '../src/presentation/tacticalBattleSession.js';
import { decodeCampaignSnapshot } from '../src/persistence/campaignSnapshot.js';

const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const bindings = [1, 2, 3, 4].map((n) => ({ actorInstanceId: `ally-${n}`, actorDefinitionId: 'test-ally',
  sheetId: `sheet-${n}`, memberId: `member-${n}` }));
function value<T>(result: { ok: true; value: T } | { ok: false }): T {
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result.value;
}
function setup(fixture: AppFixture, step: StepDefinition) {
  const content = value(loadContent(JSON.stringify(fixture.content), catalogIds(audioCatalog)));
  const resources = value(initializeRunResources(content, fixture.encounterId!, partyOf(fixture)));
  const campaign = value(createCampaign({ ...fixture.definition, entryStepId: step.id }, fixture.references, { instanceId: 'probe', audioIds: catalogIds(audioCatalog) }));
  const controller = createEncounterController({ campaign, resources, roster: () => ({ content, seed: 2, bindings }),
    ...(fixture.rests ? { rests: fixture.rests } : {}), tactical: (activity) => resolveFixtureTactical(fixture, activity.definitionId) });
  let sequence = 0;
  const log: unknown[] = [];
  const stateHash = () => hash([campaign.checkpoint(), controller.view(), controller.resources()]);
  function send(type: string, payload: unknown, prepare: () => PreparedTransition<EncounterEvents> | Rejection) {
    const before = stateHash();
    const result = prepare();
    if (result.ok) result.commit();
    else expect(stateHash()).toBe(before);
    log.push({ type, payload, result: result.ok ? { ok: true, revision: result.revision, facts: result.facts } : result,
      state: controller.view(), campaign: campaign.checkpoint(), resources: controller.resources() });
    return result;
  }
  const command = () => ({ schemaVersion: 1 as const, id: `probe-${++sequence}`, sessionId: 'probe' });
  const target = () => ({ owner: 'encounter', instanceId: controller.view()!.instanceId, expectedRevision: controller.view()!.revision });
  return { content, resources, campaign, controller, log,
    start: () => send('activity.start', { nodeId: step.id }, () => controller.startHandler.prepare({ ...command(),
      type: 'activity.start', payload: { nodeId: step.id },
      target: { owner: 'campaign', instanceId: 'probe', expectedRevision: campaign.view().revision } })),
    open: () => send('combat.open', {}, () => controller.openHandler.prepare({ ...command(), type: 'combat.open', payload: {}, target: target() })),
    act: (action: TacticalCommand) => send('combat.act', { action }, () => controller.actionHandler.prepare({ ...command(),
      type: 'combat.act', payload: { action }, target: target() })),
  };
}

test('existing fixtures preserve the independently captured public-controller baseline', () => {
  const output: unknown[] = [];
  for (const fixture of shellFixtures.filter((f) => f.id !== 'story-c1-stage1')) {
    const steps = fixture.definition.chapters.flatMap((c) => c.stages.flatMap((s) => s.steps)).filter((s) => s.type === 'combat');
    for (const step of steps) {
      const run = setup(fixture, step);
      expect(run.start().ok).toBe(true);
      expect(run.open().ok).toBe(true);
      const board = run.controller.view()!.battle!.session.snapshot.board;
      let moved = false;
      for (const tile of board.tiles) {
        if (run.act({ type: 'move', to: tile.cell }).ok) { moved = true; break; }
      }
      expect(moved).toBe(true);
      const combat = run.controller.view()!.battle!.snapshot.combat;
      const actor = combat.encounter.combatants.find((a) => a.id === combat.turn!.actorId)!;
      const definition = run.content.actors.find((a) => a.id === actor.actorId)!;
      // Pin rejected targeting as well as movement/wait, without changing persisted state on rejection.
      for (const abilityId of definition.abilityIds) run.act({ type: 'ability', abilityId, aim: { x: 0, y: 0 } });
      expect(run.act({ type: 'wait' }).ok).toBe(true);
      output.push({ id: fixture.id, step: step.id, presentation: fixture.tactical, log: run.log });
    }
  }
  // Independently compared byte-for-byte against this branch's merge base, master; no history access at test time.
  // The previous value came from the escape-feature base, whose battle snapshot carried `escape` state; the
  // session now carries the equivalent `deadline` field, so only that key changes.
  expect(hash(output)).toBe('6e444a8b92db1988a29e8d7dc57c05f94e8a1cd76e54b3adf38af00de1c47e18');
});

test('incompatible prototype story saves are rejected without altering their bytes', async () => {
  const fixture = await loadStoryStageFixture();
  const step = fixture.definition.chapters[0]!.stages[0]!.steps[1]!;
  const run = setup(fixture, step);
  const checkpoint = run.campaign.checkpoint()!;
  const bytes = JSON.stringify({ saveVersion: 2, fixtureId: fixture.id, party: [],
    campaign: { ...checkpoint, view: { ...checkpoint.view, contentRevision: 'story-stage1-prototype-1' } },
    resources: run.resources, consumedScenes: [] });
  const before = hash(bytes);
  expect(decodeCampaignSnapshot(bytes, () => ({ definition: fixture.definition, references: fixture.references,
    initialResources: run.resources, sceneIds: [], choices: {} })))
    .toEqual({ ok: false, code: 'incompatible', message: 'Saved content revision is incompatible' });
  expect(hash(bytes)).toBe(before);
});
