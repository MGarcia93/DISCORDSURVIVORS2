/**
 * Chapter theme fallback until each chapter carries `music` in its campaign definition.
 * A declared chapter `music` always wins; this table only fills the gap for chapters that
 * do not declare one yet.
 */
export const chapterMusic: Readonly<Record<string, string>> = Object.freeze({
  c1: 'chapter-1-theme',
  c2: 'chapter-2-theme',
  c3: 'chapter-3-theme',
  c4: 'chapter-4-theme',
});

export function musicForChapter(chapterId: string | undefined, declared?: string): string | undefined {
  if (declared !== undefined) return declared;
  return chapterId === undefined ? undefined : chapterMusic[chapterId];
}
