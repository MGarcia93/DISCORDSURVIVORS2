import { expect, test } from 'vitest';
import { storyCampaignGraph } from '../src/story/campaignGraph.js';
import { EmptyAuthoredScene } from '../src/integration/storyCampaign.js';
import { storyCampaignFixture } from '../web/app/fixtures.js';

const allSteps = storyCampaignGraph.definition.chapters.flatMap((chapter) =>
  chapter.stages.flatMap((stage) => stage.steps));

test('the final rest introduction keeps the two endings for after the rest', async () => {
  const scene = await storyCampaignFixture.loadScene!('c4.s3.step3.before');
  const ids = scene.steps.map((step) => step.id);
  expect(ids).toContain('c4.s3.step3.b0031');
  expect(ids).not.toContain('c4.s3.step3.b0210');
  expect(ids).not.toContain('c4.s3.step3.b0242');
  expect(ids).not.toContain('c4.s3.step3.b0355');
});

async function sceneProblem(stepId: string, sceneId: string): Promise<string | null> {
  try {
    await storyCampaignFixture.loadScene!(sceneId);
    return null;
  } catch (error) {
    if (error instanceof EmptyAuthoredScene) return null;
    return `${stepId}: ${sceneId}: ${error instanceof Error ? error.message : String(error)}`;
  }
}

test('every authored step resolves its content and scenes', async () => {
  const { references } = storyCampaignGraph;
  const problems: string[] = [];
  for (const step of allSteps) {
    if (step.id.startsWith('story.gap.')) continue;
    if (step.type === 'combat' || step.type === 'boss') {
      if (!references.encounters.has(step.encounterId)) problems.push(`${step.id}: missing encounter ${step.encounterId}`);
      if (!storyCampaignFixture.tacticalEncounters?.[step.encounterId]) problems.push(`${step.id}: missing tactical setup ${step.encounterId}`);
    }
    if (step.type === 'rest' && !references.rests.has(step.restId)) problems.push(`${step.id}: missing rest ${step.restId}`);
    if (step.type === 'event' && !references.events.has(step.eventId)) problems.push(`${step.id}: missing event ${step.eventId}`);
    const scenes = [step.beforeSceneId, step.afterSceneId, step.type === 'event' ? step.eventId : undefined]
      .filter((id): id is string => typeof id === 'string');
    for (const sceneId of scenes) {
      const problem = await sceneProblem(step.id, sceneId);
      if (problem) problems.push(problem);
    }
  }
  expect(problems, problems.join('\n')).toEqual([]);
});

test('the campaign graph has no unreachable step and no blocked combat step', () => {
  const byId = new Map(allSteps.map((step) => [step.id, step]));
  const reachable = new Set<string>();
  const queue = [storyCampaignGraph.definition.entryStepId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (reachable.has(id)) continue;
    reachable.add(id);
    for (const route of byId.get(id)?.routes ?? []) {
      if (route.target.kind === 'step') queue.push(route.target.id);
    }
  }
  expect(allSteps.filter((step) => !reachable.has(step.id)).map((step) => step.id)).toEqual([]);
  const blocked = Object.keys(storyCampaignFixture.unavailableSteps ?? {})
    .filter((id) => !id.startsWith('story.gap.'));
  expect(blocked).toEqual([]);
});
