import { combatConsumeItem, type ConditionResult } from './conditionCombat.js';
import { createTacticalSession, type PotionCure, type PotionDefinition, type TacticalSession, type InventoryEntry } from './tacticalSession.js';
import { activeTacticalActor, finishTacticalCommand, tacticalFailure } from './tacticalTurn.js';
import { tileAt, type Cell } from './board.js';
import { rollD20 } from './random.js';

/** Shared inventory update used by both finding and consuming a potion. Never publishes partial state. */
function changeInventory(session: TacticalSession, potionId: string, delta: 1 | -1): ConditionResult<readonly InventoryEntry[]> {
  const entry = session.inventory.find((entry) => entry.potionId === potionId);
  const quantity = (entry?.quantity ?? 0) + delta;
  if (!Number.isSafeInteger(quantity) || quantity < 0) return tacticalFailure('inventory', 'Potion quantity is unavailable or outside safe bounds');
  return { ok: true, value: entry
    ? session.inventory.map((entry) => entry.potionId === potionId ? { ...entry, quantity } : entry)
    : [...session.inventory, { potionId, quantity }] };
}
function inReach(session: TacticalSession, actorId: string, cell: Cell, range: number, maxElevationDelta: number): boolean {
  const origin = session.snapshot.board.units.find((unit) => unit.id === actorId)!.cell;
  const from = tileAt(session.snapshot.board, origin)!;
  const to = tileAt(session.snapshot.board, cell);
  return !!to && Math.max(Math.abs(origin.x - cell.x), Math.abs(origin.y - cell.y)) <= range
    && Math.abs(from.elevation - to.elevation) <= maxElevationDelta;
}
function hasCurableCondition(session: TacticalSession, targetId: string, cures: readonly PotionCure[]): boolean {
  return session.snapshot.combat.conditions.some((entry) => entry.actorId === targetId && cures.includes(entry.type));
}

/** Valid targets for an item on the active turn, in combatant order; empty when unusable right now. */
export function potionTargetIds(session: TacticalSession, potionId: string): readonly string[] {
  const checked = createTacticalSession(session);
  if (!checked.ok) return [];
  const valid = checked.value;
  const potion = valid.potions.find((entry) => entry.id === potionId);
  const actor = activeTacticalActor(valid, true);
  if (!potion || !actor.ok) return [];
  return valid.snapshot.combat.encounter.combatants
    .filter((target) => target.side === 'ally' && target.status === 'alive')
    .filter((target) => potion.target === 'self' ? target.id === actor.value.id : true)
    .filter((target) => inReach(valid, actor.value.id, valid.snapshot.board.units.find((unit) => unit.id === target.id)!.cell,
      potion.range, potion.maxElevationDelta))
    .filter((target) => potion.healing > 0 || hasCurableCondition(valid, target.id, potion.cures ?? []))
    .map((target) => target.id);
}

export function useTacticalPotion(input: TacticalSession, potionId: string, targetId: string): ConditionResult<{
  readonly state: TacticalSession; readonly healed: number; readonly cured: readonly PotionCure[];
}> {
  const checked = createTacticalSession(input);
  if (!checked.ok) return checked;
  const session = checked.value;
  const actor = activeTacticalActor(session, true);
  if (!actor.ok) return actor;
  const potion: PotionDefinition | undefined = session.potions.find((entry) => entry.id === potionId);
  const target = session.snapshot.combat.encounter.combatants.find((entry) => entry.id === targetId);
  if (!potion || actor.value.side !== 'ally' || !target || target.side !== 'ally' || (potion.target === 'self' && targetId !== actor.value.id)) {
    return tacticalFailure('targetId', 'Potion requires an eligible party target');
  }
  const cell = session.snapshot.board.units.find((unit) => unit.id === targetId)!.cell;
  if (!inReach(session, actor.value.id, cell, potion.range, potion.maxElevationDelta)) return tacticalFailure('targetId', 'Potion target is out of reach');
  const inventory = changeInventory(session, potionId, -1);
  if (!inventory.ok) return inventory;
  const applied = combatConsumeItem(session.snapshot.combat, targetId, { healing: potion.healing, cures: potion.cures ?? [] });
  if (!applied.ok) return applied;
  const finished = finishTacticalCommand({ ...session, inventory: inventory.value,
    snapshot: { ...session.snapshot, combat: applied.value.state } });
  return finished.ok
    ? { ok: true, value: { state: finished.value, healed: applied.value.healed, cured: applied.value.cured } }
    : finished;
}

export function inspectTacticalLocation(input: TacticalSession, locationId: string): ConditionResult<{
  readonly state: TacticalSession; readonly roll: number; readonly modifier: number; readonly total: number; readonly success: boolean;
}> {
  const checked = createTacticalSession(input);
  if (!checked.ok) return checked;
  const session = checked.value;
  const actor = activeTacticalActor(session, true);
  if (!actor.ok) return actor;
  const point = session.searches.find((entry) => entry.id === locationId);
  if (actor.value.side !== 'ally' || !point || point.found || (point.attempted && !point.retryOnFailure)) {
    return tacticalFailure('locationId', 'Search point is unavailable');
  }
  if (!inReach(session, actor.value.id, point.cell, point.range, point.maxElevationDelta)) return tacticalFailure('locationId', 'Search point is out of reach');
  const check = session.checks.find((entry) => entry.unitId === actor.value.id && entry.statistic === point.statistic);
  if (!check) return tacticalFailure('checks', 'No configured statistic modifier for this inspection');
  const reward = changeInventory(session, point.potionId, 1);
  if (!reward.ok) return reward;
  const rolled = rollD20(session.snapshot.combat.random);
  if (!rolled.ok) return rolled;
  const total = rolled.value.roll + check.modifier;
  const success = total >= point.difficulty;
  const finished = finishTacticalCommand({ ...session,
    inventory: success ? reward.value : session.inventory,
    searches: session.searches.map((entry) => entry.id === locationId ? { ...entry, attempted: true, found: success } : entry),
    snapshot: { ...session.snapshot, combat: { ...session.snapshot.combat, random: rolled.value.random,
      turn: { actorId: actor.value.id, acted: true } } },
  });
  return finished.ok ? { ok: true, value: { state: finished.value, roll: rolled.value.roll, modifier: check.modifier, total, success } } : finished;
}
