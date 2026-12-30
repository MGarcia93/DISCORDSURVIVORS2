/**
 * Tactical ally AI for balance simulation.
 *
 * It scores legal single-turn plans (move + ability, item, inspection or approach) with the same
 * geometry the engine enforces: reachable movement, square range, elevation delta, line of sight,
 * area shapes, target policy, charges and conditions. Planning never rolls dice or mutates state;
 * the simulator commits the returned command through the normal tactical command layer.
 */
import type { BoardTile, Cell, TacticalBoard } from '../combat/board.js';
import { hasClearSight } from '../combat/targeting.js';
import type { AbilityDefinition, ActorDefinition, ConditionDefinition, TacticalAbilityDefinition } from '../content/types.js';
import type { Combatant } from '../combat/createEncounter.js';
import type { TacticalSession } from '../combat/tacticalSession.js';
import type { TacticalCommand } from '../presentation/tacticalBattleSession.js';

export interface AllyAiWeights {
  readonly damage: number;
  readonly killBase: number;
  readonly heal: number;
  readonly preventDown: number;
  readonly itemReserve: number;
  readonly useReserve: number;
  readonly healReserve: number;
  readonly threatAvoidance: number;
  readonly cohesion: number;
  readonly formation: number;
  readonly approach: number;
  readonly approachThreat: number;
  readonly inspectValue: number;
  readonly rescue: number;
  /** How strongly the AI avoids ending a turn where incoming burst could down the actor. */
  readonly deathAvoidance: number;
}

/** Heuristic defaults; tuned by observing the campaign report, not canonical balance. */
export const DEFAULT_ALLY_AI_WEIGHTS: AllyAiWeights = Object.freeze({
  damage: 1,
  killBase: 5,
  heal: 0.85,
  preventDown: 9,
  itemReserve: 1.5,
  useReserve: 2.5,
  healReserve: 0.8,
  threatAvoidance: 0.35,
  cohesion: 0.7,
  formation: 2.5,
  approach: 3,
  approachThreat: 0.15,
  inspectValue: 2.5,
  rescue: 45,
  deathAvoidance: 45,
});

export interface AllyAiOptions {
  readonly weights?: Partial<AllyAiWeights>;
}

interface HitProfile {
  readonly normal: number;
  readonly crit: number;
  readonly expectedDamage: number;
  readonly hitChance: number;
}

interface HitRates {
  readonly normal: number;
  readonly crit: number;
  readonly miss: number;
  readonly hitChance: number;
}

interface Destination {
  readonly cell: Cell;
  readonly cost: number;
  readonly key: string;
}

type Action =
  | { readonly kind: 'ability'; readonly abilityId: string; readonly aim: Cell }
  | { readonly kind: 'item'; readonly potionId: string; readonly targetId: string }
  | { readonly kind: 'inspect'; readonly locationId: string }
  | { readonly kind: 'rescue'; readonly targetId: string }
  | { readonly kind: 'move' }
  | { readonly kind: 'wait' };

interface Plan {
  readonly destination: Cell;
  readonly cost: number;
  readonly action: Action;
  readonly score: number;
  readonly utility: number;
}

interface EnemyStrike {
  readonly enemyId: string;
  readonly baseDamage: number;
  readonly normal: number;
  readonly crit: number;
  readonly miss: number;
  readonly range: number;
  readonly allowance: number;
}

interface Context {
  readonly session: TacticalSession;
  readonly actorId: string;
  readonly actorSide: 'ally' | 'enemy';
  readonly actorDef: ActorDefinition;
  readonly actorCombatant: Combatant;
  readonly board: TacticalBoard;
  readonly tiles: ReadonlyMap<string, BoardTile>;
  readonly occupied: ReadonlySet<string>;
  readonly actorMaxStep: number;
  readonly blockers: ReadonlySet<string>;
  readonly byId: ReadonlyMap<string, Combatant>;
  readonly cellById: ReadonlyMap<string, Cell>;
  readonly abilityById: ReadonlyMap<string, AbilityDefinition>;
  readonly actorDefById: ReadonlyMap<string, ActorDefinition>;
  readonly enemyIds: readonly string[];
  readonly allyIds: readonly string[];
  readonly weights: AllyAiWeights;
  readonly positionCache: Map<string, number>;
  readonly enemyThreatCache: Map<string, number>;
  readonly allyThreatCache: Map<string, number>;
  readonly riskCache: Map<string, number>;
  readonly hitRatesCache: Map<string, HitRates>;
  readonly enemyStrikes: readonly EnemyStrike[];
  readonly chestLooters: ReadonlyMap<string, string>;
  readonly enemyDistance: ReadonlyMap<string, number>;
  readonly partyFront: number;
  readonly referenceDefense: number;
  readonly referenceEnemyDefense: number;
}

const EPSILON = 1e-9;

function cellKey(cell: Cell): string {
  return `${cell.x},${cell.y}`;
}

function chebyshev(a: Cell, b: Cell): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

function hasCondition(session: TacticalSession, actorId: string, type: ConditionDefinition['type']): boolean {
  return session.snapshot.combat.conditions.some((entry) => entry.actorId === actorId && entry.type === type);
}

function hitRates(attackBonus: number, defense: number): HitRates {
  let normal = 0;
  let crit = 0;
  for (let roll = 1; roll <= 20; roll += 1) {
    const naturalCrit = roll === 20;
    const hit = roll !== 1 && (naturalCrit || roll + attackBonus >= defense);
    if (!hit) continue;
    if (naturalCrit) crit += 1;
    else normal += 1;
  }
  const normalChance = normal / 20;
  const critChance = crit / 20;
  return { normal: normalChance, crit: critChance, miss: 1 - normalChance - critChance,
    hitChance: normalChance + critChance };
}

