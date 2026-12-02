import type { NarrativeScene, NarrativeSpeaker, NarrativeStep } from '../narrative/narrativeScene.js';
import { createStoryCatalog } from '../story/storyCatalog.js';

const catalog = createStoryCatalog({
  'global.first-death': () => import('../story/chapters/global/global-first-death.js'),
});

/** Adapt only the authored trigger's ordered scenes, never metadata or gameplay commands. */
export async function loadFirstDeathScene(): Promise<NarrativeScene> {
  const document = await catalog.load('global.first-death');
  const trigger = document.cues.find((cue) => cue.type === 'trigger' && cue.event === 'sheet.died');
  if (!trigger?.sequence?.length) throw new Error('Missing authored first-death sequence');
  const cast = new Map<string, NarrativeSpeaker>();
  const steps: NarrativeStep[] = [];
  for (const id of trigger.sequence) {
    const cue = document.cues.find((entry) => entry.id === id);
    if (!cue || cue.type !== 'scene') throw new Error(`Unresolved first-death scene: ${id}`);
    for (const blockId of cue.blocks) {
      const block = document.blocks.find((entry) => entry.id === blockId);
      if (!block) throw new Error(`Unresolved first-death block: ${blockId}`);
      let speaker: NarrativeSpeaker;
      let text: string;
      if (block.kind === 'dialogue' && block.speaker && block.text) {
        speaker = block.speaker;
        text = block.text;
      } else if (block.kind === 'system') {
        speaker = { id: 'system', label: 'SISTEMA' };
        text = block.lines.map((line) => line.replace(/^>\s?/, '')).join('\n').trim();
        if (!text || text === '**SISTEMA:**') continue;
      } else if (block.kind === 'direction') {
        speaker = { id: 'direction', label: 'Escena' };
        text = block.lines.join('\n').replace(/^\*|\*$/g, '');
      } else continue;
      cast.set(speaker.id, speaker);
      steps.push({ kind: 'line', id: block.id, speakerId: speaker.id, text,
        ...(block.expression === undefined ? {} : { expression: block.expression }) });
    }
  }
  return { schemaVersion: 1, id: document.id, title: document.title, oneShot: true, cast: [...cast.values()], steps };
}
