import { describe, expect, it } from 'vitest';
import { createStoryCatalog } from '../src/story/storyCatalog.js';
import type { StoryDocument } from '../src/story/storyContract.js';

// Catalog tests concern import selection, not document validation.
const document = (id: string): StoryDocument => ({ schemaVersion: 1, id, kind: 'step', title: id,
  source: { path: 'context/histories/test.md', sha256: '', lineCount: 0 }, blocks: [], cues: [], issues: [] });

describe('on-demand story catalog', () => {
  it('does not load any story on registration and loads only the requested document', async () => {
    const calls: string[] = [];
    const catalog = createStoryCatalog({
      first: async () => { calls.push('first'); return { default: document('first') }; },
      alternate: async () => { calls.push('alternate'); return { default: document('alternate') }; },
      death: async () => { calls.push('death'); return { default: document('death') }; },
    });
    expect(catalog.ids).toEqual(['first', 'alternate', 'death']);
    expect(calls).toEqual([]);
    expect((await catalog.load('first')).id).toBe('first');
    expect(calls).toEqual(['first']);
    await catalog.load('death');
    expect(calls).toEqual(['first', 'death']);
  });
  it('rejects unknown IDs without invoking a loader', async () => {
    let calls = 0;
    const catalog = createStoryCatalog({ first: async () => { calls++; return { default: document('first') }; } });
    await expect(catalog.load('missing')).rejects.toThrow('Unknown story: missing');
    await expect(catalog.load('toString')).rejects.toThrow('Unknown story: toString');
    expect(calls).toBe(0);
  });
  it('reports loading failures without falling back to another chapter', async () => {
    let alternateCalls = 0;
    const catalog = createStoryCatalog({
      first: async () => { throw new Error('Module unavailable'); },
      alternate: async () => { alternateCalls++; return { default: document('alternate') }; },
    });
    await expect(catalog.load('first')).rejects.toThrow('Module unavailable');
    expect(alternateCalls).toBe(0);
  });
  it('rejects a loader returning a different story identity', async () => {
    const catalog = createStoryCatalog({ first: async () => ({ default: document('alternate') }) });
    await expect(catalog.load('first')).rejects.toThrow('Story identity mismatch: first');
  });
});
