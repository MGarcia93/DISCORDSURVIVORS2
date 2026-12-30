import type { StageAction, StageMap, StagePlan } from './stage.js';
import { campaignStages } from './campaignStages.js';

/** The dark technological interstitial is a stage layout, not a campaign world.
 * Coordinates are world pixels. Positions and paths are data, never screen percentages.
 */
const points = {
  arrival: [360, 490], landing: [480, 490],
  negro: [650, 430], papafrita: [560, 590], papasito: [800, 570],
  jhony: [960, 440], maxi: [1050, 600],
  tomy: [1260, 350], 'tomy-offstage': [1620, 350],
  console: [1450, 470], 'console-user': [1450, 390],
  'creation-terminal': [1570, 370],
  'solago-circle': [720, 720], 'warrior-circle': [1020, 720],
  solago: [720, 640], warrior: [1020, 640], dice: [1250, 310],
  wide: [960, 480], 'creation-camera': [1060, 520],
} as const;
const actors: StageMap['actors'] = {
  negro: { character: 'negro', at: 'arrival', variant: 'hidden', facing: 1 },
  papafrita: { character: 'papafrita', at: 'arrival', variant: 'hidden', facing: 1 },
  papasito: { character: 'papasito', at: 'arrival', variant: 'hidden', facing: 1 },
  jhony: { character: 'jhony', at: 'arrival', variant: 'hidden', facing: -1 },
  maxi: { character: 'maxi', at: 'arrival', variant: 'hidden', facing: -1 },
  solago: { character: 'solago', at: 'solago-circle', variant: 'hidden', facing: 1 },
  warrior: { character: 'warrior', at: 'warrior-circle', variant: 'hidden', facing: -1 },
  tomy: { character: 'tomy', at: 'tomy-offstage', variant: 'hidden', facing: -1 },
};
export const prologueVoidMap: StageMap = {
  id: 'prologue.intermediate', background: 'intermediate-server', size: [1920, 960], points, actors,
  props: {
    portal: { kind: 'portal', at: 'arrival', state: 'closed' },
    creation: { kind: 'terminal', at: 'creation-terminal', state: 'closed' },
    solago: { kind: 'circle', at: 'solago-circle', state: 'closed' },
    warrior: { kind: 'circle', at: 'warrior-circle', state: 'closed' },
    dice: { kind: 'dice', at: 'dice', state: 'closed' },
  },
};
const move = (actor: string, to: string, duration: number): StageAction => ({ type: 'move', actor, to, duration });
const prop = (id: string, state: string): StageAction => ({ type: 'prop', prop: id, state });
const variant = (actor: string, value: string): StageAction => ({ type: 'variant', actor, variant: value });
const party = ['negro', 'papafrita', 'papasito', 'jhony', 'maxi'] as const;

export const prologueArrivalStage: StagePlan = {
  map: prologueVoidMap,
  cues: {
    'dnd.dice': [prop('dice', 'rolling'), { type: 'wait', duration: 0.9 }, prop('dice', 'rest')],
    'dnd.transformed': [
      prop('portal', 'open'),
      ...party.flatMap((id): StageAction[] => [variant(id, 'original'), move(id, 'landing', 0.25), move(id, id, 0.5)]),
      { type: 'fade', to: 'black', duration: 0.3 },
      ...party.map((id) => variant(id, 'dnd')),
      prop('portal', 'closed'), prop('dice', 'closed'),
      { type: 'fade', to: 'clear', duration: 0.5 },
      { type: 'face', actor: 'jhony', facing: -1 }, { type: 'face', actor: 'maxi', facing: -1 },
    ],
    'dnd.inspect-maxi': [
      { type: 'face', actor: 'maxi', facing: 1 },
      { type: 'wait', duration: 0.4 }, { type: 'face', actor: 'maxi', facing: -1 },
    ],
    'dnd.dm': [variant('tomy', 'dnd'), move('tomy', 'tomy', 0.9)],
    'creation.open': [
      move('maxi', 'console-user', 0.9), prop('creation', 'solago'),
      { type: 'camera', to: 'creation-camera', zoom: 1.15, duration: 0.6 },
    ],
    'creation.warrior': [prop('creation', 'warrior'), { type: 'wait', duration: 0.4 }],
  },
};

/** Continuation starts where scene A left the map; no replayed group entrance. */
export const prologueCreationStage: StagePlan = {
  map: {
    ...prologueVoidMap,
    camera: { at: 'creation-camera', zoom: 1.15 },
    actors: Object.fromEntries(Object.entries(actors).map(([id, actor]) => [id, {
      ...actor, at: id === 'maxi' ? 'console-user' : id === 'tomy' || party.includes(id as typeof party[number]) ? id : actor.at,
      variant: id === 'tomy' || party.includes(id as typeof party[number]) ? 'dnd' : 'hidden',
    }])),
    props: { ...prologueVoidMap.props,
      creation: { kind: 'terminal', at: 'creation-terminal', state: 'warrior' } },
  },
  cues: {
    'creation.solago-arrives': [
      prop('solago', 'open'), prop('warrior', 'open'), { type: 'wait', duration: 0.5 },
      variant('solago', 'dnd'), { type: 'flash', at: 'solago-circle', duration: 0.25 },
      move('solago', 'solago', 0.65), prop('solago', 'closed'),
    ],
    'creation.solago-ability': [
      { type: 'flash', at: 'solago', duration: 0.45 }, { type: 'wait', duration: 0.2 },
    ],
    'creation.warrior-arrives': [
      variant('warrior', 'dnd'), { type: 'flash', at: 'warrior-circle', duration: 0.25 },
      move('warrior', 'warrior', 0.65), prop('warrior', 'closed'),
    ],
    'agent.log': [
      prop('creation', 'agent'), move('maxi', 'console-user', 0),
      { type: 'camera', to: 'creation-camera', zoom: 1.2, duration: 0.6 },
      { type: 'wait', duration: 0.6 },
    ],
    'campaign.departure': [
      prop('creation', 'closed'), { type: 'camera', to: 'wide', zoom: 1, duration: 0.7 },
    ],
  },
};

/** Future chapters can register another map/plan by scene ID without changing playback. */
export const cinematicStages: Readonly<Record<string, StagePlan>> = {
  'prologue.dnd.a': prologueArrivalStage,
  'prologue.dnd.b': prologueCreationStage,
  ...campaignStages,
};
