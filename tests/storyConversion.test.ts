import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { validateStoryDocument } from '../src/story/storyContract.js';
import { createStoryCatalog } from '../src/story/storyCatalog.js';
import { loaders as c1, documents as c1Documents } from '../src/story/chapters/c1/catalog.js';
import { loaders as c2, documents as c2Documents } from '../src/story/chapters/c2/catalog.js';
import { loaders as c3, documents as c3Documents } from '../src/story/chapters/c3/catalog.js';
import { loaders as c4, documents as c4Documents } from '../src/story/chapters/c4/catalog.js';
import { loaders as global, documents as globalDocuments } from '../src/story/chapters/global/catalog.js';
import { campaignStages, exclusiveRouteOptions, exclusiveRoutes, globalScenes, stageTransitions } from '../src/story/campaign.js';

const chapters = [
  { name: 'c1', loaders: c1, documents: c1Documents, steps: 19, indexes: 3, modules: 22 },
  { name: 'c2', loaders: c2, documents: c2Documents, steps: 26, indexes: 4, modules: 30 },
  { name: 'c3', loaders: c3, documents: c3Documents, steps: 24, indexes: 5, modules: 29 },
  { name: 'c4', loaders: c4, documents: c4Documents, steps: 13, indexes: 3, modules: 16 },
  { name: 'global', loaders: global, documents: globalDocuments, steps: 0, indexes: 0, modules: 1 },
] as const;

const all = chapters.flatMap((chapter) => chapter.documents.map((entry) => ({ ...entry, chapter: chapter.name })));
const docs = new Map(all.map((entry) => [entry.id, entry]));

