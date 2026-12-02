import type { CampaignDefinition, CampaignReferences, StepDefinition } from '../campaign/campaignDefinition.js';
import type { NarrativeScene, NarrativeSpeaker, NarrativeStep } from '../narrative/narrativeScene.js';
import { createStoryCatalog } from '../story/storyCatalog.js';

const catalog = createStoryCatalog({
  'c1.s1.step1': () => import('../story/chapters/c1/s1-step1.js'),
  'c1.s1.step2': () => import('../story/chapters/c1/s1-step2.js'),
  'c1.s1.step3': () => import('../story/chapters/c1/s1-step3.js'),
  'c1.s1.step4': () => import('../story/chapters/c1/s1-step4.js'),
  'c1.s1.step5': () => import('../story/chapters/c1/s1-step5.js'),
  'c1.s1.step6': () => import('../story/chapters/c1/s1-step6.js'),
});

export const firstStageSceneIds = [
  'c1.s1.step1.event', 'c1.s1.step2.before', 'c1.s1.step2.after',
  'c1.s1.step3.before', 'c1.s1.step3.after', 'c1.s1.step4.before', 'c1.s1.step4.after',
  'c1.s1.step5.event', 'c1.s1.step6.before', 'c1.s1.step6.after',
] as const;

export const firstStageNotice = 'Real Stage 1 story; prototype combat: four test allies versus two test enemies. '
  + 'Authored goblin counts, character kits, reactive battle lines, rewards and final balance are not integrated.';
export const firstStageBoundary = 'c1.s2.step1';
export const firstStageBoundaryMessage = 'Stage 2 is not integrated. This checkpoint preserves the unlocked continuation; the campaign is not complete.';

const steps: StepDefinition[] = [1, 2, 3, 4, 5, 6].map((number) => {
  const id = `c1.s1.step${number}`;
  const routes = [{ id: `${id}.next`, target: { kind: 'step' as const, id: number === 6 ? firstStageBoundary : `c1.s1.step${number + 1}` } }];
  if (number === 1 || number === 5) return { id, type: 'event', eventId: `${id}.event`, routes };
  const presentation = { beforeSceneId: `${id}.before`, afterSceneId: `${id}.after` };
  if (number === 6) return { id, type: 'rest', restId: 'c1.s1.step6.activity.rest', ...presentation, routes };
  const encounterId = number === 2 ? 'c1-s1-ambush' : number === 3 ? 'c1-s1-patrol' : 'c1-s1-reinforcements';
  return { id, type: 'combat', encounterId, ...presentation, routes };
});

/** Bounded integration harness: the Stage 2 sentinel cannot be started by this composition. */
export const firstStageDefinition: CampaignDefinition = {
  schemaVersion: 1, id: 'story-c1-stage1', contentRevision: 'story-stage1-maps-1', entryStepId: 'c1.s1.step1',
  chapters: [{ id: 'c1', title: 'Capítulo 1 — Goblin Arrows', stages: [
    { id: 'c1.s1', title: 'La emboscada del camino', steps },
    { id: 'c1.s2', title: 'El sendero de los goblins — integration pending', steps: [
      { id: firstStageBoundary, type: 'event', eventId: 'c1.s2.integration-pending',
        // Structural terminal of the harness only, never an executable authored ending.
        routes: [{ id: 'c1.s2.integration-pending', target: { kind: 'end' } }] },
    ] },
  ] }],
};
export const firstStageReferences: CampaignReferences = {
  encounters: new Set(['c1-s1-ambush', 'c1-s1-patrol', 'c1-s1-reinforcements']), events: new Set(['c1.s1.step1.event', 'c1.s1.step5.event', 'c1.s2.integration-pending']),
  rests: new Set(['c1.s1.step6.activity.rest']), specials: new Set(), scenes: new Set(firstStageSceneIds),
};

/** Explicit Stage 1 display binding, not an interpreter for arbitrary authored effects. */
export async function loadFirstStageScene(id: string): Promise<NarrativeScene> {
  if (!(firstStageSceneIds as readonly string[]).includes(id)) throw new Error(`Unbound Stage 1 scene: ${id}`);
  const suffix = id.slice(id.lastIndexOf('.') + 1);
  const document = await catalog.load(id.slice(0, id.lastIndexOf('.')));
  const blocks: string[] = [];
  const addScene = (cueId: string) => {
    const cue = document.cues.find((entry) => entry.id === cueId);
    if (!cue || cue.type !== 'scene') throw new Error(`Unbound authored scene: ${cueId}`);
    blocks.push(...cue.blocks);
  };
  const activity = document.cues.find((cue) => cue.type === 'activity');
  if (!activity || activity.type !== 'activity') throw new Error(`Missing activity: ${document.id}`);
  if (suffix !== 'after') {
    for (const cueId of document.entry ?? []) {
      if (cueId === activity.id) continue;
      const cue = document.cues.find((entry) => entry.id === cueId);
      if (cue?.type === 'check' && cue.id === 'c1.s1.step5.check.perception') {
        const outcome = cue.outcomes.find((entry) => entry.id === 'c1.s1.step5.outcome.reported-four');
        if (!outcome) throw new Error('Missing authored Perception 4 outcome');
        blocks.push(...outcome.blocks);
      } else addScene(cueId);
    }
  }
  if (suffix !== 'before') {
    const outcome = activity.outcomes?.[0];
    if (!outcome) throw new Error(`Missing authored result: ${activity.id}`);
    blocks.push(...outcome.blocks);
    for (const cueId of outcome.sequence ?? []) {
      if (cueId === 'c1.s1.step6.effect.complete-stage') continue; // The campaign owner already completes the stage.
      addScene(cueId);
    }
  }
  const cast = new Map<string, NarrativeSpeaker>();
  const lines: NarrativeStep[] = [];
  for (const blockId of [...new Set(blocks)]) {
    const block = document.blocks.find((entry) => entry.id === blockId);
    if (!block) throw new Error(`Missing authored block: ${blockId}`);
    let speaker: NarrativeSpeaker;
    let text: string;
    if (block.kind === 'dialogue' && block.speaker && block.text) {
      speaker = block.speaker; text = block.text;
    } else if (block.kind === 'system') {
      speaker = { id: 'system', label: 'SISTEMA' };
      text = block.lines.map((line) => line.replace(/^>\s?/, '')).join('\n').trim();
      if (text === '**SISTEMA:**') continue;
    } else if (block.kind === 'direction' || block.kind === 'text') {
      speaker = { id: 'direction', label: 'Escena' };
      text = block.lines.join('\n').replace(/^\*|\*$/g, '');
    } else continue;
    if (!text.trim()) continue;
    cast.set(speaker.id, speaker);
    lines.push({ kind: 'line', id: block.id, speakerId: speaker.id, text,
      ...(block.expression === undefined ? {} : { expression: block.expression }) });
  }
  return { schemaVersion: 1, id, title: document.title, oneShot: false, cast: [...cast.values()], steps: lines };
}
