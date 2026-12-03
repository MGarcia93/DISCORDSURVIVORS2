/**
 * Presentation-only staging extension for the prologue's held dialogue beat.
 * It never decides when a line ends and never writes campaign state: while the
 * player reads, the group paces toward the portal and the camera drifts after
 * them, then everything returns to the authored base pose on skip/cancel.
 */
interface StageActor {
  x: number;
  y: number;
  facing: number;
  animation: string;
}

interface StagePlayer {
  readonly actors: Record<string, StageActor>;
  camera: { x: number; y: number; zoom: number };
  readonly stageSize: { width: number; height: number };
  readonly scene: { stage?: { points?: Record<string, readonly [number, number]> } };
}

interface StagingScene {
  readonly stage?: {
    readonly points?: Record<string, readonly [number, number]>;
    readonly actors?: Record<string, unknown>;
  };
}

const PACING_ACTORS = ['negro', 'solago', 'papasito', 'warrior', 'jhony', 'papafrita'] as const;
const HALF_VIEW = { x: 572, y: 374 };

export const advanceTowardPortal = {
  validate(_step: unknown, scene: StagingScene): void {
    if (!scene.stage?.points?.portal) throw new Error('Portal staging needs a portal point');
    for (const id of PACING_ACTORS) {
      if (!scene.stage.actors?.[id]) throw new Error(`Portal staging needs actor: ${id}`);
    }
  },
  start(_step: unknown, player: StagePlayer) {
    const portal = player.scene.stage?.points?.portal;
    if (!portal) throw new Error('Portal staging needs a portal point');
    const base = PACING_ACTORS.flatMap((id) => {
      const actor = player.actors[id];
      if (!actor) return [];
      return [{ id, x: actor.x, y: actor.y, phase: PACING_ACTORS.indexOf(id) * 0.13 }];
    });
    const baseCamera = { ...player.camera };
    let elapsed = 0;
    const apply = (): void => {
      for (const entry of base) {
        const actor = player.actors[entry.id];
        if (!actor) continue;
        // A slow triangle wave: they step toward the portal, lose patience and
        // fall back. No actor ever enters the ring during dialogue.
        const cycle = (elapsed * 0.075 + entry.phase) % 1;
        const wave = cycle < 0.5 ? cycle * 2 : (1 - cycle) * 2;
        const reach = Math.max(0, portal[0] - 210 - entry.x);
        actor.x = entry.x + reach * (0.2 + wave * 0.55);
        actor.facing = 1;
        actor.animation = 'walk';
      }
      const progress = Math.min(1, elapsed / 8);
      player.camera = {
        x: Math.min(player.stageSize.width - HALF_VIEW.x,
          Math.max(HALF_VIEW.x, baseCamera.x + progress * 70)),
        y: baseCamera.y,
        zoom: 1,
      };
    };
    const restore = (): void => {
      for (const entry of base) {
        const actor = player.actors[entry.id];
        if (!actor) continue;
        actor.x = entry.x;
        actor.y = entry.y;
        actor.facing = 1;
        actor.animation = 'idle';
      }
      player.camera = { ...baseCamera };
    };
    return {
      tick(dt: number) {
        elapsed += dt;
        apply();
      },
      skip: restore,
      cancel: restore,
    };
  },
};
