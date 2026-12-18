import { describe, expect, test } from 'vitest';
import { projectCampaignMap } from '../web/campaign/mapModel.js';
import { fixedPositions, stagePositions } from '../web/campaign/mapPoints.js';
import { mapFixtures, scriptedCampaign } from '../web/campaign/fixtures.js';
import { createCampaign } from '../src/campaign/campaignState.js';

function fixture(id: string) {
  const found = mapFixtures.find((entry) => entry.id === id);
  if (!found) throw new Error(`Missing fixture ${id}`);
  return found;
}
const alpha = fixture('alpha');
const beta = fixture('beta');

describe('campaign map projection', () => {
  test('presents chapter, stage, step position and the single startable node from the owner view', () => {
    const view = scriptedCampaign(alpha, 'ready');
    const map = projectCampaignMap(alpha.definition, view);
    expect(map.chapter).toMatchObject({ id: 'alpha.chapter', title: 'Cinder Road', position: 1, count: 1 });
    expect(map.stage).toMatchObject({ id: 'alpha.stage.trail', title: 'Trailhead', position: 1, count: 6, cleared: false });
    expect(map.stepPosition).toBe(1);
    expect(map.stepTotal).toBe(1);
    expect(map.phase).toBe('ready');
    expect(map.message).toBe('Choose an available node');
    expect(map.nodes).toHaveLength(1);
    expect(map.nodes[0]).toMatchObject({ id: 'alpha.briefing', type: 'event', typeLabel: 'Event',
      status: 'available', available: true, current: true, resolution: null });
    expect(map.counts).toEqual({ resolved: 0, skipped: 0, available: 1, pending: 0, active: 0, failed: 0 });
    expect(map.stages.map((stage) => stage.state)).toEqual(
      ['current', 'upcoming', 'upcoming', 'upcoming', 'upcoming', 'upcoming']);
  });

  test('an active activity disables every node and reports its real type', () => {
    const map = projectCampaignMap(alpha.definition, scriptedCampaign(alpha, 'started'));
    expect(map.phase).toBe('active');
    expect(map.message).toBe('Activity in progress: Event');
    expect(map.nodes.every((node) => !node.available)).toBe(true);
    expect(map.nodes[0]).toMatchObject({ status: 'active', available: false, current: true });
    expect(map.counts).toMatchObject({ active: 1, available: 0 });
  });

  test('keeps a negotiated negotiation resolved, distinguishes a skipped route and marks a bypassed stage', () => {
    const map = projectCampaignMap(alpha.definition, scriptedCampaign(alpha, 'negotiated'));
    expect(map.stage).toMatchObject({ title: 'Wayfarer Camp', position: 4, count: 6, cleared: false });
    expect(map.stepPosition).toBe(3);
    expect(map.stepTotal).toBe(3);
    expect(map.nodes.map((node) => [node.typeLabel, node.status, node.resolution])).toEqual([
      ['Special', 'resolved', 'completed'],
      ['Combat', 'resolved', 'negotiated'],
      ['Rest', 'available', null],
    ]);
    expect(map.nodes[2]).toMatchObject({ available: true, current: true });
    expect(map.counts).toEqual({ resolved: 2, skipped: 0, available: 1, pending: 0, active: 0, failed: 0 });
    expect(map.stages.map((stage) => stage.state)).toEqual(
      ['cleared', 'bypassed', 'cleared', 'current', 'upcoming', 'upcoming']);
  });

  test('reports a terminal defeat with the failed node and deferred dialogue', () => {
    const map = projectCampaignMap(alpha.definition, scriptedCampaign(alpha, 'defeated'));
    expect(map.phase).toBe('defeated');
    expect(map.message).toBe('Run ended — defeat dialogue pending');
    expect(map.stage).toMatchObject({ title: 'Low Road', position: 3, count: 6 });
    expect(map.nodes[0]).toMatchObject({ id: 'alpha.skirmish', status: 'failed', available: false });
    expect(map.nodes.every((node) => !node.available)).toBe(true);
    expect(map.counts).toMatchObject({ failed: 1, available: 0 });
    expect(map.stages.map((stage) => stage.state)).toEqual(
      ['cleared', 'bypassed', 'current', 'upcoming', 'upcoming', 'upcoming']);
  });

  test('reports campaign completion without inventing another startable node', () => {
    const map = projectCampaignMap(alpha.definition, scriptedCampaign(alpha, 'completed'));
    expect(map.phase).toBe('completed');
    expect(map.message).toBe('Campaign complete');
    expect(map.stage).toMatchObject({ title: 'Aftermath', position: 6, count: 6, cleared: true });
    expect(map.nodes).toEqual([expect.objectContaining({ typeLabel: 'Event', status: 'resolved',
      resolution: 'completed', available: false })]);
    expect(map.stages.map((stage) => stage.state)).toEqual(
      ['cleared', 'bypassed', 'cleared', 'cleared', 'cleared', 'cleared']);
    expect(map.counts).toMatchObject({ resolved: 1, available: 0 });
  });

  test('the same projection source supports the second compatible fixture without source changes', () => {
    const first = projectCampaignMap(alpha.definition, scriptedCampaign(alpha, 'negotiated'));
    const second = projectCampaignMap(beta.definition, scriptedCampaign(beta, 'negotiated'));
    expect(first.chapter.title).toBe('Cinder Road');
    expect(second.chapter.title).toBe('Glimmer Coast');
    expect(second.stage.title).not.toBe(first.stage.title);
    expect(second.stage.position).toBe(first.stage.position);
    expect(second.nodes.map((node) => [node.position, node.type, node.status, node.available])).toEqual(
      first.nodes.map((node) => [node.position, node.type, node.status, node.available]));
  });

  test('renders a boss node with its own label from the definition', () => {
    const map = projectCampaignMap(alpha.definition, scriptedCampaign(alpha, 'boss'));
    expect(map.stage).toMatchObject({ title: 'Sealed Vault', position: 5, count: 6 });
    expect(map.nodes).toEqual([expect.objectContaining({ type: 'boss', typeLabel: 'Boss',
      status: 'available', available: true, current: true })]);
    expect(map.counts).toMatchObject({ available: 1 });
  });

  test('refuses a view whose location does not belong to the supplied definition', () => {
    const view = { ...scriptedCampaign(alpha, 'ready'), stageId: 'missing.stage', chapterId: 'missing.chapter' };
    expect(() => projectCampaignMap(alpha.definition, view)).toThrow(/campaign location/i);
  });

  test('both fixtures are valid definitions for the owner', () => {
    for (const entry of mapFixtures) {
      const created = createCampaign(entry.definition, entry.references, { instanceId: `${entry.id}-run` });
      expect(created.ok).toBe(true);
    }
  });

  test('projects world chapters with states and authored camp map points', () => {
    const map = projectCampaignMap(alpha.definition, scriptedCampaign(alpha, 'ready'));
    expect(map.world.chapters).toEqual([{ id: 'alpha.chapter', title: 'Cinder Road', position: 1, state: 'current' }]);
    expect(map.world.edges).toEqual([]);
    const world = fixedPositions('global');
    expect([...(world?.keys() ?? [])].sort()).toEqual(['c1', 'c2', 'c3', 'c4']);
    expect(world?.get('c3')?.x).toBeCloseTo(62);
    const chapter = fixedPositions('c3');
    expect(chapter?.get('c3.s3a')?.y).toBeCloseTo(44);
    expect(chapter?.get('c3.s3b')?.y).toBeCloseTo(73);
    const route = stagePositions('c3.s2', 7);
    expect(route).toHaveLength(7);
    expect(route?.[0]?.x).toBeCloseTo(8);
    expect(route?.[6]?.y).toBeCloseTo(44);
    expect(stagePositions('missing.stage', 4)).toBeNull();
  });
});
