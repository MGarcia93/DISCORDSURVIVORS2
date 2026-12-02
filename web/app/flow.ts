import type { CampaignView } from '../../src/campaign/campaignState.js';
import type { StepDefinition } from '../../src/campaign/campaignDefinition.js';

/** Screen routing for the fixture shell; unsupported activities stay unimplemented. */
export type ActivityScreenKind = 'dialogue' | 'battle' | 'rest';

export function activityScreen(kind: StepDefinition['type']): ActivityScreenKind | null {
  if (kind === 'event') return 'dialogue';
  if (kind === 'combat' || kind === 'boss') return 'battle';
  if (kind === 'rest') return 'rest';
  return null;
}

export type BattleOutcome = 'victory' | 'defeat' | 'escaped' | 'ongoing' | null;

export interface ResultMessage {
  readonly title: string;
  readonly detail: string;
}

export function resultMessage(phase: CampaignView['phase'], outcome: BattleOutcome): ResultMessage {
  if (phase === 'defeated' || outcome === 'defeat') {
    return { title: 'Defeat', detail: 'Run ended — the defeat dialogue is not authored yet.' };
  }
  if (phase === 'completed') return { title: 'Campaign complete', detail: 'The fixture campaign is finished.' };
  if (outcome === 'victory') return { title: 'Victory', detail: 'Return to the map to continue.' };
  if (outcome === 'escaped') return { title: 'Escaped', detail: 'The enemy got away — return to the map to continue.' };
  return { title: 'Result', detail: 'Return to the map.' };
}
