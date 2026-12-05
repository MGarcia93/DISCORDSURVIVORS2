import { describe, expect, it } from 'vitest';
import { storyCampaignGraph, STORY_CAMPAIGN_ID } from '../src/story/campaignGraph.js';
import { storyIndexRevision } from '../src/story/storyIndex.js';
import { createCampaign } from '../src/campaign/campaignState.js';
import type { CampaignDefinition, StepDefinition } from '../src/campaign/campaignDefinition.js';

const allSteps = (definition: CampaignDefinition): StepDefinition[] =>
  definition.chapters.flatMap((chapter) => chapter.stages.flatMap((stage) => stage.steps));

describe('generated story campaign graph', () => {
  it('builds the whole authored campaign from metadata', () => {
    const { definition } = storyCampaignGraph;
    expect(definition.id).toBe(STORY_CAMPAIGN_ID);
    expect(definition.contentRevision).toBe(storyIndexRevision);
    expect(definition.chapters.map((chapter) => chapter.id)).toEqual(['c1', 'c2', 'c3', 'c4']);
    expect(definition.chapters[0]!.stages.map((stage) => stage.id)).toEqual(['c1.s1', 'c1.s2', 'c1.s3']);
    expect(definition.chapters[0]!.stages[0]!.steps.map((step) => step.type))
      .toEqual(['event', 'combat', 'combat', 'combat', 'event', 'rest']);
    expect(definition.entryStepId).toBe('c1.s1.step1');
  });

  it('routes into the next authored stage instead of a placeholder', () => {
    const last = storyCampaignGraph.definition.chapters[0]!.stages[0]!.steps.at(-1)!;
    expect(last.id).toBe('c1.s1.step6');
    expect(last.routes).toContainEqual({ id: 'c1.s1.step6.next', target: { kind: 'step', id: 'c1.s2.step1' } });
    expect(allSteps(storyCampaignGraph.definition).some((step) => step.id.includes('integration-pending'))).toBe(false);
  });

  it('keeps every route target and capability reference resolvable', () => {
    const { definition, references } = storyCampaignGraph;
    const ids = new Set(allSteps(definition).map((step) => step.id));
    for (const step of allSteps(definition)) {
      for (const route of step.routes) {
        if (route.target.kind === 'step') expect(ids.has(route.target.id), route.target.id).toBe(true);
      }
      if (step.type === 'combat' || step.type === 'boss') expect(references.encounters.has(step.encounterId)).toBe(true);
      if (step.type === 'event') expect(references.events.has(step.eventId)).toBe(true);
      if (step.type === 'rest') expect(references.rests.has(step.restId)).toBe(true);
    }
    const created = createCampaign(definition, references, { instanceId: 'graph-test' });
    expect(created.ok, created.ok ? '' : created.error.message).toBe(true);
  });

  it('represents the unresolved exclusive route as an explicit pending gap', () => {
    const c3s2 = storyCampaignGraph.definition.chapters
      .flatMap((chapter) => chapter.stages).find((stage) => stage.id === 'c3.s2')!;
    const authored = c3s2.steps.filter((step) => !step.id.startsWith('story.gap.'));
    const last = authored.at(-1)!;
    expect(last.routes.some((route) => route.id.endsWith('.route.pending'))).toBe(true);
    const gap = last.routes.find((route) => route.id.endsWith('.route.pending'))!;
    expect(gap.target.kind === 'step' && gap.target.id.startsWith('story.gap.')).toBe(true);
    expect(c3s2.steps.some((step) => step.id === (gap.target.kind === 'step' ? gap.target.id : ''))).toBe(true);
  });

  it('routes c3.s2 into the chosen chapter-3 branch when c3.route is authored', () => {
    const c3s2 = storyCampaignGraph.definition.chapters
      .flatMap((chapter) => chapter.stages).find((stage) => stage.id === 'c3.s2')!;
    const last = c3s2.steps.filter((step) => !step.id.startsWith('story.gap.')).at(-1)!;
    const pick = (value: string) => last.routes.find((route) => route.when?.({ flags: { 'c3.route': value }, choices: {} }));
    expect(pick('thundertree')?.target).toEqual({ kind: 'step', id: 'c3.s3a.step1' });
    expect(pick('wyvern-tor')?.target).toEqual({ kind: 'step', id: 'c3.s3b.step1' });
  });
});
