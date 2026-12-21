/** Isolated input adapter. All movement, turns and abilities stay in the combat engine. */
import source from './m03.json' with { type: 'json' };
import encounters from '../../../data/encounters/c1-stage1.json' with { type: 'json' };
import abilities from '../../../data/combat/abilities.json' with { type: 'json' };
import heroes from '../../../data/combat/heroes.json' with { type: 'json' };
import enemies from '../../../data/combat/enemies.json' with { type: 'json' };
import { mergeCombatContent } from '../../../src/content/combatFiles.js';
import { loadContent } from '../../../src/content/loadContent.js';
import { initializeRunResources } from '../../../src/integration/campaignBattle.js';
import { prepareTacticalCampaignBattle } from '../../../src/integration/tacticalCampaignBattle.js';
import { DEFAULT_TACTICAL_AI_PROFILE } from '../../../src/combat/planEnemyTurn.js';
import { openTacticalBattle } from '../../../src/presentation/tacticalBattleSession.js';
import { DEFAULT_SQUAD, squadBindings } from '../../app/squad.js';
import { audioCatalog } from '../../audio/catalogData.js';
import { catalogIds } from '../../audio/catalog.js';
import type { Cell } from '../../../src/combat/board.js';
import type { ConditionResult } from '../../../src/combat/conditionCombat.js';

export const imageMap = source;
export const imageProfile = { ...DEFAULT_TACTICAL_AI_PROFILE, slack: 2 };
export const panelKey = (cell: Cell): string => `${cell.x},${cell.y}`;
export const imagePanels = new Map(source.panels.map(panel => [panelKey(panel.cell), panel]));

function must<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

/** Fresh healthy resources only. Nothing is registered in campaign maps or written to storage. */
export function openImageMap() {
  const original = encounters.find(encounter => encounter.id === source.encounter)!;
  const bindings = squadBindings(DEFAULT_SQUAD);
  const positions = new Map<string, typeof source.panels[number]>();
  const occupied = new Set<string>();
  const initialPanels = source.panels.slice(0, source.originalPanelCount);
  for (const side of ['ally', 'enemy'] as const) {
    const anchor = side === 'ally' ? source.anchors.party : source.anchors.enemy;
    const units = original.combatants.filter(unit => unit.side === side);
    // Negro remains next to his reference marker; the other original actors use nearby panels.
    units.sort((a, b) => Number(bindings.find(binding => binding.actorInstanceId === b.id)?.actorDefinitionId === 'negro') -
      Number(bindings.find(binding => binding.actorInstanceId === a.id)?.actorDefinitionId === 'negro'));
    for (const unit of units) {
      const choices = [...initialPanels].filter(panel => !occupied.has(panelKey(panel.cell)))
        .sort((a, b) => (a.point.x - anchor.x) ** 2 + 4 * (a.point.y - anchor.y) ** 2 -
          ((b.point.x - anchor.x) ** 2 + 4 * (b.point.y - anchor.y) ** 2));
      const panel = choices[0]!;
      positions.set(unit.id, panel); occupied.add(panelKey(panel.cell));
    }
  }
  const { mapId: _mapId, ...encounter } = original;
  const definition = { ...encounter, combatants: encounter.combatants.map(unit => {
    const panel = positions.get(unit.id)!;
    return { ...unit, cell: panel.cell, elevation: panel.elevation };
  }) };
  // Use the campaign actor definitions unchanged: their maxStep decides which
  // neighboring elevations the engine allows. No prototype-specific climb gate.
  const content = must(loadContent(JSON.stringify(mergeCombatContent({ abilities, heroes, enemies } as never,
    [definition] as never)), catalogIds(audioCatalog)));
  const resources = must(initializeRunResources(content, definition.id, bindings));
  // A panel exists because it represents a surface, not because every actor can
  // stand on it. Height limits affect movement only; targeting still needs the
  // tile, its elevation and its line of sight. Only absent terrain is blocked.
  const tiles = Array.from({ length: source.board.width * source.board.height }, (_, index) => {
    const cell = { x: index % source.board.width, y: Math.floor(index / source.board.width) };
    const panel = imagePanels.get(panelKey(cell));
    return { cell, elevation: panel?.elevation ?? 0, blocked: !panel };
  });
  const prepared = must(prepareTacticalCampaignBattle(content, definition.id, 2, bindings, resources, [], {
    terrain: { ...source.board, tiles },
    sightBlockers: tiles.filter(tile => tile.blocked).map(tile => tile.cell),
  }));
  return openTacticalBattle(prepared.session, imageProfile);
}
