/**
 * Standalone W8 development page: the shared tactical screen over the demo session.
 * Campaign wiring lives in `web/app/tacticalBattleScreen.ts`; this page owns no rules.
 */
import { createDemoSession, DEMO_AI_PROFILE } from '../src/tactical/demo.js';
import { openTacticalBattle, performTacticalCommand } from '../src/presentation/tacticalBattleSession.js';
import type { ConditionResult } from '../src/combat/conditionCombat.js';
import type { TracedTacticalBattle } from '../src/presentation/tacticalBattleSession.js';
import { createTacticalBattleScreen } from './tactical/screen.js';
import type { TacticalScreen, TacticalTurnResult } from './tactical/screen.js';
import { createGameViewport } from './gameViewport.js';
import { FOREST_PACK } from './tactical/environments.js';
import { createForestDemoSession, FOREST_DEMO_APPEARANCE, FOREST_DEMO_PROPS } from './tactical/forestDemo.js';

const host = document.getElementById('tactical-root');
if (!host) throw new Error('Missing tactical root');
const root: HTMLElement = host;
const viewport = createGameViewport([root]);

function must<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function mount(): TacticalScreen {
  const forestScene = new URLSearchParams(location.search).get('scene') === 'forest';
  let traced: TracedTacticalBattle = openTacticalBattle(must(forestScene ? createForestDemoSession() : createDemoSession()), DEMO_AI_PROFILE);
  return createTacticalBattleScreen({
    host: root,
    initial: traced.view,
    appearance: forestScene ? FOREST_DEMO_APPEARANCE :
      new URLSearchParams(location.search).get('environment') === 'forest' ? { pack: FOREST_PACK } : undefined,
    theme: forestScene ? 'forest' : 'stone',
    props: forestScene ? FOREST_DEMO_PROPS : undefined,
    submit(command): ConditionResult<TacticalTurnResult> {
      const result = performTacticalCommand(traced.view, command, DEMO_AI_PROFILE);
      if (!result.ok) return result;
      traced = result.value;
      return { ok: true, value: result.value };
    },
    restart() { screen.dispose(); screen = mount(); },
  });
}

let screen: TacticalScreen = mount();
window.addEventListener('pagehide', () => { screen.dispose(); viewport.dispose(); }, { once: true });