function hitProfile(attackBonus: number, defense: number, baseDamage: number): HitProfile {
  const rates = hitRates(attackBonus, defense);
  return { normal: rates.normal, crit: rates.crit, hitChance: rates.hitChance,
    expectedDamage: baseDamage * rates.normal + baseDamage * 2 * rates.crit };
}

function hitProfileCached(ctx: Context, attackBonus: number, defense: number, baseDamage: number): HitProfile {
  const key = `${attackBonus}:${defense}`;
  let rates = ctx.hitRatesCache.get(key);
  if (!rates) {
    rates = hitRates(attackBonus, defense);
    ctx.hitRatesCache.set(key, rates);
  }
  return { normal: rates.normal, crit: rates.crit, hitChance: rates.hitChance,
    expectedDamage: baseDamage * rates.normal + baseDamage * 2 * rates.crit };
}

function skillSuccessProbability(modifier: number, difficulty: number): number {
  let success = 0;
  for (let roll = 1; roll <= 20; roll += 1) if (roll + modifier >= difficulty) success += 1;
  return success / 20;
}

function targetAllowed(
  actorSide: 'ally' | 'enemy',
  actorId: string,
  ability: AbilityDefinition,
  unit: Combatant,
): boolean {
  const rules = ability.tactical;
  if (!rules) return false;
  const relative = unit.side === actorSide ? 'ally' : 'enemy';
  if (!rules.targetFactions.includes(relative)) return false;
  const policy = ability.target ?? 'any';
  if (policy === 'any') return true;
  if (policy === 'self') return unit.id === actorId;
  if (policy === 'ally') return unit.side === actorSide;
  return unit.side !== actorSide;
}

function tileOf(ctx: Context, cell: Cell): BoardTile | undefined {
  return ctx.tiles.get(cellKey(cell));
}

function orthogonalCells(cell: Cell): readonly Cell[] {
  return [
    { x: cell.x, y: cell.y - 1 }, { x: cell.x + 1, y: cell.y },
    { x: cell.x, y: cell.y + 1 }, { x: cell.x - 1, y: cell.y },
  ];
}

/** Same square-range/elevation/sight test as targetableCells, evaluated from an arbitrary cell. */
function canTargetFrom(
  ctx: Context,
  from: Cell,
  aim: Cell,
  rules: TacticalAbilityDefinition,
): boolean {
  if (chebyshev(from, aim) > rules.range) return false;
  const source = tileOf(ctx, from);
  const target = tileOf(ctx, aim);
  if (!source || !target) return false;
  if (Math.abs(target.elevation - source.elevation) > rules.maxElevationDelta) return false;
  return hasClearSight(from, aim, ctx.blockers);
}

/** Walking distance from every traversable cell to the nearest supplied target cell. */
function walkDistances(
  tiles: ReadonlyMap<string, BoardTile>, maxStep: number, targets: readonly Cell[],
): Map<string, number> {
  const distances = new Map<string, number>();
  const queue: Cell[] = [];
  for (const target of targets) {
    const key = cellKey(target);
    if (distances.has(key)) continue;
    const tile = tiles.get(key);
    if (!tile || tile.blocked) continue;
    distances.set(key, 0);
    queue.push(target);
  }
  for (let index = 0; index < queue.length; index += 1) {
    const current = queue[index]!;
    const currentTile = tiles.get(cellKey(current));
    if (!currentTile) continue;
    const nextDistance = distances.get(cellKey(current))! + 1;
    for (const neighbor of orthogonalCells(current)) {
      const key = cellKey(neighbor);
      if (distances.has(key)) continue;
      const tile = tiles.get(key);
      if (!tile || tile.blocked) continue;
      if (Math.abs(tile.elevation - currentTile.elevation) > maxStep) continue;
      distances.set(key, nextDistance);
      queue.push(neighbor);
    }
  }
  return distances;
}

