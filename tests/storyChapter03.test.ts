import { beforeAll, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { documents, loaders } from '../src/story/chapters/c3/catalog.js';
import { createStoryCatalog } from '../src/story/storyCatalog.js';
import { validateStoryDocument, type Cue, type StoryDocument, type Target } from '../src/story/storyContract.js';
import type { StoryContext, StoryEvent } from '../src/story/storyTypes.js';

/**
 * Chapter-local annotation rule. The frozen contract only checks that `entry`
 * references local cues; it does not require every step to declare one.
 */
function assertPlayableStep(document: StoryDocument): void {
  if (document.kind !== 'step') return;
  if (!document.entry || document.entry.length === 0) throw new Error(`${document.id}: step has no entry`);
  const cues = new Set(document.cues.map((cue) => cue.id));
  const steps = new Set(document.entry);
  if (steps.size !== document.entry.length) throw new Error(`${document.id}: entry repeats a cue`);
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

/**
 * The Chapter 3 Markdown lives only in the primary checkout in this repository
 * (it is human-authored and untracked). Prefer this checkout, then fall back to
 * the primary working tree recorded by git; never read a fixed commit.
 */
function readSource(relativePath: string): string {
  const root = process.env.STORY_SOURCE_ROOT ?? process.cwd();
  const local = join(root, relativePath);
  if (existsSync(local)) return readFileSync(local, 'utf8');
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
    cwd: process.cwd(), encoding: 'utf8',
  }).trim();
  const primary = join(dirname(common), relativePath);
  if (existsSync(primary)) return readFileSync(primary, 'utf8');
  throw new Error(`Missing Chapter 3 Markdown source: ${relativePath}`);
}

function nextSteps(document: StoryDocument): string[] {
  const targets: Target[] = [];
  for (const entry of document.cues) {
    if (entry.type === 'choice') for (const option of entry.options) if (option.next) targets.push(option.next);
    if (entry.type === 'check') for (const outcome of entry.outcomes) if (outcome.next) targets.push(outcome.next);
    if (entry.type === 'activity') for (const outcome of entry.outcomes ?? []) if (outcome.next) targets.push(outcome.next);
  }
  return targets.flatMap((target) => (target.kind === 'step' ? [target.id] : []));
}

const loaded = new Map<string, StoryDocument>();
const catalog = createStoryCatalog(loaders);

beforeAll(async () => {
  for (const entry of documents) loaded.set(entry.id, await catalog.load(entry.id));
});

