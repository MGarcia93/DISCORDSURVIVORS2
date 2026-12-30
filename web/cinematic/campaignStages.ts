import type { StageAction, StageMap, StagePlan } from './stage.js';

/**
 * Authored moving-cinematic plans for campaign closing stingers. Each plan is keyed by the
 * scene that already carries the authored lines and uses `startsAtLineId` so the regular
 * dialogue backdrop stays for the earlier lines of the same scene.
 */
const move = (actor: string, to: string, duration: number): StageAction => ({ type: 'move', actor, to, duration });
const face = (actor: string, facing: 1 | -1): StageAction => ({ type: 'face', actor, facing });
const camera = (to: string, zoom: number, duration: number): StageAction => ({
  type: 'camera', to, zoom, duration,
});
const wait = (duration: number): StageAction => ({ type: 'wait', duration });
const fade = (to: 'black' | 'clear', duration: number): StageAction => ({ type: 'fade', to, duration });
const parallel = (...steps: StageAction[]): StageAction => ({ type: 'parallel', steps });

/** Cast members of the same scene hidden while the stage owns the frame; prologue convention. */
function hiddenCast(entries: readonly (readonly [string, string])[]): StageMap['actors'] {
  return Object.fromEntries(entries.map(([id, character]) =>
    [id, { character, at: 'offstage', variant: 'hidden', facing: 1 }]));
}

const ghouls: StageMap = {
  id: 'c4.s1.step5.mine-tunnels',
  background: 'mine-tunnels',
  size: [3000, 960],
  points: {
    'storage-cam': [900, 560], 'tunnel-cam': [1300, 560],
    'chamber-wide': [2300, 580], 'chamber-close': [2220, 580], 'chamber-attention': [2150, 570],
    'ghoul1-start': [2180, 640], 'ghoul1-walk': [2270, 652],
    'ghoul1-look': [2210, 632], 'ghoul1-step': [2246, 640],
    'ghoul2-start': [2350, 690], 'ghoul2-walk': [2260, 680], 'ghoul2-look': [2300, 688],
    'ghoul3-start': [2460, 630], 'ghoul3-walk': [2370, 624], 'ghoul3-look': [2380, 644],
    offstage: [760, 900],
  },
  actors: {
    'ghoul-1': { character: 'enemies/ghoul', at: 'ghoul1-start', variant: 'enemy', facing: -1 },
    'ghoul-2': { character: 'enemies/ghoul', at: 'ghoul2-start', variant: 'enemy', facing: 1 },
    'ghoul-3': { character: 'enemies/ghoul', at: 'ghoul3-start', variant: 'enemy', facing: -1 },
    ...hiddenCast([
      ['narrator.tomi', 'tomy'], ['member.papafrita', 'papafrita'], ['member.solago', 'solago'],
      ['member.maxi', 'maxi'], ['member.negro', 'negro'], ['member.jhony', 'jhony'],
      ['member.papasito', 'papasito'], ['member.warrior', 'warrior'],
    ]),
  },
  props: {},
  camera: { at: 'storage-cam', zoom: 1.15 },
};

export const closingTunnelStage: StagePlan = {
  map: ghouls,
  startsAtLineId: 'c4.s1.step5.b0246',
  cues: {
    'c4.s1.step5.b0246': [camera('tunnel-cam', 1.15, 1.8)],
    'c4.s1.step5.b0248': [
      parallel(camera('tunnel-cam', 1.22, 0.16), wait(0.3)),
      camera('tunnel-cam', 1.15, 0.2),
      wait(0.35),
    ],
    'c4.s1.step5.b0250': [parallel(
      camera('chamber-wide', 1.05, 1.5),
      move('ghoul-1', 'ghoul1-walk', 1.6),
      move('ghoul-2', 'ghoul2-walk', 1.9),
      move('ghoul-3', 'ghoul3-walk', 1.7),
    )],
    'c4.s1.step5.b0252': [
      face('ghoul-1', 1),
      parallel(camera('chamber-close', 1.22, 0.9), move('ghoul-1', 'ghoul1-look', 0.5)),
      wait(0.3),
    ],
    'c4.s1.step5.b0254': [parallel(
      face('ghoul-2', -1), face('ghoul-3', -1), wait(0.55),
    )],
    'c4.s1.step5.b0256': [
      parallel(camera('chamber-attention', 1.3, 0.8),
        move('ghoul-1', 'ghoul1-step', 0.5),
        move('ghoul-2', 'ghoul2-look', 0.5),
        move('ghoul-3', 'ghoul3-look', 0.5)),
      wait(0.45),
    ],
    'c4.s1.step5.b0258': [fade('black', 1.0)],
  },
};

const hall: StageMap = {
  id: 'c4.s2.step5.spider-chamber',
  background: 'spider-chamber',
  size: [3000, 960],
  points: {
    'forge-cam': [760, 540], 'tunnel-cam': [1400, 560],
    'hall-wide': [2200, 540], 'desk': [2230, 520], 'nezznar-face': [2230, 500],
    'nezznar-desk': [2230, 560],
    'spider-ceiling': [2290, 270], 'spider-hang': [2290, 470],
    offstage: [1100, 900],
  },
  actors: {
    'speaker.nezznar': { character: 'enemies/nezznar', at: 'nezznar-desk', variant: 'enemy', facing: -1 },
    spider: { character: 'enemies/giant-spider', at: 'spider-ceiling', variant: 'enemy', facing: 1 },
    ...hiddenCast([
      ['narrator.tomi', 'tomy'], ['member.papasito', 'papasito'], ['member.papafrita', 'papafrita'],
      ['member.jhony', 'jhony'], ['member.negro', 'negro'], ['member.solago', 'solago'],
      ['member.maxi', 'maxi'], ['speaker.voz-desconocida', 'hidden'],
      ['speaker.espectador', 'hidden'], ['speaker.mormesk', 'hidden'],
    ]),
  },
  props: {},
  camera: { at: 'forge-cam', zoom: 1.15 },
};

export const closingSpiderChamberStage: StagePlan = {
  map: hall,
  startsAtLineId: 'c4.s2.step5.b0344',
  cues: {
    'c4.s2.step5.b0344': [camera('tunnel-cam', 1.15, 1.8)],
    'c4.s2.step5.b0346': [camera('hall-wide', 1.0, 1.6)],
    'c4.s2.step5.b0348': [camera('desk', 1.25, 0.9)],
    'c4.s2.step5.b0352': [parallel(move('spider', 'spider-hang', 1.6), wait(1.6))],
    'c4.s2.step5.b0356': [camera('nezznar-face', 1.9, 1.0)],
    'c4.s2.step5.b0358': [fade('black', 1.0)],
  },
};

/** Scene id to authored plan; registered in `cinematicStages` beside the prologue plans. */
export const campaignStages: Readonly<Record<string, StagePlan>> = {
  'c4.s1.step5.before': closingTunnelStage,
  'c4.s2.step5.before': closingSpiderChamberStage,
};