function buildContext(session: TacticalSession, weights: AllyAiWeights): Context | null {
  const turn = session.snapshot.combat.turn;
  if (!turn) return null;
  const actor = session.snapshot.combat.encounter.combatants.find((entry) => entry.id === turn.actorId);
  if (!actor || actor.side !== 'ally' || actor.status !== 'alive') return null;
  const content = session.snapshot.content;
  const actorDef = content.actors.find((entry) => entry.id === actor.actorId);
  if (!actorDef) return null;
  const living = session.snapshot.combat.encounter.combatants.filter((entry) => entry.status === 'alive');
  const allies = living.filter((entry) => entry.side === 'ally');
  const enemies = living.filter((entry) => entry.side === 'enemy');
  const averageDefense = (entries: readonly Combatant[]): number => {
    if (!entries.length) return 12;
    const values = entries.map((entry) => content.actors.find((definition) => definition.id === entry.actorId)?.defense ?? 12);
    return values.reduce((sum, value) => sum + value, 0) / values.length;
  };
  const board = session.snapshot.board;
  const tiles = new Map(board.tiles.map((tile) => [cellKey(tile.cell), tile]));
  const occupied = new Set(board.units.map((unit) => cellKey(unit.cell)));
  const actorMaxStep = board.units.find((unit) => unit.id === actor.id)?.maxStep ?? 0;
  const cellById = new Map(board.units.map((unit) => [unit.id, unit.cell]));
  const enemyCells = enemies.map((enemy) => cellById.get(enemy.id)).filter((cell): cell is Cell => cell !== undefined);
  const enemyDistance = walkDistances(tiles, actorMaxStep, enemyCells);
  const chestLooters = new Map<string, string>();
  for (const point of session.searches) {
    if (point.found || (point.attempted && !point.retryOnFailure)) continue;
    let looterId: string | undefined;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const ally of allies) {
      const hasCheck = session.checks.some((entry) => entry.unitId === ally.id && entry.statistic === point.statistic);
      if (!hasCheck) continue;
      const cell = cellById.get(ally.id);
      if (!cell) continue;
      const distance = Math.max(0, chebyshev(cell, point.cell) - point.range);
      if (distance < bestDistance) {
        bestDistance = distance;
        looterId = ally.id;
      }
    }
    if (looterId) chestLooters.set(point.id, looterId);
  }
  const otherAllies = allies.filter((ally) => ally.id !== actor.id);
  const fallbackEnemyDistance = (cell: Cell): number => enemyCells.length
    ? Math.min(...enemyCells.map((enemyCell) => chebyshev(cell, enemyCell))) : 0;
  const partyFront = otherAllies.length
    ? Math.min(...otherAllies.map((ally) => {
      const cell = cellById.get(ally.id);
      if (!cell) return 0;
      return enemyDistance.get(cellKey(cell)) ?? fallbackEnemyDistance(cell);
    }))
    : 0;
  const actorDefense = (actorDef.defense ?? 12) - (hasCondition(session, actor.id, 'prone') ? 2 : 0);
  const enemyStrikes: EnemyStrike[] = [];
  for (const enemy of enemies) {
    if (hasCondition(session, enemy.id, 'stunned')) continue;
    const definition = content.actors.find((entry) => entry.id === enemy.actorId);
    if (!definition) continue;
    let best: EnemyStrike | null = null;
    for (const abilityId of enemy.abilityIds) {
      const ability = content.abilities.find((entry) => entry.id === abilityId);
      if (!ability) continue;
      const effect = ability.effects.length === 1 ? ability.effects[0] : undefined;
      if (!effect || effect.type !== 'damage') continue;
      const ledger = session.snapshot.uses.find((entry) => entry.actorId === enemy.id && entry.abilityId === abilityId);
      if (ability.uses !== undefined && ledger?.remaining === 0) continue;
      const profile = hitProfile(definition.attackBonus ?? 0, actorDefense, effect.amount);
      const expected = profile.expectedDamage;
      if (best && expected <= best.baseDamage * (best.normal + best.crit * 2)) continue;
      best = { enemyId: enemy.id, baseDamage: effect.amount, normal: profile.normal, crit: profile.crit,
        miss: Math.max(0, 1 - profile.normal - profile.crit),
        range: ability.tactical?.range ?? 1, allowance: definition.movement?.allowance ?? 0 };
    }
    if (best) enemyStrikes.push(best);
  }
  return {
    session,
    actorId: actor.id,
    actorSide: actor.side,
    actorDef,
    actorCombatant: actor,
    board,
    tiles,
    occupied,
    actorMaxStep,
    blockers: new Set(session.snapshot.sightBlockers.map(cellKey)),
    byId: new Map(session.snapshot.combat.encounter.combatants.map((entry) => [entry.id, entry])),
    cellById,
    abilityById: new Map(content.abilities.map((entry) => [entry.id, entry])),
    actorDefById: new Map(content.actors.map((entry) => [entry.id, entry])),
    enemyIds: enemies.map((entry) => entry.id),
    allyIds: allies.map((entry) => entry.id),
    weights,
    positionCache: new Map(),
    enemyThreatCache: new Map(),
    allyThreatCache: new Map(),
    riskCache: new Map(),
    hitRatesCache: new Map(),
    enemyStrikes,
    chestLooters,
    enemyDistance,
    partyFront,
    referenceDefense: averageDefense(allies),
    referenceEnemyDefense: averageDefense(enemies),
  };
}

function cellOf(ctx: Context, unitId: string): Cell {
  const cell = ctx.cellById.get(unitId);
  if (!cell) throw new Error(`Missing board cell for ${unitId}`);
  return cell;
}

function defenseOf(ctx: Context, unitId: string): number {
  const unit = ctx.byId.get(unitId);
  const definition = unit ? ctx.actorDefById.get(unit.actorId) : undefined;
  let defense = definition?.defense ?? 12;
  if (hasCondition(ctx.session, unitId, 'prone')) defense -= 2;
  return defense;
}

function attackBonusOf(ctx: Context, unitId: string): number {
  const unit = ctx.byId.get(unitId);
  const definition = unit ? ctx.actorDefById.get(unit.actorId) : undefined;
  let attackBonus = definition?.attackBonus ?? 0;
  if (hasCondition(ctx.session, unitId, 'prone')) attackBonus -= 2;
  return attackBonus;
}

/** Best expected single-target damage an enemy can threaten with, against an average party defense. */
function enemyThreat(ctx: Context, enemyId: string): number {
  const cached = ctx.enemyThreatCache.get(enemyId);
  if (cached !== undefined) return cached;
  const unit = ctx.byId.get(enemyId);
  const definition = unit ? ctx.actorDefById.get(unit.actorId) : undefined;
  let best = 0;
  if (definition) {
    for (const abilityId of unit!.abilityIds) {
      const ability = ctx.abilityById.get(abilityId);
      if (!ability) continue;
      for (const effect of ability.effects) {
        if (effect.type !== 'damage') continue;
        const profile = hitProfileCached(ctx, definition.attackBonus ?? 0, ctx.referenceDefense, effect.amount);
        best = Math.max(best, profile.expectedDamage);
      }
    }
  }
  ctx.enemyThreatCache.set(enemyId, best);
  return best;
}

/** Best expected damage an ally can produce, used to value curing its stun. */
function allyOutputThreat(ctx: Context, allyId: string): number {
  const cached = ctx.allyThreatCache.get(allyId);
  if (cached !== undefined) return cached;
  const unit = ctx.byId.get(allyId);
  const definition = unit ? ctx.actorDefById.get(unit.actorId) : undefined;
  let best = 0;
  if (definition) {
    for (const abilityId of unit!.abilityIds) {
      const ability = ctx.abilityById.get(abilityId);
      if (!ability) continue;
      for (const effect of ability.effects) {
        if (effect.type !== 'damage') continue;
        const profile = hitProfileCached(ctx, definition.attackBonus ?? 0, ctx.referenceEnemyDefense, effect.amount);
        best = Math.max(best, profile.expectedDamage);
      }
    }
  }
  ctx.allyThreatCache.set(allyId, best);
  return best;
}

