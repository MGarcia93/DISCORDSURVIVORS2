import { describe, expect, it } from 'vitest';
import { openTacticalBattle, performTacticalCommand } from '../src/presentation/tacticalBattleSession.js';
import { battleOutcomeText } from '../src/presentation/battleOutcomeText.js';
import { DEFAULT_TACTICAL_AI_PROFILE } from '../src/combat/planEnemyTurn.js';
import { sessionWithEscape } from './helpers/tacticalSessionFixture.js';

describe('escaped battle presentation', () => {
  it('shows a finished escaped view and a matching fact, without a player turn', () => {
    const traced = openTacticalBattle(sessionWithEscape({ afterTurns: 1, turnsElapsed: 1, fired: true }),
      DEFAULT_TACTICAL_AI_PROFILE);
    expect(traced.view).toMatchObject({ phase: 'finished', outcome: 'escaped', error: null });
    expect(traced.facts).toContainEqual({ type: 'encounter.completed', outcome: 'escaped' });
    expect(performTacticalCommand(traced.view, { type: 'wait' }, DEFAULT_TACTICAL_AI_PROFILE))
      .toMatchObject({ ok: false, error: { path: 'command' } });
  });

  it('labels each terminal outcome and leaves the running one blank', () => {
    expect(battleOutcomeText('victory')).toEqual({ banner: 'Victory', message: 'The enemies are down.' });
    expect(battleOutcomeText('defeat')).toEqual({ banner: 'Defeat', message: 'The party has fallen.' });
    expect(battleOutcomeText('escaped')).toEqual({ banner: 'Escaped', message: 'The enemy got away.' });
    expect(battleOutcomeText('ongoing')).toEqual({ banner: '', message: '' });
  });
});
