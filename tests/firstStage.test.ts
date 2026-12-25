import { expect, test } from 'vitest';
import { storyCampaignFixture } from '../web/app/fixtures.js';
import { createCampaign } from '../src/campaign/campaignState.js';
import { validateNarrativeScene } from '../src/narrative/narrativeScene.js';
import { EmptyAuthoredScene } from '../src/integration/storyCampaign.js';
import { projectCampaignMap } from '../web/campaign/mapModel.js';
import { loaders as c1 } from '../src/story/chapters/c1/catalog.js';
import { loaders as c2 } from '../src/story/chapters/c2/catalog.js';
import { loaders as c3 } from '../src/story/chapters/c3/catalog.js';
import { loaders as c4 } from '../src/story/chapters/c4/catalog.js';
import { loaders as global } from '../src/story/chapters/global/catalog.js';

const loaders = { ...c1, ...c2, ...c3, ...c4, ...global };

test('adapts authored lines exactly, in source order, without inventing choices or combat barks', async () => {
  const fixture = storyCampaignFixture;
  for (const id of fixture.sceneIds ?? []) {
    if (id === 'global.first-death') continue; // its own binding owns this scene
    let scene;
    try {
      scene = await fixture.loadScene!(id);
    } catch (error) {
      // Conditional authored blocks (branch/choice) are not rendered yet; empty scenes are skipped.
      if (error instanceof EmptyAuthoredScene) continue;
      throw error;
    }
    expect(scene.id).toBe(id);
    expect(validateNarrativeScene(scene).ok, id).toBe(true);
    const document = (await loaders[id.replace(/(?:\.rest|\.part\d+)?\.(event|before|after)$/, '')]!()).default;
    let last = -1;
    for (const step of scene.steps) {
      if (step.kind === 'choice') {
        expect(step.options.length).toBeGreaterThan(1);
        continue;
      }
      expect(step.kind).toBe('line');
      if (step.kind !== 'line') continue;
      const index = document.blocks.findIndex((block) => block.id === step.id);
      expect(index, id + ':' + step.id).toBeGreaterThan(last);
      last = index;
      const block = document.blocks[index]!;
      if (block.kind === 'dialogue') expect(step.text).toBe(block.text);
      if (id.startsWith('c1.s1.')) {
        expect(document.cues.filter((cue) => cue.type === 'trigger').flatMap((cue) => cue.blocks)).not.toContain(step.id);
      }
    }
  }
  const hut = await fixture.loadScene!('c1.s1.step5.event');
  expect(hut.steps.map((line) => line.kind === 'line' ? line.text : '').join('\n')).toMatch(/4/);
  await expect(fixture.loadScene!('c1.s9.step1.event')).rejects.toThrow();
});

test('the six-step circuit advances only after accepted results and reaches the next authored stage', async () => {
  const fixture = storyCampaignFixture;
  const result = createCampaign(fixture.definition, fixture.references, { instanceId: 'first-stage-test' });
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  const owner = result.value;
  expect(fixture.definition.chapters[0]!.stages[0]!.steps.map((step) => step.type))
    .toEqual(['event', 'combat', 'combat', 'combat', 'event', 'rest']);
  for (let n = 1; n <= 6; n++) {
    const before = owner.view();
    const start = owner.startHandler.prepare({ schemaVersion: 1, id: `start-${n}`, type: 'activity.start', sessionId: 'test',
      target: { owner: 'campaign', instanceId: before.instanceId, expectedRevision: before.revision }, payload: { nodeId: `c1.s1.step${n}` } });
    expect(start.ok).toBe(true);
    if (!start.ok) return;
    start.commit();
    expect(owner.view().stageId).toBe('c1.s1');
    const active = owner.view();
    const completion = owner.prepareResult({ instanceId: active.instanceId, expectedRevision: active.revision,
      activityInstanceId: active.activeActivity!.id, method: n >= 2 && n <= 4 ? 'victory' : 'completed' });
    expect(completion.ok).toBe(true);
    if (!completion.ok) return;
    completion.commit();
  }
  expect(owner.view().stageId).toBe('c1.s2');
  expect(owner.view().availableStepId).toBe('c1.s2.step1');
  expect(owner.view().phase).toBe('ready');
  expect(owner.view().completedStageIds).toContain('c1.s1');
  expect(owner.view().choices).toEqual({});
  const map = projectCampaignMap(fixture.definition, owner.view());
  expect(map.stage.position).toBe(2);
  expect(map.stages.find((stage) => stage.id === 'c1.s1')?.state).toBe('cleared');
  expect(map.stages.find((stage) => stage.id === 'c1.s3')?.state).toBe('upcoming');
  expect(map.nodes.find((node) => node.id === 'c1.s2.step1')?.available).toBe(true);
});