function enemyReach(ctx: Context, enemyId: string): number {
  const unit = ctx.byId.get(enemyId);
  const definition = unit ? ctx.actorDefById.get(unit.actorId) : undefined;
  if (!unit || !definition) return 0;
  let range = 0;
  for (const abilityId of unit.abilityIds) {
    const ability = ctx.abilityById.get(abilityId);
    if (!ability || !ability.tactical) continue;
    if (!ability.effects.some((effect) => effect.type === 'damage')) continue;
    range = Math.max(range, ability.tactical.range);
  }
  return (definition.movement?.allowance ?? 0) + range;
}

/** Approximate incoming damage to a unit standing on a cell, from all non-stunned enemies. */
function threatAt(ctx: Context, cell: Cell, defense: number): number {
  let total = 0;
  for (const enemyId of ctx.enemyIds) {
    if (hasCondition(ctx.session, enemyId, 'stunned')) continue;
    const enemy = ctx.byId.get(enemyId);
    const definition = enemy ? ctx.actorDefById.get(enemy.actorId) : undefined;
    if (!enemy || !definition) continue;
    const distance = chebyshev(cell, cellOf(ctx, enemyId));
    if (distance > enemyReach(ctx, enemyId)) continue;
    let best = 0;
    for (const abilityId of enemy.abilityIds) {
      const ability = ctx.abilityById.get(abilityId);
      if (!ability?.tactical) continue;
      if (distance > (definition.movement?.allowance ?? 0) + ability.tactical.range) continue;
      for (const effect of ability.effects) {
        if (effect.type !== 'damage') continue;
        const profile = hitProfileCached(ctx, definition.attackBonus ?? 0, defense, effect.amount);
        best = Math.max(best, profile.expectedDamage);
      }
    }
    total += best;
  }
  return total;
}

function nearestAllyDistance(ctx: Context, cell: Cell): number {
  const others = ctx.allyIds.filter((allyId) => allyId !== ctx.actorId);
  if (!others.length) return 0;
  return Math.min(...others.map((allyId) => chebyshev(cell, cellOf(ctx, allyId))));
}

function formationPenalty(ctx: Context, cell: Cell): number {
  if (!ctx.enemyIds.length || ctx.allyIds.length <= 1) return 0;
  const distance = ctx.enemyDistance.get(cellKey(cell))
    ?? Math.min(...ctx.enemyIds.map((enemyId) => chebyshev(cell, cellOf(ctx, enemyId))));
  const lead = Math.max(0, (ctx.partyFront - 1) - distance);
  return lead * ctx.weights.formation;
}

function positionScore(ctx: Context, cell: Cell): number {
  const key = cellKey(cell);
  const cached = ctx.positionCache.get(key);
  if (cached !== undefined) return cached;
  const threat = threatAt(ctx, cell, defenseOf(ctx, ctx.actorId));
  const score = -threat * ctx.weights.threatAvoidance - nearestAllyDistance(ctx, cell) * ctx.weights.cohesion
    - formationPenalty(ctx, cell);
  ctx.positionCache.set(key, score);
  return score;
}

/** Probability that the enemies able to reach a cell deal at least hp total this round. */
function downRisk(ctx: Context, cell: Cell, hp: number): number {
  if (hp <= 0) return 1;
  const key = `${cellKey(cell)}:${hp}`;
  const cached = ctx.riskCache.get(key);
  if (cached !== undefined) return cached;
  let distribution: number[] = [1];
  for (const strike of ctx.enemyStrikes) {
    const distance = chebyshev(cell, cellOf(ctx, strike.enemyId));
    if (distance > strike.allowance + strike.range) continue;
    const crit = strike.baseDamage * 2;
    const next = new Array<number>(distribution.length + crit).fill(0);
    for (let damage = 0; damage < distribution.length; damage += 1) {
      const probability = distribution[damage]!;
      if (probability === 0) continue;
      next[damage] = next[damage]! + probability * strike.miss;
      next[damage + strike.baseDamage] = next[damage + strike.baseDamage]! + probability * strike.normal;
      next[damage + crit] = next[damage + crit]! + probability * strike.crit;
    }
    distribution = next;
  }
  let risk = 0;
  for (let damage = hp; damage < distribution.length; damage += 1) risk += distribution[damage] ?? 0;
  const clamped = Math.max(0, Math.min(1, risk));
  ctx.riskCache.set(key, clamped);
  return clamped;
}

function safetyScore(ctx: Context, cell: Cell, hp: number): number {
  return positionScore(ctx, cell) - downRisk(ctx, cell, hp) * ctx.weights.deathAvoidance;
}

function planScore(ctx: Context, destination: Destination, utility: number, actorHeal: number): number {
  return utility + safetyScore(ctx, destination.cell, ctx.actorCombatant.hp + actorHeal) - destination.cost * 0.01;
}

function pathDistancesToTargets(ctx: Context, targets: readonly Cell[]): Map<string, number> {
  return walkDistances(ctx.tiles, ctx.actorMaxStep, targets);
}

function nearestEnemyDistance(ctx: Context, cell: Cell, distances: ReadonlyMap<string, number>): number {
  const cached = distances.get(cellKey(cell));
  if (cached !== undefined) return cached;
  if (!ctx.enemyIds.length) return 0;
  return Math.min(...ctx.enemyIds.map((enemyId) => chebyshev(cell, cellOf(ctx, enemyId))));
}

