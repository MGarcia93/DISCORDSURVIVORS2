import { ScenePlayer, validateScene } from './runtime.js';

/** Presentation data only: maps and cues never change the narrative cursor or saves. */
export type StagePoint = readonly [number, number];
export type StageAction =
  | { readonly type: 'move'; readonly actor: string; readonly to: string; readonly duration: number }
  | { readonly type: 'camera'; readonly to: string; readonly zoom?: number; readonly duration: number }
  | { readonly type: 'variant'; readonly actor: string; readonly variant: string }
  | { readonly type: 'face'; readonly actor: string; readonly facing: 1 | -1 }
  | { readonly type: 'prop'; readonly prop: string; readonly state: string }
  | { readonly type: 'wait'; readonly duration: number }
  | { readonly type: 'fade'; readonly to: 'black' | 'clear'; readonly duration: number }
  | { readonly type: 'flash'; readonly at: string; readonly duration: number }
  | { readonly type: 'parallel'; readonly steps: readonly StageAction[] };

export interface StageActor {
  readonly character: string;
  readonly at: string;
  readonly variant: string;
  readonly facing: 1 | -1;
}
export interface StageMap {
  readonly id: string;
  readonly background: string;
  readonly size: readonly [number, number];
  readonly points: Readonly<Record<string, StagePoint>>;
  readonly actors: Readonly<Record<string, StageActor>>;
  readonly props: Readonly<Record<string, { readonly at: string; readonly kind: string; readonly state: string; readonly owner?: string }>>;
  readonly camera?: { readonly at: string; readonly zoom: number };
}
export interface StagePlan {
  readonly map: StageMap;
  /** Actions before an explicitly named speech line, never inferred from its text. */
  readonly cues: Readonly<Record<string, readonly StageAction[]>>;
  /** Scene-mixed plans show the stage from this authored line onward; earlier lines keep the static backdrop. */
  readonly startsAtLineId?: string;
}
export interface StageFrame {
  readonly actors: Record<string, { character: string; x: number; y: number; facing: number; animation: string; variant: string }>;
  readonly props: Record<string, { at: string; kind: string; state: string; owner?: string }>;
  readonly camera: { x: number; y: number; zoom: number };
  readonly fade: number;
  readonly flash?: { x: number; y: number } | null;
}
interface Executor extends StageFrame {
  status: string;
  error: string | null;
  tick(dt: number): void;
  skip(): void;
  cancel(): void;
}

/** DS1's executor owns durations, parallel actions, camera interpolation and skip.
 * This adapter checkpoints its presentation state between manually held speech lines.
 */
export function createStage(plan: StagePlan) {
  const { map } = plan;
  let frame: StageFrame = {
    actors: Object.fromEntries(Object.entries(map.actors).map(([id, actor]) => {
      const point = map.points[actor.at];
      if (!point) throw new Error(`Unknown stage point: ${actor.at}`);
      return [id, { character: actor.character, x: point[0], y: point[1],
        facing: actor.facing, variant: actor.variant, animation: 'idle' }];
    })),
    props: structuredClone(map.props),
    camera: { x: map.camera ? map.points[map.camera.at]![0] : map.size[0] / 2,
      y: map.camera ? map.points[map.camera.at]![1] : map.size[1] / 2, zoom: map.camera?.zoom ?? 1 },
    fade: 0,
  };
  let executor: Executor | null = null;
  let error: string | null = null;
  let disposed = false;
  const played = new Set<string>();
  const copy = (source: StageFrame): StageFrame => structuredClone({
    actors: source.actors, props: source.props, camera: source.camera, fade: source.fade,
  });
  const instant = { tick: () => true, skip() {} };
  const characters = Object.fromEntries(Object.values(map.actors).map((actor) =>
    [actor.character, { expressions: { neutral: true } }]));
  const options = {
    characters,
    actions: {
      restore: {
        validate() {},
        start(_step: unknown, player: Executor) {
          Object.assign(player.actors, structuredClone(frame.actors));
          Object.assign(player.camera, frame.camera);
          Object.assign(player, { fade: frame.fade });
          return instant;
        },
      },
      checkpoint: {
        validate() {},
        start(_step: unknown, player: Executor) { frame = copy(player); return instant; },
      },
    },
  };
  // Validate every registered cue before playback, including cues not yet reached.
  for (const [id, actions] of Object.entries(plan.cues)) {
    validateScene({ id, stage: { size: map.size, points: map.points,
      actors: map.actors, props: map.props }, steps: [...actions] }, options);
  }
  return {
    get active(): boolean { return executor?.status === 'playing'; },
    get error(): string | null { return error; },
    get frame(): StageFrame { return executor?.status === 'playing' ? executor : frame; },
    atLine(lineId: string): void {
      if (disposed || played.has(lineId)) return;
      const actions = plan.cues[lineId];
      if (!actions?.length) return;
      if (executor?.status === 'playing') throw new Error('Stage action still active');
      played.add(lineId);
      executor = new ScenePlayer({ id: `${map.id}.${lineId}`, stage: {
        size: map.size, points: map.points,
        actors: map.actors, props: frame.props,
      }, steps: [{ type: 'restore' }, ...actions, { type: 'checkpoint' }] }, options) as unknown as Executor;
      if (executor.status === 'failed') error = executor.error;
    },
    tick(dt: number): void {
      if (disposed) return;
      executor?.tick(dt);
      if (executor?.status === 'failed') error = executor.error;
    },
    skipAction(): void {
      if (disposed) return;
      executor?.skip();
      if (executor?.status === 'failed') error = executor.error;
    },
    dispose(): void { disposed = true; executor?.cancel(); executor = null; },
  };
}
