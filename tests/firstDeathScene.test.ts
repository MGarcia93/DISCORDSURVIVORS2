import { describe, expect, it } from 'vitest';
import { loadFirstDeathScene } from '../src/integration/firstDeathScene.js';
import { createNarrativePlayer } from '../src/narrative/narrativeSession.js';
import type { StoryContext } from '../src/story/storyTypes.js';
import authored from '../src/story/chapters/global/global-first-death.js';

const context: StoryContext = { flags: {}, actors: {}, members: {}, inventory: {}, history: [], results: {}, consumed: [] };

describe('authored first-death scene', () => {
  it('preserves every authored dialogue and allows Discord speakers whose sheets are dead', async () => {
    const scene = await loadFirstDeathScene();
    const ids = authored.cues.find((cue) => cue.type === 'trigger')!.sequence!;
    expect(ids).toHaveLength(5);
    const blocks = ids.flatMap((id) => {
      const cue = authored.cues.find((entry) => entry.id === id)!;
      return cue.type === 'scene' ? cue.blocks.map((id) => authored.blocks.find((block) => block.id === id)!) : [];
    });
    for (const block of blocks.filter((entry) => entry.kind === 'dialogue')) {
      expect(scene.steps.find((step) => step.id === block.id)).toMatchObject({ text: block.text, speakerId: block.speaker!.id });
    }
    const player = createNarrativePlayer();
    const opened = player.open(scene, { ...context,
      members: Object.fromEntries(scene.cast.map((speaker) => [speaker.id, { present: true, sheetAlive: false }])) });
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    const seen: string[] = [];
    while (opened.value.view().phase !== 'finished') {
      seen.push(opened.value.view().line!.id);
      expect(opened.value.advance().ok).toBe(true);
    }
    expect(seen).toEqual(scene.steps.map((step) => step.id));
    expect(player.consumedScenes()).toEqual([scene.id]);
  });

  it('plays all five authored sequences, excludes metadata and consumes only after finishing', async () => {
    const scene = await loadFirstDeathScene();
    expect(scene.id).toBe('global.first-death');
    expect(scene.oneShot).toBe(true);
    const player = createNarrativePlayer();
    const opened = player.open(scene, context);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    const lines: string[] = [];
    while (opened.value.view().phase !== 'finished') {
      expect(player.consumedScenes()).toEqual([]);
      lines.push(opened.value.view().line!.text);
      expect(opened.value.advance().ok).toBe(true);
    }
    expect(lines).toContain('Estado: MUERTE PERMANENTE.');
    expect(lines).toContain('Pará, que le creo otra ficha.');
    expect(lines).toContain('Creación de personajes deshabilitada.');
    expect(lines).toContain('Bueno, parece que te bloqueaste vos también.');
    expect(lines).toContain('Sí, porque quiero que todos terminen la campaña.');
    expect(lines.at(-1)).toBe('Maxi, no me rompas las pelotas.');
    expect(lines.join('\n')).not.toContain('Propuesta pendiente');
    expect(lines.join('\n')).not.toContain('Notas de implementación');
    expect(player.consumedScenes()).toEqual(['global.first-death']);
    expect(createNarrativePlayer({ consumed: player.consumedScenes() }).open(scene, context).ok).toBe(false);
  });
});