/** Shared stock never refills on rest, so potions are reserved for real danger. */
function itemHealValue(ctx: Context, targetId: string, healed: number): number {
  if (healed <= 0) return 0;
  const target = ctx.byId.get(targetId);
  if (!target) return 0;
  const fraction = target.hp / Math.max(1, target.maxHp);
  const incoming = threatAt(ctx, cellOf(ctx, targetId), defenseOf(ctx, targetId));
  let value = healed * ctx.weights.heal * 0.8;
  if (target.hp <= incoming) value += ctx.weights.preventDown * 1.2;
  else if (target.hp <= incoming * 1.5) value += ctx.weights.preventDown * 0.4;
  if (fraction <= 0.35) value *= 1.3;
  else if (fraction <= 0.5) value *= 0.9;
  else value *= 0.3;
  return Math.max(0, value);
}

function enemyConditionValue(ctx: Context, targetId: string, condition: ConditionDefinition): number {
  if (condition.type === 'poisoned') return condition.damage * condition.turns * 0.75;
  if (condition.type === 'stunned') return condition.turns * enemyThreat(ctx, targetId) * 0.9;
  return condition.turns * (1.2 + enemyThreat(ctx, targetId) * 0.1);
}

function healValue(ctx: Context, targetId: string, healed: number): number {
  if (healed <= 0) return 0;
  const target = ctx.byId.get(targetId);
  if (!target) return 0;
  const fraction = target.hp / Math.max(1, target.maxHp);
  const incoming = threatAt(ctx, cellOf(ctx, targetId), defenseOf(ctx, targetId));
  const endangered = incoming > 0.5;
  const urgency = fraction <= 0.35 ? 1.6 : fraction <= 0.5 ? 1.25 : fraction <= 0.7 ? 0.95
    : endangered ? 0.85 : 0.35;
  const pressure = 1 + Math.min(1, incoming / Math.max(1, target.hp));
  let value = healed * ctx.weights.heal * urgency * pressure;
  if (target.hp <= incoming) value += ctx.weights.preventDown;
  else if (target.hp <= incoming * 1.5) value += ctx.weights.preventDown * 0.35;
  return Math.max(0, value);
}

function conditionCureValue(ctx: Context, targetId: string, entry: { readonly type: ConditionDefinition['type']; readonly turns: number; readonly damage?: number }): number {
  if (entry.type === 'poisoned') return (entry.damage ?? 0) * entry.turns + 4;
  if (entry.type === 'stunned') return allyOutputThreat(ctx, targetId) + 3;
  return 2;
}

interface AbilityPlanInput {
  readonly ability: AbilityDefinition;
  readonly effect: { readonly type: 'damage' | 'heal'; readonly amount: number };
  readonly targetIds: readonly string[];
}

function abilityUtility(ctx: Context, input: AbilityPlanInput): number {
  const { ability, effect, targetIds } = input;
  let utility = 0;
  for (const targetId of targetIds) {
    const target = ctx.byId.get(targetId);
    if (!target) continue;
    if (effect.type === 'heal') {
      if (target.side !== ctx.actorSide) {
        utility -= effect.amount;
        continue;
      }
      const healed = Math.min(effect.amount, target.maxHp - target.hp);
      utility += healValue(ctx, targetId, healed);
      continue;
    }
    if (target.side === ctx.actorSide) {
      const base = effect.amount;
      utility -= base * 2.5;
      if (target.hp <= base * 2) utility -= 30;
      continue;
    }
    const targetDef = ctx.actorDefById.get(target.actorId);
    if (ctx.actorDef.attackBonus === undefined || targetDef?.defense === undefined) continue;
    const profile = hitProfileCached(ctx, attackBonusOf(ctx, ctx.actorId), defenseOf(ctx, targetId), effect.amount);
    const removed = profile.normal * Math.min(target.hp, effect.amount)
      + profile.crit * Math.min(target.hp, effect.amount * 2);
    const woundedBonus = target.hp < target.maxHp ? 0.25 : 0;
    utility += removed * (ctx.weights.damage + woundedBonus + enemyThreat(ctx, targetId) * 0.04);
    const killChance = (effect.amount >= target.hp ? profile.normal : 0)
      + (effect.amount * 2 >= target.hp ? profile.crit : 0);
    if (killChance > 0) utility += killChance * (ctx.weights.killBase + enemyThreat(ctx, targetId));
    for (const condition of ability.onHit ?? []) {
      utility += profile.hitChance * enemyConditionValue(ctx, targetId, condition);
    }
  }
  if (ability.uses !== undefined) utility -= effect.type === 'heal' ? ctx.weights.healReserve : ctx.weights.useReserve;
  return utility;
}

interface ChestObjective {
  readonly point: NonNullable<TacticalSession['searches'][number]>;
  readonly utility: number;
}

function healingStock(ctx: Context): number {
  let total = 0;
  for (const entry of ctx.session.inventory) {
    if (entry.quantity <= 0) continue;
    const potion = ctx.session.potions.find((candidate) => candidate.id === entry.potionId);
    if (potion && potion.healing > 0) total += entry.quantity;
  }
  return total;
}

function chestObjectives(ctx: Context): readonly ChestObjective[] {
  const stock = healingStock(ctx);
  const objectives: ChestObjective[] = [];
  for (const point of ctx.session.searches) {
    if (point.found || (point.attempted && !point.retryOnFailure)) continue;
    if (ctx.chestLooters.get(point.id) !== ctx.actorId) continue;
    const check = ctx.session.checks.find((entry) => entry.unitId === ctx.actorId && entry.statistic === point.statistic);
    if (!check) continue;
    const potion = ctx.session.potions.find((entry) => entry.id === point.potionId);
    if (!potion) continue;
    const success = skillSuccessProbability(check.modifier, point.difficulty);
    const baseWorth = potion.healing > 0 ? Math.min(potion.healing, 16) : 6;
    let worth = baseWorth * ctx.weights.inspectValue;
    if (potion.healing > 0 && stock === 0) worth *= 1.5;
    const utility = success * worth;
    if (utility > 0) objectives.push({ point, utility });
  }
  return objectives;
}

