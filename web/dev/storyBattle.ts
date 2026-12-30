/** Fresh isolated battle over authored story content; no campaign state or save storage. */
import { loadContent } from '../../src/content/loadContent.js';
import { initializeRunResources } from '../../src/integration/campaignBattle.js';
import { prepareTacticalCampaignBattle } from '../../src/integration/tacticalCampaignBattle.js';
import { openTacticalBattle, performTacticalCommand } from '../../src/presentation/tacticalBattleSession.js';
import { storyBattleContent, storyBattleSetups } from '../app/storyBattles.js';
import { DEFAULT_SQUAD, squadBindings } from '../app/squad.js';
import { audioCatalog } from '../audio/catalogData.js';
import { catalogIds } from '../audio/catalog.js';
import { createTacticalBattleScreen } from '../tactical/screen.js';
import { createGameViewport } from '../gameViewport.js';
import type { ConditionResult } from '../../src/combat/conditionCombat.js';
import { preloadImages } from '../assets/imageCache.js';
import { battleAssetUrls } from '../assets/manifest.js';

function must<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
const host = document.querySelector<HTMLElement>('#tactical-root')!;
const viewport = createGameViewport([host]);
const id = new URLSearchParams(location.search).get('encounter') ?? 'c1-s1-patrol';
const content = must(loadContent(JSON.stringify(storyBattleContent), catalogIds(audioCatalog)));
const fixture = storyBattleSetups[id];
if (!fixture) throw new Error(`Unknown story encounter: ${id}`);
const bindings = squadBindings(DEFAULT_SQUAD);
const resources = must(initializeRunResources(content, id, bindings));
const prepared = must(prepareTacticalCampaignBattle(content, id, 2, bindings, resources, [], fixture.setup));
let traced = openTacticalBattle(prepared.session, fixture.profile);
void preloadImages(battleAssetUrls(content, traced.view.snapshot.combat.encounter.combatants, fixture)).then(() => {
  const screen = createTacticalBattleScreen({ host, initial: traced.view,
    appearance: fixture.appearance, props: fixture.props, theme: fixture.theme,
    submit(command) {
      const result = performTacticalCommand(traced.view, command, fixture.profile);
      if (!result.ok) return result;
      traced = result.value;
      return { ok: true, value: traced };
    } });
  document.body.dataset.encounter = id;
  window.addEventListener('pagehide', () => { screen.dispose(); viewport.dispose(); }, { once: true });
});
