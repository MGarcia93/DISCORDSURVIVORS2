import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateStoryDocument, type Cue, type StoryDocument } from '../src/story/storyContract.js';
import { createStoryCatalog } from '../src/story/storyCatalog.js';
import { documents, loaders } from '../src/story/chapters/c4/catalog.js';
import type { StoryContext, StoryEvent } from '../src/story/storyTypes.js';

const catalog = createStoryCatalog(loaders);
const ids = documents.map((entry) => entry.id);

async function loadAll(): Promise<Map<string, StoryDocument>> {
  const loaded = new Map<string, StoryDocument>();
  for (const id of ids) loaded.set(id, await catalog.load(id));
  return loaded;
}

function cue(document: StoryDocument, id: string): Cue {
  const found = document.cues.find((entry) => entry.id === id);
  if (!found) throw new Error(`Missing cue ${id} in ${document.id}`);
  return found;
}

function predicate(value: Cue): (context: StoryContext, event: StoryEvent) => boolean {
  if (value.type === 'branch' && typeof value.condition === 'function') return value.condition;
  if (value.type === 'trigger' && typeof value.condition === 'function') return value.condition;
  if (typeof value.when === 'function') return value.when;
  throw new Error(`Cue ${value.id} has no executable predicate`);
}

function context(overrides: Partial<StoryContext> = {}): StoryContext {
  return {
    flags: {},
    actors: {},
    members: {},
    inventory: {},
    history: [],
    results: {},
    consumed: [],
    ...overrides,
  };
}

function completed(encounterId: string, outcome: 'victory' | 'defeat' | 'escaped' | 'captured' | 'released' | 'avoided' = 'victory'): StoryEvent {
  return { type: 'encounter.completed', encounterId, outcome };
}