function abilityAvailable(ctx: Context, ability: AbilityDefinition): boolean {
  if (!ability.tactical || ability.effects.length !== 1) return false;
  if (!ctx.actorCombatant.abilityIds.includes(ability.id)) return false;
  const ledger = ctx.session.snapshot.uses.find((entry) => entry.actorId === ctx.actorId && entry.abilityId === ability.id);
  if (!ledger) return false;
  return ledger.remaining === null || ledger.remaining > 0;
}

function destinationsOf(ctx: Context, remaining: number): readonly Destination[] {
  const origin = cellOf(ctx, ctx.actorId);
  const originKey = cellKey(origin);
  const originDestination: Destination = { cell: origin, cost: 0, key: originKey };
  if (remaining <= 0) return [originDestination];
  const destinations: Destination[] = [originDestination];
  const visited = new Set<string>([originKey]);
  const queue: { readonly cell: Cell; readonly cost: number }[] = [{ cell: origin, cost: 0 }];
  for (let index = 0; index < queue.length; index += 1) {
    const current = queue[index]!;
    if (current.cost >= remaining) continue;
    const currentTile = tileOf(ctx, current.cell);
    if (!currentTile || currentTile.blocked) continue;
    for (const neighbor of orthogonalCells(current.cell)) {
      const key = cellKey(neighbor);
      if (visited.has(key)) continue;
      const tile = tileOf(ctx, neighbor);
      if (!tile || tile.blocked) continue;
      if (Math.abs(tile.elevation - currentTile.elevation) > ctx.actorMaxStep) continue;
      visited.add(key);
      const cost = current.cost + 1;
      queue.push({ cell: neighbor, cost });
      if (!ctx.occupied.has(key)) destinations.push({ cell: neighbor, cost, key });
    }
  }
  return destinations;
}

function rankDestinations(ctx: Context, destinations: readonly Destination[]): readonly Destination[] {
  const hp = ctx.actorCombatant.hp;
  return [...destinations].sort((left, right) => {
    const leftScore = safetyScore(ctx, left.cell, hp) - left.cost * 0.01;
    const rightScore = safetyScore(ctx, right.cell, hp) - right.cost * 0.01;
    if (rightScore !== leftScore) return rightScore - leftScore;
    return left.cost - right.cost;
  });
}

function better(candidate: Plan, best: Plan | null): boolean {
  if (!best) return true;
  if (candidate.score > best.score + EPSILON) return true;
  if (Math.abs(candidate.score - best.score) <= EPSILON) {
    if (candidate.cost < best.cost) return true;
  }
  return false;
}

function areaCellsFor(rules: TacticalAbilityDefinition, aim: Cell): Set<string> {
  const cells = new Set<string>();
  for (const offset of rules.area) {
    const cell = { x: aim.x + offset.x, y: aim.y + offset.y };
    cells.add(cellKey(cell));
  }
  return cells;
}

