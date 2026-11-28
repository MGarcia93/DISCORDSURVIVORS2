import type { NarrativeScene } from '../../src/narrative/narrativeScene.js';
import type { StoryContext } from '../../src/story/storyTypes.js';

/**
 * Development-only narrative fixtures. Both describe the same playback shape with
 * different IDs and text; no canonical story content is used.
 */
export interface NarrativeFixture {
  readonly id: string;
  readonly label: string;
  readonly scene: NarrativeScene;
}

export type NarrativeContextCase = 'full' | 'wary' | 'absent' | 'dead-sheet' | 'scouted';

interface SceneText {
  readonly title: string;
  readonly guide: string;
  readonly witness: string;
  readonly opening: string;
  readonly wary: string;
  readonly absent: string;
  readonly deadSheet: string;
  readonly fallback: string;
  readonly prompt: string;
  readonly ridge: string;
  readonly road: string;
}

function buildScene(key: string, text: SceneText): NarrativeScene {
  const id = (suffix: string): string => `${key}.${suffix}`;
  const witness = id('witness');
  return {
    schemaVersion: 1, id: id('narrative'), title: text.title, oneShot: false,
    cast: [{ id: id('guide'), label: text.guide }, { id: witness, label: text.witness }],
    steps: [
      { kind: 'line', id: id('opening'), speakerId: id('guide'), text: text.opening },
      { kind: 'variant', id: id('reaction'), variants: [
        { when: (context) => context.flags.tone === 'wary', speakerId: witness, text: text.wary },
        { when: (context) => context.members[witness]?.present === false, speakerId: id('guide'), text: text.absent },
        { when: (context) => context.members[witness]?.sheetAlive === false, speakerId: witness, text: text.deadSheet },
        { speakerId: witness, text: text.fallback },
      ] },
      { kind: 'choice', id: id('route-step'), choiceId: id('route'), prompt: text.prompt, options: [
        { id: 'ridge', label: text.ridge, when: (context) => context.flags.scouted === true, flags: { route: 'ridge' } },
        { id: 'road', label: text.road, flags: { route: 'road' } },
      ] },
    ],
  };
}

export const narrativeFixtures: readonly NarrativeFixture[] = [
  { id: 'alpha', label: 'Crossroads fixture', scene: buildScene('alpha', {
    title: 'Crossroads witness', guide: 'Guide', witness: 'Witness',
    opening: 'The road splits at the old milestone.',
    wary: 'We should not linger here.', absent: 'Only one set of footprints continues.',
    deadSheet: 'My sheet is gone, but the story still needs a voice.',
    fallback: 'I have seen this marker before.', prompt: 'Which way?',
    ridge: 'Take the ridge', road: 'Follow the low road',
  }) },
  { id: 'beta', label: 'Coastal fixture', scene: buildScene('beta', {
    title: 'Coastal crossing', guide: 'Herald', witness: 'Wanderer',
    opening: 'The tide has uncovered two ways forward.',
    wary: 'The wind carries more than salt.', absent: 'One traveller is no longer walking beside us.',
    deadSheet: 'The sheet is spent, but the voice still carries.',
    fallback: 'This crossing remembers old footprints.', prompt: 'Which path?',
    ridge: 'Climb the cliff path', road: 'Walk the tide line',
  }) },
];

export function narrativeContext(entry: NarrativeFixture, contextCase: NarrativeContextCase = 'full'): StoryContext {
  const witnessId = `${entry.id}.witness`;
  const base: StoryContext = {
    flags: {}, actors: {}, members: { [witnessId]: { present: true, sheetId: `${entry.id}.sheet`, sheetAlive: true } },
    inventory: {}, history: [], results: {}, consumed: [],
  };
  if (contextCase === 'wary') return { ...base, flags: { tone: 'wary' } };
  if (contextCase === 'scouted') return { ...base, flags: { scouted: true } };
  if (contextCase === 'absent') return { ...base, members: { [witnessId]: { present: false, sheetId: `${entry.id}.sheet`, sheetAlive: true } } };
  if (contextCase === 'dead-sheet') return { ...base, members: { [witnessId]: { present: true, sheetId: `${entry.id}.sheet`, sheetAlive: false } } };
  return base;
}
