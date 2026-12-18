// Utility-based enemy planning.
// Design adapted from Yuka's GoalEvaluator/Think arbitration (MIT, https://github.com/Mugen87/yuka):
// evaluators score options and the best is selected. This module adds legal-plan enumeration,
// seeded tie-breaking and serializable state so the model fits this game's rules and saves.
import type { ConditionResult } from './conditionCombat.js';
import { createTargeting, targetableCells, previewTarget } from './targeting.js';
import { reachableMoves } from './movement.js';
import { activeTacticalActor, confirmTacticalAbility, endTacticalTurn, moveTacticalUnit, tacticalFailure } from './tacticalTurn.js';
import { createTacticalSession, type TacticalSession } from './tacticalSession.js';
import { drawTicket } from './chooseEnemyAbility.js';
import { canTraverseStep, orthogonalNeighbors, tileAt, type Cell, type TacticalBoard } from './board.js';
import type { RandomState } from './random.js';
import type { ContentAbilityExecution } from './useContentAbility.js';

/** Integer weights keep every score a reproducible safe integer. Values are tuning defaults, not canonical balance. */
export interface TacticalAiWeights {
  readonly damage: number;
  readonly lethal: number;
  readonly focusFire: number;
  readonly healing: number;
  readonly rescue: number;
  readonly friendlyFire: number;
  readonly closing: number;
  readonly rating: number;
}
export interface TacticalAiProfile {
  readonly weights: TacticalAiWeights;
  /** Points below the best score that remain selectable. 0 always picks the optimum. */
  readonly slack: number;
  /** Hard cap on enumerated plans; truncation is reported, never silent. */
  readonly candidateBudget: number;
}
export const DEFAULT_TACTICAL_AI_PROFILE: TacticalAiProfile = Object.freeze({
  weights: Object.freeze({ damage: 6, lethal: 40, focusFire: 4, healing: 5, rescue: 12,
    friendlyFire: 10, closing: 2, rating: 2 }),
  slack: 0,
  candidateBudget: 256,
});

export interface EnemyPlan {
  /** Null means hold position. */
  readonly moveTo: Cell | null;
  readonly abilityId: string | null;
  readonly aim: Cell | null;
  readonly score: number;
  readonly features: {
    readonly damage: number;
    readonly lethal: boolean;
    readonly focusFire: boolean;
    readonly healing: number;
    readonly rescue: boolean;
    readonly friendlyFireLoss: number;
    readonly closing: number;
    readonly rating: number;
  };
}
export interface EnemyPlanSet {
  readonly plans: readonly EnemyPlan[];
  readonly truncated: boolean;
}

function safeProfile(profile: TacticalAiProfile): boolean {
  const weights = Object.values(profile.weights);
  return weights.every((weight) => Number.isSafeInteger(weight))
    && Number.isSafeInteger(profile.slack) && profile.slack >= 0
    && Number.isSafeInteger(profile.candidateBudget) && profile.candidateBudget > 0;
}
function scoreOf(plan: EnemyPlan, weights: TacticalAiWeights): number {
  const f = plan.features;
  return f.damage * weights.damage + (f.lethal ? weights.lethal : 0) + (f.focusFire ? weights.focusFire : 0)
    + f.healing * weights.healing + (f.rescue ? weights.rescue : 0) - f.friendlyFireLoss * weights.friendlyFire
    + f.closing * weights.closing + f.rating * weights.rating;
}
function distance(a: Cell, b: Cell): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}
function cellKey(cell: Cell): string {
  return `${cell.x},${cell.y}`;
}
/** Shortest legal walking distance from every reachable cell to the nearest living ally. */
function pathDistances(board: TacticalBoard, unitId: string, targets: readonly Cell[]): ReadonlyMap<string, number> {
  const distances = new Map<string, number>();
  const queue: Cell[] = [];
  for (const target of targets) {
    const tile = tileAt(board, target);
    if (!tile || tile.blocked || distances.has(cellKey(target))) continue;
    distances.set(cellKey(target), 0);
    queue.push(target);
  }
  for (let index = 0; index < queue.length; index++) {
    const current = queue[index]!;
    const nextDistance = distances.get(cellKey(current))! + 1;
    for (const neighbor of orthogonalNeighbors(board, current)) {
      const key = cellKey(neighbor);
      if (distances.has(key) || !canTraverseStep(board, unitId, current, neighbor)) continue;
      distances.set(key, nextDistance);
      queue.push(neighbor);
    }
  }
  return distances;
}
function withUnitAt(session: TacticalSession, unitId: string, cell: Cell): TacticalSession {
  return { ...session, snapshot: { ...session.snapshot, board: { ...session.snapshot.board,
    units: session.snapshot.board.units.map((unit) => unit.id === unitId ? { ...unit, cell } : unit) } } };
}

