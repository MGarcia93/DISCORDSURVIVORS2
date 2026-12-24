/**
 * Strike clip selection and frame pacing for a unit that just attacked.
 *
 * A ranged ability plays the sheet's `ranged` clip when it ships one; melee strikes and sheets
 * without `ranged` keep the melee `attack` clip. Frame pacing spreads the clip over the entire
 * strike window, so a shorter clip (for example the three-frame back ranged clip) is not frozen
 * halfway through the swing.
 */
import type { SpriteAnimation, SpriteSheetMap } from '../characterSheets.js';

/** Duration of the strike window in milliseconds. */
export const STRIKE_MS = 620;

export function strikeClip(map: SpriteSheetMap, ranged: boolean): SpriteAnimation | undefined {
  return (ranged ? map.animations.ranged : undefined) ?? map.animations.attack;
}

export function strikeFrameIndex(clip: SpriteAnimation, elapsed: number): number {
  const frames = clip.frames > 0 ? clip.frames : clip.indices.length;
  if (frames <= 0) return 0;
  const frameMs = STRIKE_MS / frames;
  return Math.min(frames - 1, Math.max(0, Math.floor(elapsed / frameMs)));
}
