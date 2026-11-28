import { expect, test } from 'vitest';
import { createCampaign } from '../src/campaign/campaignState.js';
import { appFixtures } from '../web/app/fixtures.js';

const fixture = appFixtures[0]!;
function fresh() {
  const result = createCampaign(fixture.definition, fixture.references, { instanceId: 'saved-run' });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
function start(owner: ReturnType<typeof fresh>) {
  const view = owner.view();
  const result = owner.startHandler.prepare({ schemaVersion: 1, id: 'start', sessionId: 'test', type: 'activity.start',
    target: { owner: 'campaign', instanceId: view.instanceId, expectedRevision: view.revision },
    payload: { nodeId: view.availableStepId! } });
  if (!result.ok) throw new Error(result.message);
  result.commit();
}
test('checkpoint round trip preserves ordinal and does not replay route predicates', () => {
  const owner = fresh();
  start(owner);
  expect(owner.checkpoint()).toBeNull();
  const view = owner.view();
  const done = owner.prepareResult({ instanceId: view.instanceId, expectedRevision: view.revision,
    activityInstanceId: view.activeActivity!.id, method: 'completed' });
  if (!done.ok) throw new Error(done.message);
  done.commit();
  const saved = JSON.parse(JSON.stringify(owner.checkpoint()));
  const restored = createCampaign(fixture.definition, fixture.references, { instanceId: view.instanceId, checkpoint: saved });
  expect(restored.ok).toBe(true);
  if (!restored.ok) return;
  expect(restored.value.view()).toEqual(owner.view());
  start(restored.value);
  expect(restored.value.view().activeActivity!.id).toBe('saved-run.activity.2');
});
test('invalid checkpoint cannot replace or mutate the owner', () => {
  const owner = fresh();
  const before = JSON.stringify(owner.view());
  for (const mutate of [
    (c: any) => { c.activityCounter = 10; },
    (c: any) => { c.view.nodes['unknown'] = 'resolved'; },
    (c: any) => { c.view.phase = 'active'; },
    (c: any) => { c.view.contentRevision = 'old'; },
  ]) {
    const candidate = JSON.parse(JSON.stringify(owner.checkpoint()));
    mutate(candidate);
    expect(createCampaign(fixture.definition, fixture.references, { instanceId: 'saved-run', checkpoint: candidate }).ok).toBe(false);
    expect(JSON.stringify(owner.view())).toBe(before);
  }
});

test('restoring an actual resolved route never evaluates its callback again', () => {
  let calls = 0;
  const definition = { ...fixture.definition, chapters: fixture.definition.chapters.map((chapter) => ({ ...chapter,
    stages: chapter.stages.map((stage) => ({ ...stage, steps: stage.steps.map((step) => ({ ...step,
      routes: [{ ...step.routes[0]!, when: () => { calls++; return true; } },
        { id: `${step.id}.fallback`, target: { kind: 'end' as const } }],
    })) })),
  })) };
  const made = createCampaign(definition, fixture.references, { instanceId: 'saved-run' });
  if (!made.ok) throw new Error(made.error.message);
  start(made.value);
  const v = made.value.view();
  const done = made.value.prepareResult({ instanceId: v.instanceId, expectedRevision: v.revision,
    activityInstanceId: v.activeActivity!.id, method: 'completed' });
  if (!done.ok) throw new Error(done.message);
  done.commit();
  expect(calls).toBe(1);
  const saved = made.value.checkpoint();
  const restored = createCampaign(definition, fixture.references, { instanceId: 'saved-run', checkpoint: saved });
  expect(restored.ok).toBe(true);
  expect(calls).toBe(1);
  if (restored.ok) expect(restored.value.checkpoint()).toEqual(saved);
});
