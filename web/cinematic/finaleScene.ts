import document from '../../src/story/chapters/c4/s3-step3.js';
import type { StoryDocument } from '../../src/story/storyDocument.js';
import type { CinematicCast, PrologueCastEntry } from './cast.js';
import { drawBody, type BodyId } from './ds2Bodies.js';

export const finaleStepId = document.id;
export const firstFinaleId = 'ending.first-clear';
export const replayFinaleId = 'ending.return';

const ids = ['papasito', 'warrior', 'papafrita', 'negro', 'jhony', 'maxi', 'solago', 'tomy'] as const;
const labels = ['Papasito', 'Warrior', 'Papafrita', 'Negro', 'Jhony', 'Maxi Blanco', 'Solago', 'Tomy'];
const entries: PrologueCastEntry[] = ids.map((id, index) => ({
  id, label: labels[index]!, portrait: '',
  draw(ctx, x, y, options) {
    drawBody(ctx, id, x, y, { moving: options.moving === true, time: Number(options.time),
      facing: options.facing === -1 ? -1 : 1, scale: 0.64 });
  },
}));
export const finaleCast: CinematicCast = {
  entries,
  characters: Object.fromEntries(entries.map(({ id, label }) => [id, { name: label, expressions: { neutral: true } }])),
  labels: new Map(entries.map(({ id, label }) => [id, label])),
  drawers: new Map(entries.map(({ id, draw }) => [id, draw])),
  portraits: new Map(),
};

const source: StoryDocument = document;
const blocks = new Map(source.blocks.map((block) => [block.id, block]));
function cueBlocks(name: string) {
  const cue = source.cues.find((entry) => entry.id === `${source.id}.${name}`);
  if (cue?.type !== 'scene') throw new Error(`Missing finale script cue: ${name}`);
  return cue.blocks.map((id) => {
    const block = blocks.get(id);
    if (!block) throw new Error(`Missing finale script block: ${id}`);
    return block;
  });
}

function dialogue(entries: ReturnType<typeof cueBlocks>) {
  const lines = entries.flatMap((block) => {
    if (block.kind !== 'dialogue' || !block.speaker || !block.text) return [];
    const speaker = ids.find((_, index) => labels[index] === block.speaker?.label);
    if (!speaker) throw new Error(`Unknown finale speaker: ${block.speaker.label}`);
    return [{ speaker, text: block.text, expression: 'neutral' }];
  });
  return { type: 'dialogue', layout: 'stage', lines };
}

function system(entries: ReturnType<typeof cueBlocks>) {
  return entries.filter((block) => block.kind === 'system')
    .flatMap((block) => block.lines.map((line) => line.replace(/^>\s*/, '').replaceAll('**', '').trim()).filter(Boolean));
}

export function finaleScene(firstClear: boolean) {
  const portraits = cueBlocks('final-portraits');
  const section = (first: number, last: number) => portraits.filter((block) => block.startLine >= first && block.startLine <= last);
  const arrival = Object.fromEntries(ids.map((id, i) => [id, [410 + 138 * i, i % 2 === 0 ? 446 : 514]]));
  const settled = Object.fromEntries(ids.map((id, i) => [`${id}-close`, [465 + 121 * i, i % 2 === 0 ? 456 : 516]]));
  const moveCast = (to: (id: BodyId) => string, duration: number) =>
    ids.map((actor) => ({ type: 'move', actor, to: to(actor), duration }));
  const summary = system(section(301, firstClear ? 305 : 307));
  return {
    id: firstClear ? firstFinaleId : replayFinaleId,
    stage: {
      background: 'creator-desk', size: [1750, 748],
      points: { ...arrival, ...settled, wide: [875, 374], close: [875, 427], portal: [850, 400] },
      actors: Object.fromEntries(ids.map((id) => [id, { character: id, at: id }])),
      props: { portal: { at: 'portal', state: 'closed' } },
    },
    steps: [
      { type: 'fade', to: 'black', duration: 0 },
      { type: 'camera', to: 'wide', zoom: 1, duration: 0 },
      { type: 'parallel', steps: [
        { type: 'fade', to: 'clear', duration: 0.85 },
        { type: 'camera', to: 'close', zoom: 1.14, duration: 1.2 },
        ...moveCast((id) => `${id}-close`, 0.95),
      ] },
      dialogue(cueBlocks('world-cinematic')),
      { type: 'prop', prop: 'portal', state: firstClear ? 'redirect' : 'open' },
      ...(firstClear ? [
        dialogue(section(313, 340)),
        { type: 'notice', title: 'SISTEMA', lines: system(section(341, 359)) },
        dialogue(section(360, 374)),
      ] : []),
      { type: 'parallel', steps: [
        { type: 'camera', to: 'portal', zoom: 1.55, duration: 1.4 },
        ...moveCast(() => 'portal', 1.35),
      ] },
      { type: 'parallel', steps: [
        { type: 'flash', at: 'portal', duration: 0.22 },
        { type: 'fade', to: 'black', duration: 0.22 },
      ] },
      ...ids.map((actor) => ({ type: 'exit', actor })),
      ...(firstClear ? [
        { type: 'notice', title: '¡K.O.!', lines: [summary[0]!] },
      ] : [
        dialogue(cueBlocks('discord-cinematic')),
        { type: 'notice', title: 'DISCORD SURVIVORS 2 — LA CAMPAÑA PERDIDA', lines: [
          'Una campaña abandonada. Un Dungeon Master que no se olvidó. Y un grupo de boludos que, por fin, llegó hasta el final.',
          ...summary, 'FIN.',
        ] },
      ]),
    ],
  };
}
