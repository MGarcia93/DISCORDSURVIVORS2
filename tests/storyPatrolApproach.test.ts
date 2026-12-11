import { expect, test } from 'vitest';
import { loadContent } from '../src/content/loadContent.js';
import { createMovement, reachableMoves } from '../src/combat/movement.js';
import { createTargeting, previewTarget } from '../src/combat/targeting.js';
import { storyBattleContent, storyBattleSetups } from '../web/app/storyBattles.js';

test('the patrol alarm retains an opening move-and-attack opportunity for Negro', () => {
  const content = loadContent(JSON.stringify(storyBattleContent));
  if (!content.ok) throw new Error(content.error.message);
  const encounter = content.value.encounters.find(e => e.id === 'c1-s2-patrol')!;
  const setup = storyBattleSetups[encounter.id]!.setup;
  const actors = new Map(content.value.actors.map(actor => [actor.id, actor]));
  const ally = encounter.combatants.find(unit => unit.actorId === 'negro')!;
  const actor = actors.get(ally.actorId)!;
  const board = { ...setup.terrain, units: encounter.combatants.map(unit => ({
    id: unit.id, cell: unit.cell!, maxStep: actors.get(unit.actorId)!.movement.maxStep,
  })) };
  const before = JSON.stringify(board);
  const movement = createMovement(board, ally.id, actor.movement.allowance);
  if (!movement.ok) throw new Error(movement.error.message);
  const targets: string[] = [];
  for (const cell of [ally.cell!, ...reachableMoves(movement.value).map(move => move.cell)]) {
    const moved = { ...board, units: board.units.map(unit => unit.id === ally.id ? { ...unit, cell } : unit) };
    for (const ability of content.value.abilities.filter(a => actor.abilityIds.includes(a.id) && a.target === 'enemy' && a.tactical)) {
      const targeting = createTargeting({ board: moved, actorId: ally.id, rules: ability.tactical!,
        factions: Object.fromEntries(encounter.combatants.map(unit => [unit.id, unit.side])), sightBlockers: setup.sightBlockers });
      if (!targeting.ok) continue;
      for (const enemy of encounter.combatants.filter(unit => unit.side === 'enemy')) {
        const result = previewTarget(targeting.value, enemy.cell!);
        if (result.ok && result.value.targetIds.includes(enemy.id)) targets.push(enemy.id);
      }
    }
  }
  expect(targets.length).toBeGreaterThan(0);
  expect(setup.deadline).toEqual({ afterTurns: 3, onExpire: { event: 'cragmaw-alarm' } });
  expect(JSON.stringify(board)).toBe(before);
});