function enumerateActivePlans(ctx: Context, ordered: readonly Destination[]): Plan | null {
  let best: Plan | null = null;
  if (!ctx.session.snapshot.movement) return null;
  const reachableKeys = new Set(ordered.map((destination) => destination.key));

  // Abilities: candidate aims are derived from every target an area offset could cover.
  for (const ability of ctx.session.snapshot.content.abilities) {
    if (!abilityAvailable(ctx, ability)) continue;
    const rules = ability.tactical!;
    const effect = ability.effects[0]!;
    if (effect.type === 'damage') {
      if (ctx.actorDef.attackBonus === undefined) continue;
    }
    const aimed = new Set<string>();
    for (const unit of ctx.session.snapshot.combat.encounter.combatants) {
      if (unit.status !== 'alive') continue;
      if (!targetAllowed(ctx.actorSide, ctx.actorId, ability, unit)) continue;
      if (effect.type === 'damage' && unit.id === ctx.actorId) continue;
      const unitCell = cellOf(ctx, unit.id);
      for (const offset of rules.area) {
        const aim = { x: unitCell.x - offset.x, y: unitCell.y - offset.y };
        const key = cellKey(aim);
        if (aimed.has(key) || !tileOf(ctx, aim)) continue;
        aimed.add(key);
      }
    }
    const actorAllowed = targetAllowed(ctx.actorSide, ctx.actorId, ability, ctx.actorCombatant);
    const actorHeal = ctx.actorCombatant.maxHp - ctx.actorCombatant.hp;
    for (const aimKey of aimed) {
      const aim = aimFromKey(aimKey);
      const area = areaCellsFor(rules, aim);
      const baseTargets: string[] = [];
      for (const unit of ctx.session.snapshot.combat.encounter.combatants) {
        if (unit.status !== 'alive' || unit.id === ctx.actorId) continue;
        if (!targetAllowed(ctx.actorSide, ctx.actorId, ability, unit)) continue;
        if (!area.has(cellKey(cellOf(ctx, unit.id)))) continue;
        baseTargets.push(unit.id);
      }
      const baseUtility = baseTargets.length
        ? abilityUtility(ctx, { ability, effect, targetIds: baseTargets }) : 0;
      const allowWithout = baseTargets.length > 0 && baseUtility > 0;
      const allowWith = actorAllowed && effect.type === 'heal'
        && [...area].some((key) => reachableKeys.has(key));
      if (!allowWithout && !allowWith) continue;
      let bestWithout: Destination | null = null;
      let bestWith: { readonly destination: Destination; readonly utility: number; readonly score: number } | null = null;
      for (const destination of ordered) {
        const includesActor = actorAllowed && area.has(destination.key);
        if (includesActor) {
          if (!allowWith) continue;
          if (!canTargetFrom(ctx, destination.cell, aim, rules)) continue;
          const utility = abilityUtility(ctx, { ability, effect,
            targetIds: [...baseTargets, ctx.actorId] });
          if (utility <= 0) continue;
          const score = planScore(ctx, destination, utility, Math.min(effect.amount, actorHeal));
          if (!bestWith || score > bestWith.score) bestWith = { destination, utility, score };
          continue;
        }
        if (!allowWithout) continue;
        if (bestWithout) continue;
        if (!canTargetFrom(ctx, destination.cell, aim, rules)) continue;
        bestWithout = destination;
        if (!allowWith) break;
      }
      if (bestWithout) {
        const score = planScore(ctx, bestWithout, baseUtility, 0);
        const plan: Plan = { destination: bestWithout.cell, cost: bestWithout.cost,
          action: { kind: 'ability', abilityId: ability.id, aim }, score, utility: baseUtility };
        if (better(plan, best)) best = plan;
      }
      if (bestWith) {
        const plan: Plan = { destination: bestWith.destination.cell, cost: bestWith.destination.cost,
          action: { kind: 'ability', abilityId: ability.id, aim }, score: bestWith.score, utility: bestWith.utility };
        if (better(plan, best)) best = plan;
      }
    }
  }

  // Consumables: spend an action to heal or cure. Shared stock is finite, so value is slightly reduced.
  for (const entry of ctx.session.inventory) {
    if (entry.quantity <= 0) continue;
    const potion = ctx.session.potions.find((candidate) => candidate.id === entry.potionId);
    if (!potion) continue;
    for (const target of ctx.session.snapshot.combat.encounter.combatants) {
      if (target.status !== 'alive' || target.side !== 'ally') continue;
      if (potion.target === 'self' && target.id !== ctx.actorId) continue;
      const conditions = ctx.session.snapshot.combat.conditions.filter((condition) =>
        condition.actorId === target.id && (potion.cures ?? []).includes(condition.type));
      const healed = Math.min(potion.healing, target.maxHp - target.hp);
      let utility = itemHealValue(ctx, target.id, healed);
      for (const condition of conditions) {
        utility += conditionCureValue(ctx, target.id, condition);
      }
      utility -= ctx.weights.itemReserve;
      if (utility <= 0) continue;
      if (potion.healing === 0 && conditions.length === 0) continue;
      const targetIsActor = target.id === ctx.actorId;
      if (targetIsActor) {
        const actorHeal = potion.healing > 0 ? healed : 0;
        for (const destination of ordered) {
          const score = planScore(ctx, destination, utility, actorHeal);
          const plan: Plan = { destination: destination.cell, cost: destination.cost,
            action: { kind: 'item', potionId: potion.id, targetId: target.id }, score, utility };
          if (better(plan, best)) best = plan;
        }
        continue;
      }
      const targetCell = cellOf(ctx, target.id);
      const targetTile = tileOf(ctx, targetCell);
      if (!targetTile) continue;
      for (const destination of ordered) {
        if (chebyshev(destination.cell, targetCell) > potion.range) continue;
        const fromTile = tileOf(ctx, destination.cell);
        if (!fromTile) continue;
        if (Math.abs(fromTile.elevation - targetTile.elevation) > potion.maxElevationDelta) continue;
        const score = planScore(ctx, destination, utility, 0);
        const plan: Plan = { destination: destination.cell, cost: destination.cost,
          action: { kind: 'item', potionId: potion.id, targetId: target.id }, score, utility };
        if (better(plan, best)) best = plan;
        break;
      }
    }
  }

  // Map chests: inspect when in reach, otherwise spend movement advancing toward the chest.
  for (const objective of chestObjectives(ctx)) {
    const { point, utility } = objective;
    const pointTile = tileOf(ctx, point.cell);
    if (!pointTile) continue;
    let inspected = false;
    for (const destination of ordered) {
      if (chebyshev(destination.cell, point.cell) > point.range) continue;
      const fromTile = tileOf(ctx, destination.cell);
      if (!fromTile) continue;
      if (Math.abs(fromTile.elevation - pointTile.elevation) > point.maxElevationDelta) continue;
      const commit = ctx.actorCombatant.hp * 2 > ctx.actorCombatant.maxHp ? 30 : 0;
      const score = planScore(ctx, destination, utility, 0) + commit;
      const plan: Plan = { destination: destination.cell, cost: destination.cost,
        action: { kind: 'inspect', locationId: point.id }, score, utility };
      if (better(plan, best)) best = plan;
      inspected = true;
      break;
    }
    if (inspected) continue;
    const distances = pathDistancesToTargets(ctx, chestReachCells(ctx, point));
    const originKey = cellKey(cellOf(ctx, ctx.actorId));
    const originDistance = distances.get(originKey)
      ?? Math.max(0, chebyshev(cellOf(ctx, ctx.actorId), point.cell) - point.range);
    let bestDestination: Destination | null = null;
    let bestDistance = originDistance;
    for (const destination of ordered) {
      if (destination.cost === 0) continue;
      const distance = distances.get(destination.key)
        ?? Math.max(0, chebyshev(destination.cell, point.cell) - point.range);
      if (distance >= bestDistance) continue;
      bestDistance = distance;
      bestDestination = destination;
    }
    if (bestDestination) {
      const commit = ctx.actorCombatant.hp * 2 > ctx.actorCombatant.maxHp ? 30 : 0;
      const plan: Plan = { destination: bestDestination.cell, cost: bestDestination.cost,
        action: { kind: 'move' }, score: planScore(ctx, bestDestination, utility, 0) + commit, utility };
      if (better(plan, best)) best = plan;
    }
  }
  // Rescue: spend the action to lift a downed ally before combat closure kills it.
  if (!ctx.session.snapshot.combat.rescuedBy.includes(ctx.actorId)) {
    for (const target of ctx.session.snapshot.combat.encounter.combatants) {
      if (target.side !== 'ally' || target.status !== 'downed') continue;
      const utility = ctx.weights.rescue + target.maxHp * 0.5;
      const destination = ordered[0]!;
      const score = planScore(ctx, destination, utility, 0);
      const plan: Plan = { destination: destination.cell, cost: destination.cost,
        action: { kind: 'rescue', targetId: target.id }, score, utility };
      if (better(plan, best)) best = plan;
    }
  }
  return best;
}

