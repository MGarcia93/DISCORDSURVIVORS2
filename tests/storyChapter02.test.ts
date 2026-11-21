import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import {
  validateStoryDocument,
  type StoryDocument,
  type Target,
} from '../src/story/storyContract.js';
import { createStoryCatalog } from '../src/story/storyCatalog.js';
import { loaders, documents } from '../src/story/chapters/c2/catalog.js';
import type { StoryContext, StoryEvent } from '../src/story/storyTypes.js';

const catalog = createStoryCatalog(loaders);
const stageIds = new Set(['c2.s1', 'c2.s2', 'c2.s3', 'c2.s4']);

async function loadChapter(): Promise<StoryDocument[]> {
  const loaded: StoryDocument[] = [];
  for (const entry of documents) loaded.push(await catalog.load(entry.id));
  return loaded;
}

/** The test's own playable-entry rule, shared so a scaffold can be checked against it. */
function entryProblems(doc: StoryDocument): string[] {
  if (doc.kind !== 'step') return [];
  if (!doc.entry || doc.entry.length === 0) return ['missing entry'];
  const cueIds = new Set(doc.cues.map((cue) => cue.id));
  return doc.entry.filter((id) => !cueIds.has(id)).map((id) => `unknown entry cue ${id}`);
}

function context(overrides: Partial<StoryContext> = {}): StoryContext {
  return { flags: {}, actors: {}, members: {}, inventory: {}, history: [], results: {}, consumed: [], ...overrides };
}

const event: StoryEvent = { type: 'story.advanced', documentId: 'c2.test', blockId: 'c2.test.b0001' };

function targets(doc: StoryDocument): Target[] {
  const result: Target[] = [];
  for (const cue of doc.cues) {
    if (cue.type === 'choice') for (const option of cue.options) if (option.next) result.push(option.next);
    if (cue.type === 'check' || cue.type === 'activity') {
      for (const outcome of cue.outcomes ?? []) if (outcome.next) result.push(outcome.next);
    }
  }
  return result;
}

