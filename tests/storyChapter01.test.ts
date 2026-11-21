import { beforeAll, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { documents, loaders } from '../src/story/chapters/c1/catalog.js';
import { createStoryCatalog } from '../src/story/storyCatalog.js';
import { validateStoryDocument, type Cue, type StoryDocument } from '../src/story/storyContract.js';
import type { StoryContext, StoryEvent, StoryPredicate } from '../src/story/storyTypes.js';

/**
 * Chapter-local annotation rule. The frozen contract only checks that `entry`
 * references local cues; it does not require every step to declare one.
 */
function assertPlayableStep(document: StoryDocument): void {
  if (document.kind !== 'step') return;
  if (!document.entry || document.entry.length === 0) throw new Error(`${document.id}: step has no entry`);
  const cues = new Map(document.cues.map((cue) => [cue.id, cue]));
  for (const id of document.entry) if (!cues.has(id)) throw new Error(`${document.id}: entry references unknown cue ${id}`);
}

function context(overrides: Partial<StoryContext> = {}): StoryContext {
  return { flags: {}, actors: {}, members: {}, inventory: {}, history: [], results: {}, consumed: [], ...overrides };
}

function cue(document: StoryDocument, suffix: string): Cue {
  const found = document.cues.find((entry) => entry.id.endsWith(suffix));
  if (!found) throw new Error(`${document.id}: missing cue ${suffix}`);
  return found;
}

const loaded = new Map<string, StoryDocument>();
const catalog = createStoryCatalog(loaders);

beforeAll(async () => {
  for (const entry of documents) loaded.set(entry.id, await catalog.load(entry.id));
});

describe('Chapter 1 semantic annotation', () => {
  it('loads and validates every chapter document with exact Markdown bytes', () => {
    expect(loaded.size).toBe(22);
    for (const entry of documents) {
      const document = loaded.get(entry.id)!;
      const result = validateStoryDocument(document);
      expect(result.errors).toEqual([]);
      expect(result.ok).toBe(true);
      const source = readFileSync(join(process.cwd(), entry.source), 'utf8');
      expect(document.blocks.flatMap((block) => block.lines).join('\n')).toBe(source);
      expect(document.source.sha256).toBe(createHash('sha256').update(source).digest('hex'));
      expect(document.source.path).toBe(entry.source);
    }
  });

  it('gives every step a nonempty entry that resolves to local cues', () => {
    for (const entry of documents.filter((item) => item.kind === 'step')) {
      assertPlayableStep(loaded.get(entry.id)!);
    }
  });

  it('backs every combat and rest activity with a specified or declared pending binding', () => {
    let checked = 0;
    for (const entry of documents.filter((item) => item.kind === 'step')) {
      const document = loaded.get(entry.id)!;
      const issues = new Set(document.issues.map((issue) => issue.id));
      for (const cue of document.cues) {
        if (cue.type !== 'activity') continue;
        if (!['combat', 'boss', 'rest'].includes(cue.activityType)) continue;
        checked += 1;
        if (cue.binding.status === 'pending') {
          const binding = cue.binding;
          const issue = document.issues.find((entry) => entry.id === binding.issueId);
          expect(issues.has(binding.issueId)).toBe(true);
          expect(issue?.description.length).toBeGreaterThan(0);
        } else {
          expect(cue.binding.key.length).toBeGreaterThan(0);
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('removes the unannotated-semantics placeholder from every chapter document', () => {
    for (const entry of documents) {
      const document = loaded.get(entry.id)!;
      for (const issue of document.issues) {
        expect(issue.id.endsWith('.semantics')).toBe(false);
        expect(issue.description).not.toMatch(/have not been annotated/i);
      }
    }
  });

  it('evaluates compound conditions and gated alternatives from authored cues', () => {
    const cave = loaded.get('c1.s3.step1')!;
    const condition = cue(cave, 'activity.enter-cave').when as StoryPredicate;
    expect(condition).toBeTypeOf('function');
    expect(condition(context({ flags: { capitulo_1_stage_2_completado: true, cragmaw_guardias_resultado: 'derrotados' } }), {
      type: 'stage.entered', stageId: 'c1.s3',
    })).toBe(true);
    expect(condition(context({ flags: { capitulo_1_stage_2_completado: true, cragmaw_guardias_resultado: 'eludidos' } }), {
      type: 'stage.entered', stageId: 'c1.s3',
    })).toBe(true);
    expect(condition(context({ flags: { cragmaw_guardias_resultado: 'derrotados' } }), {
      type: 'stage.entered', stageId: 'c1.s3',
    })).toBe(false);
    expect(condition(context({ flags: { capitulo_1_stage_2_completado: true, cragmaw_guardias_resultado: 'pendiente' } }), {
      type: 'stage.entered', stageId: 'c1.s3',
    })).toBe(false);

    const guards = loaded.get('c1.s2.step6')!;
    const hide = cue(guards, 'choice.guards');
    if (hide.type !== 'choice') throw new Error('Expected the guard decision to be a choice');
    const hideOption = hide.options.find((option) => option.id.endsWith('option.hide'))!;
    const hideWhen = hideOption.when as StoryPredicate;
    const event: StoryEvent = { type: 'story.advanced', documentId: guards.id, blockId: 'c1.s2.step6.b0001' };
    expect(hideWhen(context({ flags: { cragmaw_alarma_activada: false } }), event)).toBe(true);
    expect(hideWhen(context({ flags: { cragmaw_alarma_activada: true } }), event)).toBe(false);

    const stealth = cue(guards, 'check.stealth');
    if (stealth.type !== 'check') throw new Error('Expected a stealth check');
    expect(stealth.outcomes.find((outcome) => outcome.id.endsWith('success'))?.next)
      .toEqual({ kind: 'step', id: 'c1.s2.step7' });
    const combat = cue(guards, 'activity.combat');
    if (combat.type !== 'activity') throw new Error('Expected a combat activity');
    expect(combat.outcomes?.find((outcome) => outcome.id.endsWith('victory'))?.next)
      .toEqual({ kind: 'step', id: 'c1.s2.step7' });
  });

  it('rejects a scaffold step without an entry under the chapter rule', () => {
    const scaffold = { ...loaded.get('c1.s1.step1')! };
    delete (scaffold as { entry?: string[] }).entry;
    expect(() => assertPlayableStep(scaffold)).toThrow(/no entry/);
  });
});
