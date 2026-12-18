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

test('a stage route hides route sentinels and lists only the current stage steps', () => {
  const definition: CampaignDefinition = { schemaVersion: 1, id: 'fork', contentRevision: '1', entryStepId: 'a.s1',
    chapters: [{ id: 'chapter', title: 'Chapter', stages: [
      { id: 'a', title: 'Castle', steps: [
        { id: 'a.s1', type: 'event', eventId: 'intro', routes: [{ id: 'to-s2', target: { kind: 'step', id: 'a.s2' } }] },
        { id: 'a.s2', type: 'combat', encounterId: 'escape', routes: [
          { id: 'to-b', when: (context) => context.flags.route === 'b', target: { kind: 'step', id: 'b.s1' } },
          { id: 'to-c', when: (context) => context.flags.route === 'c', target: { kind: 'step', id: 'c.s1' } },
          { id: 'pending', target: { kind: 'step', id: 'story.gap.stage3' } },
        ] },
        { id: 'story.gap.stage3', type: 'event', eventId: 'gap', routes: [{ id: 'end', target: { kind: 'end' } }] },
      ] },
      { id: 'b', title: 'Thundertree', steps: [
        { id: 'b.s1', type: 'combat', encounterId: 'twigs', routes: [{ id: 'to-d', target: { kind: 'step', id: 'd.s1' } }] },
      ] },
      { id: 'c', title: 'Wyvern Tor', steps: [
        { id: 'c.s1', type: 'combat', encounterId: 'raiders', routes: [{ id: 'to-d', target: { kind: 'step', id: 'd.s1' } }] },
      ] },
      { id: 'd', title: 'Road to the mine', steps: [
        { id: 'd.s1', type: 'event', eventId: 'road', routes: [{ id: 'end', target: { kind: 'end' } }] },
      ] },
    ] }] };
  const view = { instanceId: 'fork-run', campaignId: 'fork', contentRevision: '1', revision: 3, phase: 'ready' as const,
    currentStepId: 'a.s2', availableStepId: 'a.s2', chapterId: 'chapter', stageId: 'a', activeActivity: null,
    nodes: { 'a.s1': 'resolved' as const, 'a.s2': 'available' as const, 'story.gap.stage3': 'pending' as const,
      'b.s1': 'pending' as const, 'c.s1': 'pending' as const, 'd.s1': 'pending' as const },
    resolutions: [{ stepId: 'a.s1', method: 'completed' as const }], choices: {}, flags: {}, deaths: [],
    enteredStageIds: ['a'], completedStageIds: [], pendingDialogue: null };
  const map = projectCampaignMap(definition, view);
  expect(map.stepPosition).toBe(2);
  expect(map.stepTotal).toBe(2);
  expect(map.nodes.map((node) => [node.id, node.position, node.status, node.available])).toEqual([
    ['a.s1', 1, 'resolved', false],
    ['a.s2', 2, 'available', true],
  ]);
  const route = projectStageRoute(map);
  expect(route.nodes.map((node) => node.id)).toEqual(['a.s1', 'a.s2']);
  expect(route.edges.map((edge) => [edge.from, edge.to, edge.conditional])).toEqual([
    ['a.s1', 'a.s2', false],
  ]);
  expect(JSON.stringify(map.nodes)).not.toContain('story.gap');
  expect(JSON.stringify(projectStageOverview(map).edges)).not.toContain('story.gap');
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