describe('authored campaign conversion', () => {
  it('covers every authored source exactly once', () => {
    expect(all).toHaveLength(98);
    expect(new Set(all.map((entry) => entry.id)).size).toBe(98);
    for (const chapter of chapters) {
      const entries = chapter.documents;
      expect(entries.filter((entry) => entry.kind === 'step')).toHaveLength(chapter.steps);
      expect(entries.filter((entry) => entry.kind === 'stage-index')).toHaveLength(chapter.indexes);
      expect(chapter.loaders && Object.keys(chapter.loaders)).toHaveLength(chapter.modules);
    }
    expect(all.filter((entry) => entry.kind === 'step')).toHaveLength(82);
    expect(all.filter((entry) => entry.kind === 'stage-index')).toHaveLength(15);
  });

  it('preserves every source byte and declares unresolved semantics', async () => {
    for (const chapter of chapters) {
      for (const entry of chapter.documents) {
        const catalog = createStoryCatalog(chapter.loaders);
        const document = await catalog.load(entry.id);
        const result = validateStoryDocument(document);
        expect(result.errors).toEqual([]);
        expect(result.ok).toBe(true);
        expect(result.runtimeReady).toBe(false);
        const source = readFileSync(join(process.cwd(), entry.source), 'utf8');
        expect(document.blocks.flatMap((block) => block.lines).join('\n')).toBe(source);
        expect(document.source.sha256).toBe(createHash('sha256').update(source).digest('hex'));
        expect(document.source.path).toBe(entry.source);
        expect(document.id).toBe(entry.id);
        expect(document.kind).toBe(entry.kind);
        // Every authored document must be annotated, not left as a scaffold.
        expect(result.pendingIssues).not.toContain(`${entry.id}.semantics`);
        if (document.kind === 'step') expect(document.entry?.length).toBeGreaterThan(0);
        if (document.kind === 'stage-index') expect(document.entry).toBeUndefined();
      }
    }
  });

  it('keeps generated modules free of runtime source parsing and cross-chapter imports', () => {
    for (const entry of all) {
      const stage = entry.stageId.split('.').at(-1)!;
      const suffix = entry.id.split('.').at(-1)!;
      const text = readFileSync(join(process.cwd(), 'src/story/chapters', entry.chapter, `${stage}-${suffix}.ts`), 'utf8');
      expect(text).not.toContain('node:crypto');
      expect(text).not.toContain('storySource');
      expect(text).not.toMatch(/from '\.\.\/(c[1-4]|global)\//);
      expect(text.match(/^import /gm)).toHaveLength(1);
      expect(text).toMatch(/^import type \{ StoryDocument \} from '\.\.\/\.\.\/story(?:Contract|Document)\.js';$/m);
    }
  });

  it('rejects unknown catalog IDs without invoking another chapter', async () => {
    const catalog = createStoryCatalog(c1);
    await expect(catalog.load('c2.s1.step1')).rejects.toThrow('Unknown story: c2.s1.step1');
    await expect(catalog.load('__proto__')).rejects.toThrow('Unknown story: __proto__');
  });

  it('keeps Chapter 3 routes exclusive and rejoining', () => {
    const ids = new Set(campaignStages.map((stage) => stage.id));
    expect(campaignStages).toHaveLength(15);
    expect(ids.has('c3.s3')).toBe(false);
    expect(ids.has('c3.s3a')).toBe(true);
    expect(ids.has('c3.s3b')).toBe(true);
    const route = exclusiveRoutes[0]!;
    expect(route.stageIds).toEqual(['c3.s3a', 'c3.s3b']);
    for (const stageId of route.stageIds) expect(exclusiveRouteOptions.filter((option) => option.stageId === stageId)).toHaveLength(1);
    expect(route.rejoinStageId).toBe('c3.s4');
    expect(ids.has(route.rejoinStageId)).toBe(true);
    const wyvern = exclusiveRouteOptions.find((option) => option.stageId === 'c3.s3b');
    expect(wyvern?.requiresFlag).toBe('c3.route');
  });

  it('routes every stage to an existing destination or the end', () => {
    const stageIds = new Set(campaignStages.map((stage) => stage.id));
    const routeIds = new Set(exclusiveRoutes.map((route) => route.id));
    for (const [from, to] of Object.entries(stageTransitions)) {
      expect(stageIds.has(from)).toBe(true);
      expect(to === 'end' || stageIds.has(to) || routeIds.has(to)).toBe(true);
    }
    for (const route of exclusiveRoutes) {
      expect(Object.values(stageTransitions)).toContain(route.id);
      for (const option of route.stageIds) expect(stageTransitions[option]).toBe(route.rejoinStageId);
    }
    for (const stage of campaignStages) expect(stageTransitions[stage.id]).toBeDefined();
    expect(stageTransitions['c4.s3']).toBe('end');
    expect(stageIds.has('c5.s1')).toBe(false);
  });

  it('reaches the ending from the first stage through every exclusive route', () => {
    const stageIds = new Set(campaignStages.map((stage) => stage.id));
    const routes = new Map(exclusiveRoutes.map((route) => [route.id, route]));
    const endings = new Set<string>();
    const visit = (stageId: string, seen: Set<string>): void => {
      expect(stageIds.has(stageId)).toBe(true);
      if (seen.has(stageId)) return;
      seen.add(stageId);
      const next = stageTransitions[stageId];
      if (next === undefined) throw new Error(`Stage ${stageId} has no route`);
      if (next === 'end') { endings.add(stageId); return; }
      const route = routes.get(next);
      if (route) {
        for (const option of route.stageIds) visit(option, seen);
        visit(route.rejoinStageId, seen);
        return;
      }
      visit(next, seen);
    };
    visit('c1.s1', new Set());
    expect(endings.has('c4.s3')).toBe(true);
  });

  it('keeps stage documents ordered and distinct', () => {
    for (const stage of campaignStages) {
      const ids = stage.documents.map((entry) => entry.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(stage.documents.filter((entry) => entry.kind === 'step').length).toBeGreaterThan(0);
    }
    const documented = new Set(campaignStages.flatMap((stage) => stage.documents.map((entry) => entry.id)));
    for (const entry of all.filter((item) => item.kind !== 'global-scene')) expect(documented.has(entry.id)).toBe(true);
    expect(globalScenes).toEqual([{ id: 'global.first-death', trigger: 'sheet.died', scope: 'campaign' }]);
    expect(docs.get('global.first-death')?.kind).toBe('global-scene');
  });

  it('plays the first-death explanation once per campaign and keeps sheet death separate', async () => {
    const document = await createStoryCatalog(global).load('global.first-death');
    const trigger = document.cues.find((cue) => cue.type === 'trigger');
    expect(trigger).toMatchObject({ event: 'sheet.died', scope: 'campaign', once: true });
    expect(document.entry).toEqual(trigger ? [trigger.id] : []);
    expect(document.cues.filter((cue) => cue.type === 'scene')).toHaveLength(5);
    const source = readFileSync(join(process.cwd(), docs.get('global.first-death')!.source), 'utf8');
    expect(document.blocks.flatMap((block) => block.lines).join('\n')).toBe(source);
    expect(source).toContain('queda excluido permanentemente de los combates');
    expect(source).toContain('Las fichas muertas siguen apareciendo y actuando en todas las cinemáticas');
    expect(document.issues.map((issue) => issue.category)).toContain('source-conflict');
  });
});
