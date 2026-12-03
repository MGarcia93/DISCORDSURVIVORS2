import { describe, expect, it } from 'vitest';
import { chapterMusic, musicForChapter } from '../web/app/chapterMusic.js';

describe('chapter music resolution', () => {
  it('lets a declared chapter track win over the fallback table', () => {
    expect(musicForChapter('c2', 'custom-track')).toBe('custom-track');
    expect(musicForChapter('c2', undefined)).toBe('chapter-2-theme');
  });

  it('falls back per chapter and stays silent for unknown or absent chapters', () => {
    expect(musicForChapter('c1')).toBe('chapter-1-theme');
    expect(musicForChapter('c4')).toBe('chapter-4-theme');
    expect(musicForChapter('c9')).toBeUndefined();
    expect(musicForChapter(undefined)).toBeUndefined();
    expect(Object.keys(chapterMusic).sort()).toEqual(['c1', 'c2', 'c3', 'c4']);
  });
});
