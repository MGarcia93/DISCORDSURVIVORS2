import { describe, expect, it } from 'vitest';
import { loadContent } from '../src/content/loadContent.js';
import { initializeRunResources } from '../src/integration/campaignBattle.js';
import { prepareTacticalCampaignBattle } from '../src/integration/tacticalCampaignBattle.js';
import { openTacticalBattle, performTacticalCommand } from '../src/presentation/tacticalBattleSession.js';
import {
  TACTICAL_AI_PROFILE, TACTICAL_ENCOUNTER_ID, tacticalFixtureContent, tacticalSetup,
} from '../web/app/tacticalContent.js';

const BINDINGS = [1, 2, 3, 4].map((index) => ({
  actorInstanceId: `ally-${index}`, actorDefinitionId: 'test-ally',
  sheetId: `sheet-${index}`, memberId: `member-${index}`,
}));

describe('tactical campaign fixture', () => {
  it('loads schema v2 content and initializes the persistent roster', () => {
    const loaded = loadContent(JSON.stringify(tacticalFixtureContent));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.value.schemaVersion).toBe(2);
    const resources = initializeRunResources(loaded.value, TACTICAL_ENCOUNTER_ID, BINDINGS);
    expect(resources.ok).toBe(true);
    if (!resources.ok) return;
    expect(resources.value).toHaveLength(4);
    expect(resources.value.every((sheet) => sheet.hp === 20 && sheet.status === 'alive')).toBe(true);
  });

  it('prepares a tactical session from the campaign roster and plays a command', () => {
    const content = loadContent(JSON.stringify(tacticalFixtureContent));
    if (!content.ok) throw new Error(content.error.message);
    const resources = initializeRunResources(content.value, TACTICAL_ENCOUNTER_ID, BINDINGS);
    if (!resources.ok) throw new Error(resources.error.message);
    const prepared = prepareTacticalCampaignBattle(content.value, TACTICAL_ENCOUNTER_ID, 2, BINDINGS,
      resources.value, [], tacticalSetup);
    expect(prepared.ok).toBe(true);
    if (!prepared.ok) return;
    expect(prepared.value.session.snapshot.board.tiles).toHaveLength(81);
    expect(prepared.value.session.snapshot.board.units).toHaveLength(6);
    const opened = openTacticalBattle(prepared.value.session, TACTICAL_AI_PROFILE);
    expect(opened.view.phase).toBe('player');
    expect(opened.view.session.snapshot.combat.turn?.actorId).toBe('ally-1');
    const waited = performTacticalCommand(opened.view, { type: 'wait' }, TACTICAL_AI_PROFILE);
    expect(waited.ok).toBe(true);
    if (waited.ok) expect(waited.value.view.session.snapshot.combat.turn?.actorId).not.toBe('ally-1');
  });
});
