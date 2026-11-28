import fixture from '../data/prototype/console.json';
import { loadContent } from '../src/index.js';
import { createBattle, performBattleAction } from '../src/presentation/battleSession.js';
import { openBattleScreen } from './app/battleScreen.js';
import './style.css';

let screen: ReturnType<typeof openBattleScreen> | null = null;
export function disposeStandaloneBattle(): void { screen?.dispose(); screen = null; }

/** Standalone development bootstrap. Campaign composition supplies its own owner/commands later. */
export function openStandaloneBattle(): void {
  disposeStandaloneBattle();
  const rawSeed = new URLSearchParams(location.search).get('seed') ?? '1';
  if (!/^[0-9]+$/.test(rawSeed)) throw new Error('Seed must be a positive uint32 integer');
  const loaded = loadContent(JSON.stringify(fixture));
  if (!loaded.ok) throw new Error(loaded.error.message);
  const initial = createBattle(loaded.value, 'test-4v2', Number(rawSeed));
  if (!initial.ok) throw new Error(initial.error.message);
  let battle = initial.value;
  screen = openBattleScreen({ initial: battle, newBattle: openStandaloneBattle, submit(command) {
    const result = performBattleAction(battle, command);
    if (result.ok) battle = result.value;
    return result;
  } });
}

try { openStandaloneBattle(); }
catch (error) {
  document.getElementById('message')!.textContent = error instanceof Error ? error.message : String(error);
  document.getElementById('turn-label')!.textContent = 'Unable to start battle';
}
