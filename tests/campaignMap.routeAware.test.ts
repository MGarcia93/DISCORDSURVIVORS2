import { expect, test } from 'vitest';
import { createCampaign } from '../src/campaign/campaignState.js';
import type { ActivityMethod, CampaignCommands } from '../src/campaign/campaignState.js';
import type { Command } from '../src/application/events/dispatcher.js';
import { projectCampaignMap } from '../web/campaign/mapModel.js';
import { mapFixtures } from '../web/campaign/fixtures.js';

test('a stage skipped by a forward conditional route is bypassed, not upcoming', () => {
  const fixture = mapFixtures.find((entry) => entry.id === 'alpha')!;
  const created = createCampaign(fixture.definition, fixture.references, { instanceId: 'route-probe' });
  if (!created.ok) throw new Error(created.error.message);
  const campaign = created.value;
  let n = 0;
  const start = (nodeId: string): void => {
    const view = campaign.view();
    const command: Command<CampaignCommands> = { schemaVersion: 1, id: `p-${++n}`, type: 'activity.start',
      sessionId: 'probe', target: { owner: 'campaign', instanceId: view.instanceId, expectedRevision: view.revision },
      payload: { nodeId } };
    const prepared = campaign.startHandler.prepare(command);
    if (!prepared.ok) throw new Error(prepared.message);
    prepared.commit();
  };
  const finish = (method: ActivityMethod): void => {
    const view = campaign.view();
    if (!view.activeActivity) throw new Error('no active activity');
    const prepared = campaign.prepareResult({ instanceId: view.instanceId, expectedRevision: view.revision,
      activityInstanceId: view.activeActivity.id, method });
    if (!prepared.ok) throw new Error(prepared.message);
    prepared.commit();
  };
  start('alpha.briefing');
  const active = campaign.view();
  const chosen = campaign.prepareChoice({ instanceId: active.instanceId, expectedRevision: active.revision,
    choiceId: 'route', optionId: 'ridge' });
  if (!chosen.ok) throw new Error(chosen.message);
  chosen.commit();
  finish('completed');
  const view = campaign.view();
  expect(view.stageId).toBe('alpha.stage.ridge');
  expect(view.nodes['alpha.skirmish']).toBe('skipped');
  const map = projectCampaignMap(fixture.definition, view);
  expect(map.stages.map((stage) => [stage.id, stage.state])).toEqual([
    ['alpha.stage.trail', 'cleared'], ['alpha.stage.ridge', 'current'],
    ['alpha.stage.road', 'bypassed'], ['alpha.stage.camp', 'upcoming'],
    ['alpha.stage.vault', 'upcoming'], ['alpha.stage.epilogue', 'upcoming'],
  ]);
  expect(map.nodes.filter((node) => node.available).map((node) => node.id)).toEqual(['alpha.ridge']);
});
