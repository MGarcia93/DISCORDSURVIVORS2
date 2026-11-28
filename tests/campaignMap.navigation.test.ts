import { expect, test } from 'vitest';
import { projectStageOverview, projectStageRoute } from '../web/campaign/mapNavigation.js';
import { projectCampaignMap } from '../web/campaign/mapModel.js';
import { mapFixtures, scriptedCampaign } from '../web/campaign/fixtures.js';
import { createCampaign } from '../src/campaign/campaignState.js';
import type { CampaignDefinition } from '../src/campaign/campaignDefinition.js';

test('overview collapses actual chapter routes to stages, while detail contains only current-stage steps', () => {
  const fixture = mapFixtures[0]!;
  const map = projectCampaignMap(fixture.definition, scriptedCampaign(fixture, 'negotiated'));
  const before = JSON.stringify(map);
  const overview = projectStageOverview(map);
  expect(overview.landmarks).toHaveLength(6);
  expect(overview.landmarks.filter((stage) => stage.enterable).map((stage) => stage.id)).toEqual(['alpha.stage.camp']);
  expect(overview.edges.filter((edge) => edge.from === 'alpha.stage.trail').map((edge) => edge.to).sort())
    .toEqual(['alpha.stage.ridge', 'alpha.stage.road']);
  expect(overview.edges.every((edge) => edge.from !== edge.to)).toBe(true);
  const route = projectStageRoute(map);
  expect(route.nodes.map((node) => node.id)).toEqual(['alpha.signal', 'alpha.ambush', 'alpha.campfire']);
  expect(route.edges.map((edge) => [edge.from, edge.to])).toEqual([
    ['alpha.signal', 'alpha.ambush'], ['alpha.ambush', 'alpha.campfire'],
  ]);
  expect(JSON.stringify(map)).toBe(before);
});

test('terminal current stage stays inspectable without making any step startable', () => {
  const fixture = mapFixtures[0]!;
  for (const state of ['completed', 'defeated'] as const) {
    const map = projectCampaignMap(fixture.definition, scriptedCampaign(fixture, state));
    expect(projectStageOverview(map).landmarks.filter((stage) => stage.enterable)).toHaveLength(1);
    expect(projectStageRoute(map).nodes.every((node) => !node.available)).toBe(true);
  }
});

test('retains legitimate backward stage links when a step DAG revisits an earlier stage', () => {
  const definition: CampaignDefinition = { schemaVersion: 1, id: 'revisit', contentRevision: '1', entryStepId: 'a.first',
    chapters: [{ id: 'chapter', title: 'Chapter', stages: [
      { id: 'a', title: 'Stage A', steps: [
        { id: 'a.first', type: 'event', eventId: 'intro', routes: [{ id: 'to-b', target: { kind: 'step', id: 'b.first' } }] },
        { id: 'a.last', type: 'event', eventId: 'outro', routes: [{ id: 'end', target: { kind: 'end' } }] },
      ] },
      { id: 'b', title: 'Stage B', steps: [
        { id: 'b.first', type: 'event', eventId: 'middle', routes: [{ id: 'to-a', target: { kind: 'step', id: 'a.last' } }] },
      ] },
    ] }] };
  const created = createCampaign(definition, { events: new Set(['intro', 'middle', 'outro']), encounters: new Set(),
    rests: new Set(), scenes: new Set(), specials: new Set() }, { instanceId: 'revisit-run' });
  expect(created.ok).toBe(true);
  if (!created.ok) return;
  const map = projectCampaignMap(definition, created.value.view());
  expect(projectStageOverview(map).edges.map((edge) => [edge.from, edge.to])).toEqual([['a', 'b'], ['b', 'a']]);
});