describe('Chapter 3 semantic annotation', () => {
  it('loads and validates every chapter document with exact Markdown bytes', () => {
    expect(documents).toHaveLength(29);
    expect(documents.filter((entry) => entry.kind === 'step')).toHaveLength(24);
    expect(documents.filter((entry) => entry.kind === 'stage-index')).toHaveLength(5);
    expect(loaded.size).toBe(29);
    for (const entry of documents) {
      const document = loaded.get(entry.id)!;
      const result = validateStoryDocument(document);
      expect(result.errors).toEqual([]);
      expect(result.ok).toBe(true);
      expect(result.runtimeReady).toBe(false);
      const source = readSource(entry.source);
      expect(document.blocks.flatMap((block) => block.lines).join('\n')).toBe(source);
      expect(document.source.sha256).toBe(createHash('sha256').update(source).digest('hex'));
      expect(document.source.lineCount).toBe(source.split('\n').length);
      expect(document.source.path).toBe(entry.source);
      expect(document.id).toBe(entry.id);
      expect(document.kind).toBe(entry.kind);
    }
  });

  it('gives every step a nonempty entry that resolves to unique local cues', () => {
    for (const entry of documents.filter((item) => item.kind === 'step')) {
      assertPlayableStep(loaded.get(entry.id)!);
    }
  });

  it('backs every authored activity with a specified or declared pending binding', () => {
    const kinds = new Set<string>();
    let checked = 0;
    for (const entry of documents.filter((item) => item.kind === 'step')) {
      const document = loaded.get(entry.id)!;
      for (const item of document.cues) {
        if (item.type !== 'activity') continue;
        checked += 1;
        kinds.add(item.activityType);
        if (item.binding.status === 'pending') {
          const binding = item.binding;
          const issue = document.issues.find((row) => row.id === binding.issueId);
          expect(issue).toBeDefined();
          expect(issue?.description.length).toBeGreaterThan(0);
        } else {
          expect(item.binding.key.length).toBeGreaterThan(0);
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
    expect([...kinds].sort()).toEqual(['boss', 'combat', 'exploration', 'rest']);
  });

  it('keeps the Stage 3 selection exclusive with exactly two options that rejoin Stage 4', () => {
    const selection = loaded.get('c3.s2.step7')!;
    const routeChoice = cue(selection, 'choice.stage3');
    if (routeChoice.type !== 'choice') throw new Error('Expected the Stage 3 selection to be a choice');
    expect(routeChoice.options).toHaveLength(2);
    expect(routeChoice.options.map((option) => option.next)).toEqual([
      { kind: 'step', id: 'c3.s3a.step1' },
      { kind: 'step', id: 'c3.s3b.step1' },
    ]);

    const reachable = (start: string, desired: string): boolean => {
      const seen = new Set<string>();
      const stack = [start];
      while (stack.length > 0) {
        const id = stack.pop()!;
        if (id === desired) return true;
        if (seen.has(id)) continue;
        seen.add(id);
        const document = loaded.get(id);
        if (!document) continue;
        stack.push(...nextSteps(document));
      }
      return false;
    };
    for (const option of routeChoice.options) {
      if (option.next?.kind !== 'step') throw new Error('Expected a step continuation');
      expect(reachable(option.next.id, 'c3.s4.step1')).toBe(true);
    }
    expect(loaded.get('c3.s4.step1')?.kind).toBe('step');
  });

  it('preserves the Wyvern Tor availability conflict instead of resolving it silently', () => {
    const selection = loaded.get('c3.s2.step7')!;
    const conflict = selection.issues.find((issue) => issue.category === 'source-conflict');
    expect(conflict).toBeDefined();
    expect(conflict?.description).toMatch(/Wyvern Tor/);
    expect(conflict?.description).toMatch(/NO DISPONIBLE|unavailable/i);
    const option = cue(selection, 'choice.stage3');
    if (option.type !== 'choice') throw new Error('Expected the Stage 3 selection to be a choice');
    expect(option.options.some((row) => row.label.includes('Wyvern Tor'))).toBe(true);
  });

  it('scopes the Stage 4 casualty claim to deaths during the chosen Stage 3 route', () => {
    const claim = loaded.get('c3.s4.step1')!;
    const branch = cue(claim, 'branch.stage3-deaths');
    if (branch.type !== 'branch' || typeof branch.condition !== 'function') {
      throw new Error('Expected a stage-scoped history predicate');
    }
    const died = (stageId: string, type: 'sheet.died' = 'sheet.died'): StoryEvent =>
      type === 'sheet.died'
        ? { type: 'sheet.died', memberId: 'member.negro', sheetId: 'sheet.negro' }
        : { type: 'stage.completed', stageId };
    expect(branch.condition(context({
      history: [{ sequence: 1, stageId: 'c3.s3a', event: died('c3.s3a') }],
    }), died('c3.s3a'))).toBe(true);
    expect(branch.condition(context({
      history: [{ sequence: 1, stageId: 'c3.s3b', event: died('c3.s3b') }],
    }), died('c3.s3b'))).toBe(true);
    expect(branch.condition(context({
      history: [{ sequence: 1, stageId: 'c2.s4', event: died('c2.s4') }],
    }), died('c2.s4'))).toBe(false);
    expect(branch.condition(context({
      history: [{ sequence: 1, stageId: 'c3.s3a', event: { type: 'stage.completed', stageId: 'c3.s3a' } }],
    }), died('c3.s3a'))).toBe(false);
    const issue = claim.issues.find((row) => row.id.endsWith('deaths-scope'));
    expect(issue?.category).toBe('binding');
    expect(issue?.description).toMatch(/stage-scoped history/i);
  });

  it('resolves Venomfang and Brughor from engine facts', () => {
    const tower = loaded.get('c3.s3a.step4')!;
    const retreat = tower.issues.find((row) => row.id.endsWith('retreat-threshold'));
    expect(retreat?.description).toMatch(/threshold/i);
    const retreatTrigger = cue(tower, 'trigger.retreat');
    if (retreatTrigger.type !== 'trigger') throw new Error('Expected the retreat trigger');
    if (typeof retreatTrigger.condition !== 'function') throw new Error('Expected an authored retreat condition');
    const enemy: StoryEvent = { type: 'actor.bloodied', encounterId: 'tower', actorId: 'enemy-1' };
    expect(retreatTrigger.condition(context(), enemy)).toBe(true);
    const ally: StoryEvent = { type: 'actor.bloodied', encounterId: 'tower', actorId: 'ally-1' };
    expect(retreatTrigger.condition(context({
      members: { 'member.negro': { present: true, combatActorId: 'ally-1' } } }), ally)).toBe(false);
    const towerText = readFileSync(join(process.cwd(), 'src/story/chapters/c3/s3a-step4.ts'), 'utf8');
    expect(towerText).not.toMatch(/maxHp\s*\*?\s*0?\.5|hp\s*<=\s*maxHp\s*\/\s*2/);

    const cave = loaded.get('c3.s3b.step3')!;
    const order = cave.issues.find((row) => row.id.endsWith('brughor-last'));
    expect(order?.description).toMatch(/last enemy/i);
    const last = cue(cave, 'trigger.brughor-last');
    if (last.type !== 'trigger') throw new Error('Expected the Brughor order trigger');
    if (typeof last.condition !== 'function') throw new Error('Expected an authored Brughor condition');
    const finalBlow: StoryEvent = { type: 'actor.defeated', encounterId: 'cave', actorId: 'enemy-1',
      actorDefinitionId: 'brughor', lastEnemy: true };
    expect(last.condition(context(), finalBlow)).toBe(true);
    const notLast: StoryEvent = { type: 'actor.defeated', encounterId: 'cave', actorId: 'enemy-1',
      actorDefinitionId: 'brughor', lastEnemy: false };
    expect(last.condition(context(), notLast)).toBe(false);
  });

  it('keeps the mercenaries 30% demand as scene text without an economy effect', () => {
    const road = loaded.get('c3.s4.step2')!;
    const issue = road.issues.find((row) => row.id.endsWith('thirty-percent'));
    expect(issue?.description).toMatch(/not charged|no inventory/i);
    expect(road.cues.some((item) => item.type === 'effect'
      && ['exchangeInventory', 'grantReward'].includes(item.command))).toBe(false);
    expect(road.cues.filter((item) => item.type === 'effect')).toEqual([]);
  });

  it('keeps stage indexes as metadata without an entry or fabricated playable cues', () => {
    for (const entry of documents.filter((item) => item.kind === 'stage-index')) {
      const document = loaded.get(entry.id)!;
      expect(document.entry).toBeUndefined();
      expect(document.cues).toEqual([]);
      expect(document.issues.length).toBeGreaterThan(0);
    }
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

  it('continues across documents, including the Chapter 4 pending handoff', () => {
    const post = loaded.get('c3.s1.step7')!;
    expect(nextSteps(post)).toContain('c3.s2.step1');

    const thundertree = loaded.get('c3.s3a.step4')!;
    expect(nextSteps(thundertree)).toContain('c3.s4.step1');

    const wyvern = loaded.get('c3.s3b.step3')!;
    expect(nextSteps(wyvern)).toContain('c3.s4.step1');

    const mine = loaded.get('c3.s4.step3')!;
    const rest = cue(mine, 'activity.rest');
    if (rest.type !== 'activity') throw new Error('Expected the closing rest');
    const handoff = rest.outcomes?.find((outcome) => outcome.next?.kind === 'pending');
    expect(handoff?.next).toEqual({ kind: 'pending', issueId: 'c3.s4.step3.issue.chapter-4-handoff' });
    expect(mine.issues.some((row) => row.id.endsWith('chapter-4-handoff'))).toBe(true);
  });

  it('rejects a scaffold step without an entry under the chapter rule', () => {
    const scaffold = { ...loaded.get('c3.s1.step1')! };
    delete (scaffold as { entry?: string[] }).entry;
    expect(() => assertPlayableStep(scaffold)).toThrow(/no entry/);
  });
});
