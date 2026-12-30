import { createNarrativeSession } from '../../src/narrative/narrativeSession.js';
import type { NarrativeScene } from '../../src/narrative/narrativeScene.js';
import type { StoryContext } from '../../src/story/storyTypes.js';
import { openDialogueScreen } from '../narrative/dialogueScreen.js';
import { prologueCinematicCast } from './cast.js';
import type { CinematicCast } from './cast.js';
import { prologueDndSceneA, prologueDndSceneB } from './prologueDndScenes.js';
import { prologueSceneOne } from './prologueScene.js';
import { cinematicStages } from './prologueStage.js';
import { openCinematicScreen } from './screen.js';
import { openWorldTransfer } from './worldTransfer.js';
import { finaleCast, finaleScene, firstFinaleId, replayFinaleId } from './finaleScene.js';

/**
 * Single entry point for authored scenes: `cinematic.play(id, root)`.
 * It resolves the id to the player the game itself uses — the cinematic canvas,
 * the world-transfer layer, or the narrative dialogue screen with its stage plan.
 */
export type SceneResult = 'completed' | 'skipped' | 'failed';

export interface PlaybackHandle { dispose(): void }

export interface PlaybackOptions {
  readonly context?: StoryContext;
  readonly onFinish?: (result: SceneResult) => void;
}

export type AuthoredScene =
  | { readonly id: string; readonly label: string; readonly kind: 'cinematic';
      readonly scene: unknown; readonly cast: CinematicCast; readonly presentation?: 'finale' }
  | { readonly id: string; readonly label: string; readonly kind: 'transfer' }
  | { readonly id: string; readonly label: string; readonly kind: 'narrative';
      readonly scene: NarrativeScene; readonly stage: string };

const emptyContext: StoryContext = {
  flags: {}, actors: {}, members: {}, inventory: {}, history: [], results: {}, consumed: [],
};

export const authoredScenes: readonly AuthoredScene[] = Object.freeze([
  { id: 'prologue.portal-exit', label: 'Prólogo 1 — Salida del portal', kind: 'cinematic',
    scene: prologueSceneOne, cast: prologueCinematicCast },
  { id: 'prologue.transfer', label: 'Prólogo — Transición al mundo', kind: 'transfer' },
  { id: 'prologue.dnd.a', label: 'Prólogo 2 — Mundo nuevo y creación', kind: 'narrative',
    scene: prologueDndSceneA, stage: 'prologue.dnd.a' },
  { id: 'prologue.dnd.b', label: 'Prólogo 3 — Creación y agente', kind: 'narrative',
    scene: prologueDndSceneB, stage: 'prologue.dnd.b' },
  { id: firstFinaleId, label: 'Final — Primera victoria', kind: 'cinematic',
    scene: finaleScene(true), cast: finaleCast, presentation: 'finale' },
  { id: replayFinaleId, label: 'Final — Regreso al Discord', kind: 'cinematic',
    scene: finaleScene(false), cast: finaleCast, presentation: 'finale' },
]);

export function resolveScene(id: string | null | undefined): AuthoredScene {
  return authoredScenes.find((entry) => entry.id === id) ?? authoredScenes[0]!;
}

export function playScene(id: string | null | undefined, root: HTMLElement,
  options: PlaybackOptions = {}): PlaybackHandle {
  const entry = resolveScene(id);
  const finish = options.onFinish ?? (() => {});

  if (entry.kind === 'cinematic') {
    const screen = openCinematicScreen(root, entry.scene, { cast: entry.cast, onFinish: finish,
      ...(entry.presentation ? { presentation: entry.presentation } : {}) });
    return { dispose: () => screen.dispose() };
  }

  if (entry.kind === 'transfer') {
    const layer = openWorldTransfer(root, () => finish('completed'));
    return { dispose: () => layer.dispose() };
  }

  const opened = createNarrativeSession(entry.scene, options.context ?? emptyContext);
  if (!opened.ok) { finish('failed'); return { dispose() { /* nothing mounted */ } }; }
  const session = opened.value;
  let finished = false;
  const screen = openDialogueScreen(root, session.view(), {
    backdrop: 'void',
    motion: 'none',
    stagePlan: cinematicStages[entry.stage],
    castStyle: 'portraits',
    advance() {
      if (finished) return { ok: false, message: 'Scene finished' };
      const result = session.advance();
      if (!result.ok) return { ok: false, message: result.message };
      if (result.value.phase === 'finished') {
        finished = true;
        queueMicrotask(() => finish('completed'));
      }
      return { ok: true, view: result.value };
    },
    choose() { return { ok: false, message: 'This scene has no campaign choices' }; },
  });
  return {
    dispose() {
      finished = true;
      session.dispose();
      screen.dispose();
    },
  };
}

/** Namespace used by the game and by development tools. */
export const cinematic = Object.freeze({ scenes: authoredScenes, resolve: resolveScene, play: playScene });
