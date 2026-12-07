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
import { atlasPack } from './tactical/environments.js';
import { createForestDemoSession, FOREST_DEMO_APPEARANCE, FOREST_DEMO_PROPS } from './tactical/forestDemo.js';
import { atlasScene, createAtlasDemoSession } from './tactical/atlasDemo.js';
import { createClimbableBuildingSession, CLIMBABLE_BUILDING_APPEARANCE, CLIMBABLE_BUILDING_PROPS } from './tactical/climbableBuilding.js';

const host = document.getElementById('tactical-root');
if (!host) throw new Error('Missing tactical root');
const root: HTMLElement = host;
const viewport = createGameViewport([root]);

function must<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function mount(): TacticalScreen {
  const params = new URLSearchParams(location.search);
  const climbable = params.get('scene') === 'climbable-building';
  const scene = atlasPack(params.get('scene'));
  const overlay = atlasPack(params.get('environment'));
  const forestScene = scene?.id === 'forest';
  const atlas = forestScene ? null : scene ? atlasScene(scene) : null;
  const session = climbable ? createClimbableBuildingSession()
    : forestScene ? createForestDemoSession() : scene ? createAtlasDemoSession(scene) : createDemoSession();
  let traced: TracedTacticalBattle = openTacticalBattle(must(session), DEMO_AI_PROFILE);
  const appearance = climbable ? CLIMBABLE_BUILDING_APPEARANCE
    : forestScene ? FOREST_DEMO_APPEARANCE : atlas?.appearance ?? (overlay ? { pack: overlay } : undefined);
  return createTacticalBattleScreen({
    host: root,
    initial: traced.view,
    appearance,
    theme: scene?.theme ?? 'stone',
    props: climbable ? CLIMBABLE_BUILDING_PROPS : forestScene ? FOREST_DEMO_PROPS : atlas?.props,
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
