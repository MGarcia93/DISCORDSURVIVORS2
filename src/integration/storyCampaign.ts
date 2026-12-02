/**
 * Derive campaign steps from authored story documents. The document owns the graph — step order,
 * activity type and routes — while the encounter or rest content is resolved by the content layer.
 * The authored `binding` field is authoring metadata and never gates the run.
 */
import type { StepDefinition } from '../campaign/campaignDefinition.js';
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