/** Pure scoring of one planned action at a hypothetical position; never rolls or spends resources. */
function actionPlan(
  session: TacticalSession, actorId: string, origin: Cell, destination: Cell,
  ability: { id: string; rating: number }, aim: Cell, targets: readonly string[], weights: TacticalAiWeights,
): EnemyPlan {
  const abilityEffects = session.snapshot.content.abilities.find((entry) => entry.id === ability.id)!.effects;
  const effect = abilityEffects[0]!;
  const byId = new Map(session.snapshot.combat.encounter.combatants.map((actor) => [actor.id, actor]));
  const side = byId.get(actorId)!.side;
  let damage = 0; let healing = 0; let friendlyFireLoss = 0; let lethal = false; let focusFire = false; let rescue = false;
  for (const targetId of targets) {
    const target = byId.get(targetId)!;
    if (effect.type === 'damage') {
      if (target.side === side) friendlyFireLoss += Math.min(effect.amount, target.hp);
      else {
        damage += effect.amount;
        if (target.hp <= effect.amount) lethal = true;
        if (target.hp < target.maxHp) focusFire = true;
      }
    } else {
      healing += Math.min(effect.amount, target.maxHp - target.hp);
      if (target.hp * 3 <= target.maxHp * 2) rescue = true;
    }
  }
  const features = { damage, lethal, focusFire, healing, rescue, friendlyFireLoss,
    closing: distance(origin, aim) - distance(destination, aim), rating: ability.rating };
  const plan = { moveTo: destination.x === origin.x && destination.y === origin.y ? null : destination,
    abilityId: ability.id, aim, score: 0, features };
  return Object.freeze({ ...plan, score: scoreOf(plan, weights) });
}

function approachPlan(session: TacticalSession, origin: Cell, destination: Cell, weights: TacticalAiWeights,
  pathDistance: ReadonlyMap<string, number>): EnemyPlan | null {
  const enemies = session.snapshot.combat.encounter.combatants.filter((actor) => actor.side === 'ally' && actor.status === 'alive');
  if (!enemies.length) return null;
  const positions = enemies.map((actor) => session.snapshot.board.units.find((unit) => unit.id === actor.id)!.cell);
  // Prefer real walking distance so enemies follow stairs and detours around obstacles;
  // fall back to Chebyshev only when either cell has no legal route to an ally.
  const originPath = pathDistance.get(cellKey(origin));
  const destinationPath = pathDistance.get(cellKey(destination));
  const before = originPath ?? Math.min(...positions.map((cell) => distance(origin, cell)));
  const after = destinationPath ?? Math.min(...positions.map((cell) => distance(destination, cell)));
  const features = { damage: 0, lethal: false, focusFire: false, healing: 0, rescue: false,
    friendlyFireLoss: 0, closing: before - after, rating: 0 };
  const plan = { moveTo: destination, abilityId: null, aim: null, score: 0, features };
  return Object.freeze({ ...plan, score: scoreOf(plan, weights) });
}