/** Cells from which the actor's reach/elevation rules allow inspecting a search point. */
function chestReachCells(ctx: Context, point: NonNullable<TacticalSession['searches'][number]>): Cell[] {
  const pointTile = tileOf(ctx, point.cell);
  if (!pointTile) return [];
  const cells: Cell[] = [];
  for (const tile of ctx.board.tiles) {
    if (tile.blocked) continue;
    if (chebyshev(tile.cell, point.cell) > point.range) continue;
    if (Math.abs(tile.elevation - pointTile.elevation) > point.maxElevationDelta) continue;
    cells.push(tile.cell);
  }
  return cells;
}

function aimFromKey(key: string): Cell {
  const [x, y] = key.split(',').map(Number);
  return { x: x ?? 0, y: y ?? 0 };
}

function approachPlan(ctx: Context, destinations: readonly Destination[]): Plan | null {
  const enemyDistances = ctx.enemyDistance;
  const chests = chestObjectives(ctx).map((objective) => {
    const reachCells = chestReachCells(ctx, objective.point);
    return { objective, distances: reachCells.length ? pathDistancesToTargets(ctx, reachCells) : new Map<string, number>() };
  });
  if (!ctx.enemyIds.length && !chests.length) return null;
  let best: Plan | null = null;
  const threatFactor = ctx.weights.approachThreat;
  for (const destination of destinations) {
    const threat = threatAt(ctx, destination.cell, defenseOf(ctx, ctx.actorId));
    let score = -Infinity;
    if (ctx.enemyIds.length) {
      const distance = nearestEnemyDistance(ctx, destination.cell, enemyDistances);
      score = Math.max(score, -distance * ctx.weights.approach - threat * threatFactor);
    }
    for (const chest of chests) {
      const reachKey = cellKey(destination.cell);
      const distance = chest.distances.get(reachKey)
        ?? Math.max(0, chebyshev(destination.cell, chest.objective.point.cell) - chest.objective.point.range);
      score = Math.max(score, -distance * ctx.weights.approach - threat * threatFactor + chest.objective.utility);
    }
    score -= nearestAllyDistance(ctx, destination.cell) * ctx.weights.cohesion;
    score -= formationPenalty(ctx, destination.cell);
    score -= downRisk(ctx, destination.cell, ctx.actorCombatant.hp) * ctx.weights.deathAvoidance;
    const plan: Plan = { destination: destination.cell, cost: destination.cost,
      action: { kind: 'move' }, score, utility: score };
    if (better(plan, best)) best = plan;
  }
  return best;
}

function postActionMove(ctx: Context, destinations: readonly Destination[]): Plan | null {
  let best: Plan | null = null;
  for (const destination of destinations) {
    if (destination.cost === 0) continue;
    const score = safetyScore(ctx, destination.cell, ctx.actorCombatant.hp) - destination.cost * 0.01;
    const plan: Plan = { destination: destination.cell, cost: destination.cost,
      action: { kind: 'move' }, score, utility: score };
    if (better(plan, best)) best = plan;
  }
  return best;
}

function commandFor(ctx: Context, plan: Plan): TacticalCommand {
  const origin = cellOf(ctx, ctx.actorId);
  if (plan.destination.x !== origin.x || plan.destination.y !== origin.y) {
    return { type: 'move', to: plan.destination };
  }
  switch (plan.action.kind) {
    case 'ability': return { type: 'ability', abilityId: plan.action.abilityId, aim: plan.action.aim };
    case 'item': return { type: 'item', potionId: plan.action.potionId, targetId: plan.action.targetId };
    case 'inspect': return { type: 'inspect', locationId: plan.action.locationId };
    case 'rescue': return { type: 'rescue', targetId: plan.action.targetId };
    case 'move':
    case 'wait': return { type: 'wait' };
  }
}

/**
 * Choose one legal command for the active ally turn. Returns null when no ally turn is active.
 * Movement is emitted first; the simulator calls this again once the actor stands on the chosen cell.
 */
export function chooseAllyCommand(session: TacticalSession, options: AllyAiOptions = {}): TacticalCommand | null {
  const weights = { ...DEFAULT_ALLY_AI_WEIGHTS, ...options.weights };
  const ctx = buildContext(session, weights);
  if (!ctx) return null;
  const turn = session.snapshot.combat.turn!;
  const movement = session.snapshot.movement;
  if (!movement) return null;

  if (turn.acted) {
    if (movement.remaining <= 0) return { type: 'wait' };
    const destinations = destinationsOf(ctx, movement.remaining);
    const origin = cellOf(ctx, ctx.actorId);
    const originScore = safetyScore(ctx, origin, ctx.actorCombatant.hp);
    const move = postActionMove(ctx, destinations);
    if (move && move.score > originScore + 0.25) return commandFor(ctx, move);
    return { type: 'wait' };
  }

  const destinations = destinationsOf(ctx, movement.remaining);
  const ordered = rankDestinations(ctx, destinations);
  const active = enumerateActivePlans(ctx, ordered);
  if (active && active.utility > 0) return commandFor(ctx, active);

  const approach = approachPlan(ctx, destinations);
  if (approach && approach.cost > 0) return commandFor(ctx, approach);
  return { type: 'wait' };
}
