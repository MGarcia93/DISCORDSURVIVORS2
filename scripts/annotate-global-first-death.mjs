// One-time annotation of the global first-death scene. Authoring only.
import { writeFileSync } from 'node:fs';
import document from '../src/story/chapters/global/global-first-death.ts';

const id = 'global.first-death';
const b = (line) => `${id}.b${String(line).padStart(4, '0')}`;
const block = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => b(from + index));

const scenes = [
  { from: 11, to: 18, cue: 'notice' },
  { from: 20, to: 24, cue: 'tomy-explains' },
  { from: 26, to: 31, cue: 'permission-error' },
  { from: 33, to: 45, cue: 'argument' },
  { from: 47, to: 57, cue: 'aftermath' },
];

document.cues = [
  ...scenes.map(({ from, to, cue }) => ({
    id: `${id}.scene.${cue}`,
    type: 'scene',
    sourceBlocks: block(from, to),
    blocks: block(from, to),
  })),
  {
    id: `${id}.trigger.confirmed-death`,
    type: 'trigger',
    sourceBlocks: [b(5)],
    event: 'sheet.died',
    scope: 'campaign',
    once: true,
    blocks: [b(13)],
    sequence: scenes.map(({ cue }) => `${id}.scene.${cue}`),
    condition: (context, event) => event.type === 'sheet.died' && context.consumed.includes(`${id}.trigger.confirmed-death`) === false,
  },
];
document.entry = [`${id}.trigger.confirmed-death`];
document.issues = [
  {
    id: `${id}.issue.producer`,
    category: 'binding',
    description: 'No confirmed-death event producer or persistent death history exists yet; the trigger and its consumed marker are authoring declarations only.',
    sourceBlocks: [b(5), b(67)],
  },
  {
    id: `${id}.issue.adaptation`,
    category: 'decision',
    description: 'The scene must adapt to whichever character dies first; speaker substitution and absent-speaker fallbacks are not defined.',
    sourceBlocks: [b(63)],
  },
  {
    id: `${id}.issue.approval`,
    category: 'source-conflict',
    description: 'This document still marks itself as a proposal pending approval, while the mechanics document treats permanent sheet death as approved. Preserve the conflict instead of resolving it silently.',
    sourceBlocks: [b(3)],
  },
];

writeFileSync('src/story/chapters/global/global-first-death.ts', `// REVIEWED ANNOTATION from context/histories/Discord_Survivors_2_Evento_Primera_Muerte.md
// Source blocks are preserved exactly; the generator refuses to overwrite this file.
import type { StoryDocument } from '../../storyContract.js';

const document = ${JSON.stringify(document, null, 2)} satisfies StoryDocument;

export default document;
`);
