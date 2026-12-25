import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { loaders as c1, documents as c1Documents } from '../src/story/chapters/c1/catalog.js';
import { loaders as c2, documents as c2Documents } from '../src/story/chapters/c2/catalog.js';
import { loaders as c3, documents as c3Documents } from '../src/story/chapters/c3/catalog.js';
import { loaders as c4, documents as c4Documents } from '../src/story/chapters/c4/catalog.js';
import { loaders as global, documents as globalDocuments } from '../src/story/chapters/global/catalog.js';
import { storyIndex, storyIndexRevision } from '../src/story/storyIndex.js';
import type { StoryIndexEntry } from '../src/story/storyIndex.js';

const chapters = [
  { name: 'c1', loaders: c1, documents: c1Documents },
  { name: 'c2', loaders: c2, documents: c2Documents },
  { name: 'c3', loaders: c3, documents: c3Documents },
  { name: 'c4', loaders: c4, documents: c4Documents },
  { name: 'global', loaders: global, documents: globalDocuments },
] as const;

describe('generated story index', () => {
  it('matches the reviewed modules, so it cannot drift or be hand-edited', async () => {
    const rows: StoryIndexEntry[] = [];
    for (const chapter of chapters) {
      for (const entry of chapter.documents) {
        const document = (await chapter.loaders[entry.id]!()).default;
        const activityCues = (document.cues ?? []).filter((cue) => cue.type === 'activity');
        const activity = activityCues.find((cue) => cue.activityType !== 'exploration') ?? activityCues[0];
        const choices: Record<string, readonly string[]> = {};
        for (const cue of document.cues) if (cue.type === 'choice') choices[cue.id] = cue.options.map((option) => option.id);
        let nextId: string | null = null;
        for (const outcome of activity?.outcomes ?? []) {
          if (outcome.next?.kind === 'step') { nextId = outcome.next.id; break; }
        }
        rows.push({
          id: entry.id,
          chapterId: chapter.name,
          stageId: chapter.name === 'global' ? 'global' : entry.id.split('.').slice(0, 2).join('.'),
          kind: document.kind,
          source: document.source.path,
          title: document.title,
          activityType: activity?.activityType ?? null,
          binding: activity?.binding ?? null,
          nextId,
          choices,
        });
        if (document.kind === 'step') {
          const extras = (document.entry ?? [])
            .map((id) => (document.cues ?? []).find((cue) => cue.id === id))
            .filter((cue) => cue && cue.type === 'activity' && cue !== activity
              && cue.activityType !== 'exploration' && cue.activityType !== 'rest');
          extras.forEach((cue, index) => {
            rows.push({
              id: `${entry.id}.part${index + 2}`,
              chapterId: chapter.name,
              stageId: chapter.name === 'global' ? 'global' : entry.id.split('.').slice(0, 2).join('.'),
              kind: 'step',
              source: document.source.path,
              title: document.title,
              activityType: cue.activityType,
              binding: cue.binding ?? null,
              nextId: cue.outcomes?.find((outcome) => outcome.next?.kind === 'step')?.next?.id ?? null,
              choices: {},
            });
          });
          for (const cue of document.cues) {
            if (cue.type !== 'activity' || cue === activity || cue.activityType !== 'rest') continue;
            rows.push({
              id: `${entry.id}.rest`,
              chapterId: chapter.name,
              stageId: chapter.name === 'global' ? 'global' : entry.id.split('.').slice(0, 2).join('.'),
              kind: 'step',
              source: document.source.path,
              title: document.title,
              activityType: 'rest',
              binding: cue.binding ?? null,
              nextId: cue.outcomes?.find((outcome) => outcome.next?.kind === 'step')?.next?.id ?? null,
              choices: {},
            });
          }
        }
      }
    }
    const stageSteps = new Map<string, number[]>();
    rows.forEach((row, index) => {
      if (row.kind !== 'step' || !row.stageId.includes('.')) return;
      const list = stageSteps.get(row.stageId) ?? [];
      list.push(index);
      stageSteps.set(row.stageId, list);
    });
    const inserts: { after: number; row: StoryIndexEntry }[] = [];
    for (const [stageId, list] of stageSteps) {
      const index = list.at(-1)!;
      const last = rows[index]!;
      if (last.activityType === 'rest') continue;
      inserts.push({ after: index, row: {
        id: `${stageId}.rest`, chapterId: last.chapterId, stageId, kind: 'step', source: last.source,
        title: last.title, activityType: 'rest', binding: null, nextId: null, choices: {},
      } });
    }
    for (const { after, row } of inserts.sort((left, right) => right.after - left.after)) rows.splice(after + 1, 0, row);
    expect(storyIndex).toEqual(rows);
    expect(storyIndexRevision).toBe(createHash('sha256').update(JSON.stringify(rows)).digest('hex').slice(0, 16));
  });

  it('covers every authored step and exposes its activity type', () => {
    expect(storyIndex.filter((entry) => entry.kind === 'step')).toHaveLength(88);
    expect(storyIndex.filter((entry) => entry.kind === 'stage-index')).toHaveLength(15);
    expect(storyIndex.filter((entry) => entry.id.endsWith('.rest')).map((entry) => entry.id)).toEqual([
      'c3.s1.rest', 'c3.s2.step7.rest', 'c3.s3a.step4.rest', 'c3.s3b.step3.rest', 'c4.s2.step5.rest',
    ]);
    expect(storyIndex.filter((entry) => entry.id.endsWith('.rest')).every((entry) => entry.activityType === 'rest')).toBe(true);
    expect(storyIndex.find((entry) => entry.id === 'c1.s1.step3')?.activityType).toBe('combat');
    expect(storyIndex.find((entry) => entry.id === 'c1.s1.step3')?.binding).toEqual({ status: 'specified', key: 'c1-s1-patrol' });
    expect(storyIndex.find((entry) => entry.id === 'c1.s2.step2')?.binding).toEqual({ status: 'specified', key: 'c1-s2-sentinels' });
    expect(storyIndex.find((entry) => entry.id === 'c3.s1.step6')?.activityType).toBe('combat');
    expect(storyIndex.find((entry) => entry.id === 'c3.s2.step1')?.activityType).toBe('combat');
    expect(storyIndex.find((entry) => entry.id === 'c3.s3a.step2.part2')).toMatchObject({
      activityType: 'combat', binding: { status: 'specified', key: 'c3-s3a-spiders' },
    });
  });
});
