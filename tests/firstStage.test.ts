import { expect, test } from 'vitest';
import { loadStoryStageFixture } from '../web/app/fixtures.js';
import { createCampaign } from '../src/campaign/campaignState.js';
import { validateNarrativeScene } from '../src/narrative/narrativeScene.js';
import { loaders } from '../src/story/chapters/c1/catalog.js';

test('adapts authored lines exactly, in source order, without inventing choices or combat barks', async () => {
  const storyStageFixture = await loadStoryStageFixture();
  for (const id of storyStageFixture.sceneIds ?? []) {
    const scene = await storyStageFixture.loadScene!(id);
    expect(scene.id).toBe(id);
    expect(validateNarrativeScene(scene).ok).toBe(true);
    const document = (await loaders[id.replace(/\.(event|before|after)$/, '')]!()).default;
    let last = -1;
    for (const step of scene.steps) {
      expect(step.kind).toBe('line');
      if (step.kind !== 'line') continue;
      const index = document.blocks.findIndex((block) => block.id === step.id);
      expect(index).toBeGreaterThan(last);
      last = index;
      const block = document.blocks[index]!;
      if (block.kind === 'dialogue') expect(step.text).toBe(block.text);
      expect(document.cues.filter((cue) => cue.type === 'trigger').flatMap((cue) => cue.blocks)).not.toContain(step.id);
    }
  }
  const hut = await storyStageFixture.loadScene!('c1.s1.step5.event');
  expect(hut.steps.map((line) => line.kind === 'line' ? line.text : '').join('\n')).toMatch(/4/);
  await expect(storyStageFixture.loadScene!('c1.s2.step1.event')).rejects.toThrow();
});

test('the six-step circuit advances only after accepted results and stops ready at the next-stage boundary', async () => {
  const storyStageFixture = await loadStoryStageFixture();
  const result = createCampaign(storyStageFixture.definition, storyStageFixture.references, { instanceId: 'first-stage-test' });
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  const owner = result.value;
  expect(storyStageFixture.definition.chapters[0]!.stages[0]!.steps.map((step) => step.type))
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
});