/** Enumerate legal plans for the active enemy turn, deterministically and without spending resources. */
export function enumerateEnemyPlans(input: TacticalSession, profile: TacticalAiProfile): ConditionResult<EnemyPlanSet> {
  if (!safeProfile(profile)) return tacticalFailure('profile', 'Expected integer weights, non-negative slack and a positive budget', 'invalid-ai');
  const checked = createTacticalSession(input);
  if (!checked.ok) return checked;
  const session = checked.value;
  const actor = activeTacticalActor(session, true);
  if (!actor.ok) return actor;
  if (actor.value.side !== 'enemy') return tacticalFailure('actorId', 'Expected an active enemy turn', 'invalid-target');
  const actorId = actor.value.id;
  const origin = session.snapshot.board.units.find((unit) => unit.id === actorId)!.cell;
  const livingAllies = session.snapshot.combat.encounter.combatants
    .filter((combatant) => combatant.side === 'ally' && combatant.status === 'alive')
    .map((combatant) => session.snapshot.board.units.find((unit) => unit.id === combatant.id)!.cell);
  const pathDistance = pathDistances(session.snapshot.board, actorId, livingAllies);
  const movement = session.snapshot.movement!;
  const destinations: Cell[] = [origin];
  if (movement.remaining > 0) {
    for (const move of reachableMoves({ board: session.snapshot.board, unitId: actorId, remaining: movement.remaining })) {
      destinations.push(move.cell);
    }
  }
  const profileRules = session.snapshot.content.actors.find((entry) => entry.id === actor.value.actorId)?.ai ?? [];
  const rules = profileRules.filter((rule) => {
    const condition = rule.condition;
    if (condition.type === 'hp' && (actor.value.hp / actor.value.maxHp < condition.min || actor.value.hp / actor.value.maxHp > condition.max)) return false;
    if (condition.type === 'state' && !session.snapshot.combat.conditions.some((entry) => entry.actorId === actorId && entry.type === condition.state)) return false;
    const ledger = session.snapshot.uses.find((entry) => entry.actorId === actorId && entry.abilityId === rule.abilityId);
    const ability = session.snapshot.content.abilities.find((entry) => entry.id === rule.abilityId);
    return !!ledger && ledger.remaining !== 0 && !!ability?.tactical && ability.effects.length === 1;
  });
  const factions = Object.fromEntries(session.snapshot.combat.encounter.combatants.map((combatant) => [combatant.id, combatant.side]));
  const plans: EnemyPlan[] = [];
  let truncated = false;
  const push = (plan: EnemyPlan): void => {
    if (plans.length >= profile.candidateBudget) { truncated = true; return; }
    plans.push(plan);
  };
  for (const destination of destinations) {
    const positioned = withUnitAt(session, actorId, destination);
    for (const rule of rules) {
      const ability = session.snapshot.content.abilities.find((entry) => entry.id === rule.abilityId)!;
      const targeting = createTargeting({ board: positioned.snapshot.board, actorId, rules: ability.tactical!,
        factions, sightBlockers: positioned.snapshot.sightBlockers });
      if (!targeting.ok) continue;
      for (const aim of targetableCells(targeting.value)) {
        const preview = previewTarget(targeting.value, aim);
        if (!preview.ok || !preview.value.targetIds.length) continue;
        const living = preview.value.targetIds.filter((id) => session.snapshot.combat.encounter.combatants
          .find((combatant) => combatant.id === id)?.status === 'alive');
        if (!living.length || living.includes(actorId)) continue;
        push(actionPlan(session, actorId, origin, destination, { id: ability.id, rating: rule.rating }, aim, living, profile.weights));
      }
    }
    if (destination !== origin) {
      const approach = approachPlan(session, origin, destination, profile.weights, pathDistance);
      if (approach) push(approach);
    }
  }
  return { ok: true, value: Object.freeze({ plans: Object.freeze(plans), truncated }) };
}

export interface EnemyPlanChoice {
  readonly plan: EnemyPlan;
  readonly random: RandomState;
}
/** Best plan at slack 0; otherwise a seeded uniform draw among plans within the slack. Never illegal. */
export function chooseEnemyPlan(input: TacticalSession, profile: TacticalAiProfile, random: RandomState): ConditionResult<EnemyPlanChoice> {
  const enumerated = enumerateEnemyPlans(input, profile);
  if (!enumerated.ok) return enumerated;
  if (!enumerated.value.plans.length) return tacticalFailure('plan', 'No legal enemy plan is available', 'no-plan');
  const best = Math.max(...enumerated.value.plans.map((plan) => plan.score));
  const eligible = enumerated.value.plans.filter((plan) => plan.score >= best - profile.slack);
  if (eligible.length === 1) return { ok: true, value: { plan: eligible[0]!, random } };
  const drawn = drawTicket(eligible.length, random);
  if (!drawn.ok) return drawn;
  return { ok: true, value: { plan: eligible[drawn.value.index]!, random: drawn.value.random } };
}

export interface EnemyPlanExecution {
  readonly state: TacticalSession;
  readonly plan: EnemyPlan;
  readonly executions: readonly ContentAbilityExecution[];
}
/** Commit the selection draw, then move, act through the existing executors and finish the turn. */
export function executeEnemyPlan(input: TacticalSession, plan: EnemyPlan, random: RandomState): ConditionResult<EnemyPlanExecution> {
  let session = { ...input, snapshot: { ...input.snapshot,
    combat: { ...input.snapshot.combat, random } } };
  if (plan.moveTo) {
    const moved = moveTacticalUnit(session, plan.moveTo);
    if (!moved.ok) return moved;
    session = moved.value;
  }
  const executions: ContentAbilityExecution[] = [];
  if (plan.abilityId && plan.aim) {
    const acted = confirmTacticalAbility(session, plan.abilityId, plan.aim);
    if (!acted.ok) return acted;
    session = acted.value.state;
    executions.push(...acted.value.executions);
  }
  if (session.snapshot.combat.turn) {
    const ended = endTacticalTurn(session);
    if (!ended.ok) return ended;
    session = ended.value;
  }
  return { ok: true, value: Object.freeze({ state: session, plan, executions: Object.freeze(executions) }) };
}

/** One enemy turn: plan with seeded choice, execute it, leave the next turn unstarted. */
export function takeEnemyTurn(input: TacticalSession, profile: TacticalAiProfile, random: RandomState): ConditionResult<EnemyPlanExecution> {
  const chosen = chooseEnemyPlan(input, profile, random);
  if (!chosen.ok) return chosen;
  return executeEnemyPlan(input, chosen.value.plan, chosen.value.random);
}
