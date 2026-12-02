/**
 * Derive campaign steps from authored story documents. The document owns the graph — step order,
 * activity type and routes — while the encounter or rest content is resolved by the content layer.
 * The authored `binding` field is authoring metadata and never gates the run.
 */
import type { CampaignDefinition, CampaignReferences, StepDefinition } from '../campaign/campaignDefinition.js';
import type { Cue, StoryDocument } from '../story/storyDocument.js';

export type StoryActivityType = 'combat' | 'boss' | 'rest' | 'shop' | 'exploration';

function activity(doc: StoryDocument): Extract<Cue, { type: 'activity' }> | undefined {
  return doc.cues.find((cue): cue is Extract<Cue, { type: 'activity' }> => cue.type === 'activity');
}

/**
 * One routed step per authored `kind: 'step'` document, in authored order. The document id is the
 * stable integration key: a combat step asks the content layer for its encounter, a rest step asks
 * for its rest definition, and scene-only documents become events.
 */
export function deriveStageSteps(
  documents: readonly StoryDocument[], options: { readonly nextStageStepId?: string | null } = {},
): readonly StepDefinition[] {
  const steps = documents.filter((doc) => doc.kind === 'step');
  return steps.map((doc, index) => {
    const next = steps[index + 1]?.id ?? options.nextStageStepId ?? null;
    const routes: StepDefinition['routes'] = [{ id: `${doc.id}.next`,
      target: next ? { kind: 'step' as const, id: next } : { kind: 'end' as const } }];
    const type = activity(doc)?.activityType;
    if (type === 'combat' || type === 'boss') return { id: doc.id, type, encounterId: doc.id, routes };
    if (type === 'rest') return { id: doc.id, type: 'rest', restId: doc.id, routes };
    return { id: doc.id, type: 'event', eventId: doc.id, routes };
  });
}

export interface StageDefinitionInput {
  readonly stageId: string;
  readonly stageTitle: string;
  readonly chapterId: string;
  readonly chapterTitle: string;
  readonly contentRevision: string;
  readonly documents: readonly StoryDocument[];
  readonly nextStageStepId?: string | null;
}

/** One stage definition and its capability registries, derived from the authored documents. */
export function deriveStageDefinition(input: StageDefinitionInput): {
  readonly definition: CampaignDefinition; readonly references: CampaignReferences;
} {
  const steps = deriveStageSteps(input.documents, { nextStageStepId: input.nextStageStepId ?? null });
  const definition: CampaignDefinition = { schemaVersion: 1, id: `story-${input.stageId}`,
    contentRevision: input.contentRevision, entryStepId: steps[0]!.id,
    chapters: [{ id: input.chapterId, title: input.chapterTitle,
      stages: [{ id: input.stageId, title: input.stageTitle, steps }] }] };
  const references: CampaignReferences = {
    encounters: new Set(steps.flatMap((step) => step.type === 'combat' || step.type === 'boss' ? [step.encounterId] : [])),
    events: new Set(steps.flatMap((step) => step.type === 'event' ? [step.eventId] : [])),
    rests: new Set(steps.flatMap((step) => step.type === 'rest' ? [step.restId] : [])),
    specials: new Set(), scenes: new Set(),
  };
  return { definition, references };
}