describe('Chapter 2 authored semantics', () => {
  it('loads all 26 steps and 4 indexes with exact Markdown fidelity', async () => {
    expect(documents).toHaveLength(30);
    expect(documents.filter((entry) => entry.kind === 'step')).toHaveLength(26);
    expect(documents.filter((entry) => entry.kind === 'stage-index')).toHaveLength(4);
    for (const entry of documents) {
      const doc = await catalog.load(entry.id);
      const validation = validateStoryDocument(doc);
      expect(validation.errors, entry.id).toEqual([]);
      expect(validation.ok, entry.id).toBe(true);
      expect(validation.runtimeReady, entry.id).toBe(false);
    }
    for (const entry of documents) {
      const doc = await catalog.load(entry.id);
      const source = readFileSync(join(process.cwd(), entry.source), 'utf8');
      expect(doc.blocks.flatMap((block) => block.lines).join('\n'), entry.id).toBe(source);
      expect(doc.source.sha256, entry.id).toBe(createHash('sha256').update(source).digest('hex'));
      expect(doc.source.path, entry.id).toBe(entry.source);
      expect(doc.id, entry.id).toBe(entry.id);
      expect(doc.kind, entry.id).toBe(entry.kind);
    }
  });

  it('replaces every scaffold semantics placeholder with authored cues or notes', async () => {
    const docs = await loadChapter();
    for (const doc of docs) {
      expect(doc.issues.map((issue) => issue.id), doc.id).not.toContain(`${doc.id}.semantics`);
    }
  });

  it('gives every step an ordered entry that resolves to local cues', async () => {
    const docs = await loadChapter();
    for (const doc of docs) {
      expect(entryProblems(doc), doc.id).toEqual([]);
    }
    const scaffold = { ...docs.find((doc) => doc.id === 'c2.s1.step1')! };
    delete (scaffold as { entry?: string[] }).entry;
    expect(entryProblems(scaffold)).toContain('missing entry');
  });

  it('keeps stage indexes metadata-only with no playable entry', async () => {
    const docs = await loadChapter();
    for (const doc of docs.filter((item) => item.kind === 'stage-index')) {
      expect(doc.entry, doc.id).toBeUndefined();
      expect(doc.cues, doc.id).toEqual([]);
      expect(doc.issues.length, doc.id).toBeGreaterThan(0);
    }
  });

  it('resolves every activity binding to a declared pending issue', async () => {
    const docs = await loadChapter();
    const seen = new Set<string>();
    for (const doc of docs) {
      const issues = new Set(doc.issues.map((issue) => issue.id));
      for (const cue of doc.cues) {
        if (cue.type !== 'activity') continue;
        seen.add(cue.activityType);
        if (cue.binding.status === 'pending') {
          expect(issues.has(cue.binding.issueId), `${doc.id} ${cue.id}`).toBe(true);
        } else {
          expect(cue.binding.key.length, `${doc.id} ${cue.id}`).toBeGreaterThan(0);
        }
      }
    }
    expect(seen).toEqual(new Set(['combat', 'boss', 'rest', 'shop', 'exploration']));
  });

  it('resolves local and cross-document continuations', async () => {
    const docs = await loadChapter();
    const steps = new Set(docs.filter((doc) => doc.kind === 'step').map((doc) => doc.id));
    for (const doc of docs) {
      const issues = new Set(doc.issues.map((issue) => issue.id));
      for (const target of targets(doc)) {
        if (target.kind === 'step') expect(steps.has(target.id), `${doc.id} -> ${target.id}`).toBe(true);
        else if (target.kind === 'stage') expect(stageIds.has(target.id), `${doc.id} -> ${target.id}`).toBe(true);
        else if (target.kind === 'pending') expect(issues.has(target.issueId), `${doc.id} -> ${target.issueId}`).toBe(true);
      }
    }
  });

  it('links the three authored stage handoffs and the Chapter 3 handoff', async () => {
    const docs = await loadChapter();
    const byId = new Map(docs.map((doc) => [doc.id, doc]));
    expect(targets(byId.get('c2.s1.step6')!)).toEqual(expect.arrayContaining([{ kind: 'step', id: 'c2.s2.step1' }]));
    expect(targets(byId.get('c2.s2.step7')!)).toEqual(expect.arrayContaining([{ kind: 'step', id: 'c2.s3.step1' }]));
    expect(targets(byId.get('c2.s3.step7')!)).toEqual(expect.arrayContaining([{ kind: 'step', id: 'c2.s4.step1' }]));
    const handoff = targets(byId.get('c2.s4.step6')!).filter((target) => target.kind === 'pending');
    expect(handoff.length).toBeGreaterThan(0);
  });

  it('evaluates a compound callback over authored party state', async () => {
    const docs = await loadChapter();
    const cue = docs.find((doc) => doc.id === 'c2.s2.step1')!.cues.find((item) => item.id === 'c2.s2.step1.deaths23');
    if (!cue || cue.type !== 'branch' || typeof cue.condition !== 'function') throw new Error('missing compound branch');
    const condition = cue.condition;
    expect(condition(context({ flags: { 'c2.partyDeaths': 2 } }), event)).toBe(true);
    expect(condition(context({ flags: { 'c2.partyDeaths': 3 } }), event)).toBe(true);
    expect(condition(context({ flags: { 'c2.partyDeaths': 4 } }), event)).toBe(false);
    expect(condition(context({ flags: { 'c2.partyDeaths': 1 } }), event)).toBe(false);
  });

  it('gates an alternative scene instead of playing every branch at once', async () => {
    const docs = await loadChapter();
    const cue = docs.find((doc) => doc.id === 'c2.s2.step2')!.cues.find((item) => item.id === 'c2.s2.step2.fame');
    if (!cue || cue.type !== 'branch' || typeof cue.condition !== 'function') throw new Error('missing gated scene');
    expect(cue.thenBlocks.length).toBeGreaterThan(0);
    expect(cue.elseBlocks.length).toBeGreaterThan(0);
    const alive = context({ members: { 'member.negro': { present: true, sheetAlive: true } } });
    const dead = context({ members: { 'member.negro': { present: false, sheetAlive: false } } });
    expect(cue.condition(alive, event)).toBe(true);
    expect(cue.condition(dead, event)).toBe(false);
  });

  it('models capture and escape as distinct outcomes, never as defeat', async () => {
    const docs = await loadChapter();
    const boss = docs.find((doc) => doc.id === 'c2.s4.step4')!;
    const outcomeIds = boss.cues.flatMap((cue) => (cue.type === 'activity' ? (cue.outcomes ?? []).map((outcome) => outcome.id) : []));
    const optionIds = boss.cues.flatMap((cue) => (cue.type === 'choice' ? cue.options.map((option) => option.id) : []));
    expect(outcomeIds.some((id) => id.endsWith('.escaped'))).toBe(true);
    expect(optionIds.some((id) => id.endsWith('.capture'))).toBe(true);
    expect(outcomeIds.some((id) => id.endsWith('.capture'))).toBe(false);
    expect(boss.cues.some((cue) => cue.type === 'trigger' && cue.event === 'actor.defeated')).toBe(false);
  });
});