describe('Chapter 4 authored semantics', () => {
  it('loads every document through the catalog and validates source bytes', async () => {
    const loaded = await loadAll();
    expect(loaded.size).toBe(16);
    for (const id of ids) {
      const document = loaded.get(id);
      if (!document) throw new Error(`Catalog did not load ${id}`);
      const result = validateStoryDocument(document);
      expect(result.errors).toEqual([]);
      expect(result.ok).toBe(true);
      expect(result.runtimeReady).toBe(false);
      expect(result.pendingIssues).not.toContain(`${id}.semantics`);
      const bytes = document.blocks.flatMap((block) => block.lines).join('\n');
      expect(bytes.split('\n')).toHaveLength(document.source.lineCount);
      expect(createHash('sha256').update(bytes, 'utf8').digest('hex')).toBe(document.source.sha256);
      const sourcePath = join(process.cwd(), document.source.path);
      if (existsSync(sourcePath)) expect(readFileSync(sourcePath, 'utf8')).toBe(bytes);
    }
  });

  it('gives every step a nonempty entry that resolves to local cues', async () => {
    const loaded = await loadAll();
    for (const document of loaded.values()) {
      if (document.kind !== 'step') continue;
      const entry = document.entry;
      expect(entry, `${document.id} needs an entry`).toBeDefined();
      if (!entry) continue;
      expect(entry.length).toBeGreaterThan(0);
      const known = new Set(document.cues.map((item) => item.id));
      for (const item of entry) expect(known.has(item), `${document.id} entry ${item}`).toBe(true);
      expect(document.cues.some((item) => item.type === 'scene')).toBe(true);
    }
  });

  it('keeps stage indexes metadata-only', async () => {
    const loaded = await loadAll();
    for (const document of loaded.values()) {
      if (document.kind !== 'stage-index') continue;
      expect(document.cues, `${document.id} must not fabricate cues`).toHaveLength(0);
      expect(document.entry, `${document.id} must not fabricate an entry`).toBeUndefined();
    }
  });

  it('scopes every cue and issue identity to its document', async () => {
    const loaded = await loadAll();
    const all = new Set<string>();
    for (const document of loaded.values()) {
      for (const item of [...document.cues, ...document.issues]) {
        expect(item.id.startsWith(`${document.id}.`), item.id).toBe(true);
        expect(all.has(item.id), `Duplicate ${item.id}`).toBe(false);
        all.add(item.id);
      }
    }
  });

  it('declares every activity binding as specified or pending', async () => {
    const loaded = await loadAll();
    for (const document of loaded.values()) {
      const issueIds = new Set(document.issues.map((issue) => issue.id));
      for (const item of document.cues) {
        if (item.type !== 'activity') continue;
        expect(['specified', 'pending']).toContain(item.binding.status);
        if (item.binding.status === 'pending') expect(issueIds.has(item.binding.issueId), item.id).toBe(true);
      }
      if (document.kind === 'step') {
        expect(document.cues.some((item) => item.type === 'activity'), `${document.id} activity`).toBe(true);
      }
    }
  });

  it('distinguishes a released spectator from a defeated one in the Mormesk reward', async () => {
    const loaded = await loadAll();
    const step = loaded.get('c4.s2.step5');
    if (!step) throw new Error('Missing c4.s2.step5');
    const reward = predicate(cue(step, 'c4.s2.step5.mormesk-reward'));
    const event = completed('spectator');
    const base = {
      'c4.mormesk.exists': true,
      'c4.mormesk.questAccepted': true,
    };

    expect(reward(context({ flags: { ...base, 'c4.spectator.defeated': true } }), event)).toBe(true);
    expect(reward(context({ flags: { ...base, 'c4.spectator.released': true } }), completed('spectator', 'released'))).toBe(false);
    expect(reward(context({ flags: { ...base, 'c4.spectator.defeated': true, 'c4.spectator.released': true } }), event)).toBe(false);
    expect(reward(context({ flags: { 'c4.mormesk.exists': true, 'c4.spectator.defeated': true } }), event)).toBe(false);
    expect(reward(context({ flags: { 'c4.mormesk.questAccepted': true, 'c4.spectator.defeated': true } }), event)).toBe(false);
  });

  it('opens the forge only after the spectator is defeated or released', async () => {
    const loaded = await loadAll();
    const step = loaded.get('c4.s2.step5');
    if (!step) throw new Error('Missing c4.s2.step5');
    const access = predicate(cue(step, 'c4.s2.step5.forge-access'));

    expect(access(context({ flags: { 'c4.spectator.defeated': true } }), completed('spectator'))).toBe(true);
    expect(access(context({ flags: { 'c4.spectator.released': true } }), completed('spectator', 'released'))).toBe(true);
    expect(access(context({ flags: { 'c4.spectator.guarding': true } }), completed('spectator'))).toBe(false);
    expect(access(context(), completed('spectator'))).toBe(false);
  });

  it('lets a dead sheet participate in cinematics without granting combat eligibility', async () => {
    const loaded = await loadAll();
    const step = loaded.get('c4.s3.step3');
    if (!step) throw new Error('Missing c4.s3.step3');
    const cinematic = predicate(cue(step, 'c4.s3.step3.final-portraits'));

    const deadSheet = context({ members: { 'member.negro': { present: true, sheetId: 'negro', sheetAlive: false } } });
    const livingSheet = context({ members: { 'member.negro': { present: true, sheetId: 'negro', sheetAlive: true } } });
    const absent = context({ members: { 'member.negro': { present: false } } });

    expect(cinematic(deadSheet, completed('campaign'))).toBe(true);
    expect(cinematic(livingSheet, completed('campaign'))).toBe(true);
    expect(cinematic(absent, completed('campaign'))).toBe(false);
  });

  it('requires Nezznar to be alive and able to speak for his terminal scene', async () => {
    const loaded = await loadAll();
    const step = loaded.get('c4.s3.step2');
    if (!step) throw new Error('Missing c4.s3.step2');
    const canSpeak = predicate(cue(step, 'c4.s3.step2.nezznar-can-speak'));
    const allDisabled = predicate(cue(step, 'c4.s3.step2.all-enemies-disabled'));
    const event = completed('nezznar');

    const spiders = { 'giant-spider-1': { status: 'dead' as const }, 'giant-spider-2': { status: 'captured' as const } };
    expect(canSpeak(context({ actors: { ...spiders, nezznar: { status: 'alive', canSpeak: true, active: false } } }), event)).toBe(true);
    expect(canSpeak(context({ actors: { ...spiders, nezznar: { status: 'alive', canSpeak: false, active: false } } }), event)).toBe(false);
    expect(canSpeak(context({ actors: { ...spiders, nezznar: { status: 'alive', canSpeak: true, active: true } } }), event)).toBe(false);
    expect(canSpeak(context({ actors: { ...spiders, nezznar: { status: 'unconscious' } } }), event)).toBe(false);
    expect(canSpeak(context({ actors: { ...spiders, nezznar: { status: 'captured' } } }), event)).toBe(false);
    expect(canSpeak(context({ actors: { ...spiders, nezznar: { status: 'dead' } } }), event)).toBe(false);

    expect(allDisabled(context({
      actors: {
        nezznar: { status: 'unconscious' },
        'giant-spider-1': { status: 'dead' },
        'giant-spider-2': { status: 'captured' },
      },
    }), event)).toBe(true);
    expect(allDisabled(context({
      actors: {
        nezznar: { status: 'alive' },
        'giant-spider-1': { status: 'dead' },
        'giant-spider-2': { status: 'dead' },
      },
    }), event)).toBe(false);
  });

  it('links stage boundaries and declares the pending campaign completion', async () => {
    const loaded = await loadAll();
    const transitions: string[] = [];
    for (const document of loaded.values()) {
      for (const item of document.cues) {
        if (item.type === 'effect' && item.command === 'completeStep') {
          const next = item.parameters.nextDocument;
          if (typeof next === 'string') transitions.push(`${document.id}->${next}`);
        }
      }
    }
    expect(transitions).toContain('c4.s1.step5->c4.s2.step1');
    expect(transitions).toContain('c4.s2.step5->c4.s3.step1');

    const ending = loaded.get('c4.s3.step3');
    if (!ending) throw new Error('Missing c4.s3.step3');
    const completion = cue(ending, 'c4.s3.step3.complete-campaign');
    expect(completion.type).toBe('effect');
    if (completion.type !== 'effect') return;
    expect(completion.command).toBe('completeCampaign');
    expect(completion.binding?.status).toBe('pending');
    if (completion.binding?.status === 'pending') {
      const issueId = completion.binding.issueId;
      expect(ending.issues.some((issue) => issue.id === issueId)).toBe(true);
    }
    expect(JSON.stringify(ending)).not.toContain('c5.');
    for (const document of loaded.values()) {
      expect(JSON.stringify(document)).not.toContain('c5.');
    }
  });

  it('removes the semantic placeholder from every Chapter 4 document', async () => {
    const loaded = await loadAll();
    for (const document of loaded.values()) {
      expect(document.issues.some((issue) => issue.id.endsWith('.semantics')), document.id).toBe(false);
    }
  });
});
