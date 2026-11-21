import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { validateStoryDocument, type StoryDocument } from '../src/story/storyContract.js';

function fixture(): StoryDocument {
  const lines = ['# Scene', '**Negro:** ¿Vamos?', ''];
  return {
    schemaVersion: 1, id: 'test.scene', kind: 'step', title: 'Scene',
    source: { path: 'context/histories/test.md', sha256: createHash('sha256').update(lines.join('\n')).digest('hex'), lineCount: 3 },
    blocks: [
      { id: 'test.scene.b001', kind: 'heading', startLine: 1, lines: [lines[0]!] },
      { id: 'test.scene.b002', kind: 'dialogue', startLine: 2, lines: [lines[1]!], speaker: { id: 'member.negro', label: 'Negro' }, text: '¿Vamos?' },
      { id: 'test.scene.b003', kind: 'blank', startLine: 3, lines: [''] },
    ], cues: [], issues: [],
  };
}

describe('story authoring contract', () => {
  it('accepts lossless Spanish dialogue independently of combat content', () => {
    const result = validateStoryDocument(fixture());
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.runtimeReady).toBe(false);
  });
  it('rejects unsupported versions and unknown document fields', () => {
    expect(validateStoryDocument({ ...fixture(), schemaVersion: 2 }).ok).toBe(false);
    expect(validateStoryDocument({ ...fixture(), code: 'run()' }).ok).toBe(false);
  });
  it('rejects duplicate identities and gaps in source coverage', () => {
    const duplicate = fixture();
    duplicate.blocks[1]!.id = duplicate.blocks[0]!.id;
    expect(validateStoryDocument(duplicate).ok).toBe(false);
    const gap = fixture();
    gap.blocks[1]!.startLine = 3;
    expect(validateStoryDocument(gap).ok).toBe(false);
  });
  it('rejects source changes, even when the dialogue sounds equivalent', () => {
    const changed = fixture();
    changed.blocks[1]!.lines = ['**Negro:** Vamos.'];
    expect(validateStoryDocument(changed).ok).toBe(false);
  });
  it('rejects traversal and non-story source paths', () => {
    expect(validateStoryDocument({ ...fixture(), source: { ...fixture().source, path: '../secret.md' } }).ok).toBe(false);
  });
  it('accepts condition callbacks without executing them during validation', () => {
    const doc = fixture();
    let calls = 0;
    doc.cues.push({ id: 'test.scene.branch', type: 'branch', sourceBlocks: ['test.scene.b002'],
      condition: () => { calls++; return true; }, thenBlocks: ['test.scene.b002'], elseBlocks: [] });
    expect(validateStoryDocument(doc).ok).toBe(true);
    expect(calls).toBe(0);
    doc.cues[0] = { ...doc.cues[0], thenBlocks: ['missing'] } as StoryDocument['cues'][number];
    expect(validateStoryDocument(doc).ok).toBe(false);
    expect(validateStoryDocument({ ...fixture(), cues: [{ id: 'x', type: 'branch', sourceBlocks: [], condition: 'eval(x)' }] }).ok).toBe(false);
  });
  it('supports multiple nested conditions over state and a typed event', () => {
    const condition: import('../src/story/storyTypes.js').StoryPredicate = (context, event) =>
      event.type === 'encounter.completed' && event.encounterId === 'spectator' &&
      event.outcome === 'victory' && context.flags['mormesk.questAccepted'] === true &&
      context.actors['mormesk']?.status === 'alive';
    const context = { flags: { 'mormesk.questAccepted': true }, actors: { mormesk: { status: 'alive' as const } },
      members: {}, inventory: {}, history: [], results: {}, consumed: [] };
    const event = { type: 'encounter.completed' as const, encounterId: 'spectator', outcome: 'victory' as const };
    expect(condition(context, event)).toBe(true);
    expect(condition({ ...context, flags: {} }, event)).toBe(false);
    expect(condition({ ...context, actors: {} }, event)).toBe(false);
    expect(condition(context, { ...event, outcome: 'released' })).toBe(false);
  });
  it('accepts an explicit unresolved binding but never calls it runtime-ready', () => {
    const doc = fixture();
    doc.issues.push({ id: 'test.scene.binding', category: 'binding', description: 'Encounter content has not been assigned.', sourceBlocks: ['test.scene.b002'] });
    doc.cues.push({ id: 'test.scene.fight', type: 'activity', sourceBlocks: ['test.scene.b002'], activityType: 'combat', binding: { status: 'pending', issueId: 'test.scene.binding' } });
    const result = validateStoryDocument(doc);
    expect(result.ok).toBe(true);
    expect(result.runtimeReady).toBe(false);
    expect(result.pendingIssues).toEqual(['test.scene.binding']);
    doc.issues = [];
    expect(validateStoryDocument(doc).ok).toBe(false);
  });
  it('represents a choice with explicit continuations and rejects repeated options', () => {
    const doc = fixture();
    doc.cues.push({ id: 'test.scene.choice', type: 'choice', sourceBlocks: ['test.scene.b002'], options: [
      { id: 'go', label: 'Ir', blocks: ['test.scene.b002'], next: { kind: 'block', id: 'test.scene.b003' } },
      { id: 'stay', label: 'Quedarse', blocks: [], next: { kind: 'end' } },
    ] });
    expect(validateStoryDocument(doc).ok).toBe(true);
    const choice = doc.cues[0]!;
    if (choice.type === 'choice') choice.options[1]!.id = 'go';
    expect(validateStoryDocument(doc).ok).toBe(false);
  });
  it('distinguishes a conditional effect from a narrative line and rejects arbitrary code', () => {
    const doc = fixture();
    doc.cues.push({ id: 'test.scene.flag', type: 'effect', sourceBlocks: ['test.scene.b002'], command: 'setFlag', parameters: { key: 'route.chosen', value: true } });
    expect(validateStoryDocument(doc).ok).toBe(true);
    expect(validateStoryDocument({ ...doc, cues: [{ ...doc.cues[0], command: 'eval' }] }).ok).toBe(false);
  });
  it('validates ordered cue references and repeat scope without executing rules', () => {
    const doc = fixture();
    doc.cues.push({ id: 'test.scene.reward', type: 'effect', sourceBlocks: ['test.scene.b002'],
      command: 'grantReward', parameters: { rewardId: 'test.reward' } });
    doc.cues.push({ id: 'test.scene.trigger', type: 'trigger', sourceBlocks: ['test.scene.b002'],
      event: 'encounter.completed', scope: 'campaign', once: true, blocks: ['test.scene.b002'],
      sequence: ['test.scene.reward'], condition: (_ctx, event) => event.type === 'encounter.completed' && event.outcome === 'victory' });
    expect(validateStoryDocument(doc).ok).toBe(true);
    const trigger = doc.cues[1]!;
    if (trigger.type === 'trigger') trigger.sequence = ['missing'];
    expect(validateStoryDocument(doc).ok).toBe(false);
  });
  it('rejects unsupported events and cyclic automatic action sequences', () => {
    const trigger = { id: 'test.scene.trigger', type: 'trigger', sourceBlocks: ['test.scene.b002'],
      event: 'unknown.event', scope: 'encounter', once: false, blocks: ['test.scene.b002'] };
    expect(validateStoryDocument({ ...fixture(), cues: [trigger] }).ok).toBe(false);
    expect(validateStoryDocument({ ...fixture(), cues: [{ ...trigger, event: 'turn.ended', sequence: [trigger.id] }] }).ok).toBe(false);
  });
  it('declares a playable entry sequence separately from source-only blocks', () => {
    const doc = fixture();
    doc.cues.push({ id: 'test.scene.opening', type: 'scene', sourceBlocks: ['test.scene.b002'], blocks: ['test.scene.b002'] });
    doc.entry = ['test.scene.opening'];
    expect(validateStoryDocument(doc).ok).toBe(true);
    doc.entry = ['test.scene.missing'];
    expect(validateStoryDocument(doc).ok).toBe(false);
  });
});
