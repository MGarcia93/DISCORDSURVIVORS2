import type { CampaignDeath } from '../campaign/campaignState.js';
import type { StoryContext } from '../story/storyTypes.js';
import type { NarrativeScene } from './narrativeScene.js';
import type { NarrativePlayer, NarrativeResult, NarrativeSession } from './narrativeSession.js';

export interface DeathSceneBinding {
  readonly id: string;
  readonly load: () => Promise<NarrativeScene>;
}

/** Presentation only: evidence comes from committed campaign deaths, never downed actors. */
export async function openDeathScene(options: {
  readonly binding?: DeathSceneBinding;
  readonly deaths: readonly CampaignDeath[];
  readonly player: NarrativePlayer;
  readonly context: StoryContext;
  readonly isCurrent: () => boolean;
}): Promise<NarrativeResult<NarrativeSession> | null> {
  const { binding, player, isCurrent } = options;
  if (!binding) return null;
  const eligible = () => isCurrent() && options.deaths.length > 0 && !player.consumedScenes().includes(binding.id);
  if (!eligible()) return null;
  try {
    const scene = await binding.load();
    if (!eligible()) return null;
    if (scene.id !== binding.id || !scene.oneShot || scene.steps.some((step) => step.kind === 'choice')) {
      throw new Error('Death scene must match its binding and be a one-shot without campaign choices');
    }
    return player.open(scene, options.context);
  } catch (error) {
    if (!isCurrent()) return null;
    return { ok: false, code: 'handler-failed', message: error instanceof Error ? error.message : 'Death scene loading failed' };
  }
}
