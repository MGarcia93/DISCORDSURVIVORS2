import type { TacticalBattleView } from './tacticalBattleSession.js';

/** Banner copy for a terminal tactical outcome; `ongoing` never reaches the banner. */
export function battleOutcomeText(outcome: TacticalBattleView['outcome']): { readonly banner: string; readonly message: string } {
  if (outcome === 'victory') return { banner: 'Victory', message: 'The enemies are down.' };
  if (outcome === 'escaped') return { banner: 'Escaped', message: 'The enemy got away.' };
  if (outcome === 'defeat') return { banner: 'Defeat', message: 'The party has fallen.' };
  return { banner: '', message: '' };
}
