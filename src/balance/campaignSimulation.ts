/**
 * Campaign balance simulation.
 *
 * Walks the authored step order, resolves battles with the real tactical engine and the production
 * enemy planner, and lets the ally AI choose every player command. Persistent HP, charges, rests,
 * carried consumables and chests follow the same rules the campaign controller applies.
 */
import type { Content } from '../content/types.js';
import type { HeroRecord } from '../content/combatFiles.js';
import type { ActorBinding, RunResources, SheetResources } from '../integration/campaignBattle.js';
import { initializeRunResources } from '../integration/campaignBattle.js';
import { prepareTacticalCampaignBattle } from '../integration/tacticalCampaignBattle.js';
import type { TacticalBattleSetup } from '../integration/tacticalCampaignBattle.js';
import { openTacticalBattle, performTacticalCommand } from '../presentation/tacticalBattleSession.js';
import type { TacticalBattleView } from '../presentation/tacticalBattleSession.js';
import type { BattleFact } from '../presentation/battleFacts.js';
import { DEFAULT_TACTICAL_AI_PROFILE } from '../combat/planEnemyTurn.js';
import type { TacticalAiProfile } from '../combat/planEnemyTurn.js';
import type { InventoryEntry } from '../combat/tacticalSession.js';
import type { CampaignDeath } from '../campaign/campaignState.js';
import { awardEncounter, encounterXp, initialProgression, progressionContent } from '../progression/progression.js';
import type { ProgressionState } from '../progression/progression.js';
import { prepareRestRecovery } from '../rest/restRecovery.js';
import { storyIndex } from '../story/storyIndex.js';
import { exclusiveRouteOptions, exclusiveRoutes } from '../story/campaign.js';
import { chooseAllyCommand } from './tacticalAllyAi.js';
import type { AllyAiOptions } from './tacticalAllyAi.js';

export interface StoryInventoryReward {
  readonly potionId: string;
  readonly quantity: number;
}

export interface CampaignBalanceOptions {
  /** Squad-resolved base content (the same roster content the campaign fixture builds). */
  readonly content: Content;
  readonly setups: Readonly<Record<string, TacticalBattleSetup>>;
  readonly party: readonly ActorBinding[];
  readonly heroes: readonly HeroRecord[];
  readonly startingInventory: readonly InventoryEntry[];
  /** Base seed; each fight derives a different deterministic seed from it. */
  readonly seed: number;
  readonly enemyProfile?: TacticalAiProfile;
  /** Per-encounter enemy profiles, mirroring the live fixture configuration. */
  readonly enemyProfiles?: Readonly<Record<string, TacticalAiProfile>>;
  readonly allyAi?: AllyAiOptions;
  /** Story-authored inventory rewards already resolved by the story layer, keyed by step ID. */
  readonly storyInventory?: Readonly<Record<string, readonly StoryInventoryReward[]>>;
  readonly maxCommandsPerFight?: number;
  /** Exclusive branch flag value (`thundertree` or `wyvern-tor`); omit to include every authored step. */
  readonly route?: string;
  /** Wounded allies at or below this HP fraction drink healing potions between fights. */
  readonly betweenFightHealThreshold?: number;
  /** Optional diagnostic observer, called after each committed player command. */
  readonly trace?: (encounterId: string, command: { readonly type: string }, view: TacticalBattleView) => void;
}

export interface FightBalanceReport {
  readonly stepId: string;
  readonly encounterId: string;
  readonly kind: 'combat' | 'boss';
  readonly level: number;
  readonly outcome: 'victory' | 'defeat' | 'escaped' | 'blocked';
  readonly turns: number;
  readonly commands: number;
  readonly potionsUsed: number;
  readonly chestsAttempted: number;
  readonly chestsFound: number;
  readonly allyHpStart: number;
  readonly allyHpEnd: number;
  readonly deadAllies: readonly string[];
  readonly error?: string;
}

export interface CampaignBalanceReport {
  readonly seed: number;
  readonly completed: boolean;
  readonly fights: readonly FightBalanceReport[];
  readonly finalLevel: number;
  /** Permanent deaths recorded during the run, by sheet ID. */
  readonly deaths: readonly string[];
  readonly stopReason?: string;
}

export interface IsolatedBalanceOptions {
  readonly content: Content;
  readonly setups: Readonly<Record<string, TacticalBattleSetup>>;
  readonly party: readonly ActorBinding[];
  readonly heroes: readonly HeroRecord[];
  readonly startingInventory: readonly InventoryEntry[];
  /** Base seed; each fight derives a different deterministic seed from it. */
  readonly seed: number;
  readonly enemyProfile?: TacticalAiProfile;
  readonly enemyProfiles?: Readonly<Record<string, TacticalAiProfile>>;
  readonly allyAi?: AllyAiOptions;
  readonly maxCommandsPerFight?: number;
  /** Exclusive branch flag value (`thundertree` or `wyvern-tor`); omit to include every authored step. */
  readonly route?: string;
  /** Diagnostic subset: play only these step IDs while preserving the full XP/level curve. */
  readonly onlyStepIds?: readonly string[];
  /** Optional diagnostic observer, called after each committed player command. */
  readonly trace?: (encounterId: string, command: { readonly type: string }, view: TacticalBattleView) => void;
}

export interface IsolatedBalanceReport {
  readonly seed: number;
  readonly fights: readonly FightBalanceReport[];
}

function includedInRoute(stageId: string, route: string | undefined): boolean {
  if (route === undefined) return true;
  for (const exclusive of exclusiveRoutes) {
    if (!exclusive.stageIds.includes(stageId)) continue;
    const option = exclusiveRouteOptions.find((entry) => entry.stageId === stageId);
    return option?.value === route;
  }
  return true;
}

interface FightLookahead {
  readonly fightsUntilRest: number;
  readonly isBoss: boolean;
  readonly bossBeforeRest: boolean;
}

/** Stage-level foresight: the balance AI may "cheat" and know what stays before the next rest. */
function fightLookahead(route: string | undefined): ReadonlyMap<string, FightLookahead> {
  const steps = storyIndex.filter((step) => step.kind === 'step' && includedInRoute(step.stageId, route));
  const result = new Map<string, FightLookahead>();
  for (let index = 0; index < steps.length; index += 1) {
    const step = steps[index]!;
    if (step.activityType !== 'combat' && step.activityType !== 'boss') continue;
    let fightsUntilRest = 0;
    let bossBeforeRest = false;
    for (let next = index; next < steps.length; next += 1) {
      const candidate = steps[next]!;
      if (candidate.activityType === 'rest') break;
      if (candidate.activityType !== 'combat' && candidate.activityType !== 'boss') continue;
      fightsUntilRest += 1;
      if (next > index && candidate.activityType === 'boss') bossBeforeRest = true;
    }
    result.set(step.id, { fightsUntilRest, isBoss: step.activityType === 'boss', bossBeforeRest });
  }
  return result;
}

/** Spend freer on bosses and the last fight before rest; conserve when a boss is still ahead. */
function foresightAllyOptions(base: AllyAiOptions | undefined, lookahead: FightLookahead | undefined): AllyAiOptions {
  if (!base && !lookahead) return {};
  let overrides: Partial<AllyAiOptions['weights']> = {};
  if (lookahead) {
    if (lookahead.isBoss || lookahead.fightsUntilRest <= 1) {
      overrides = { useReserve: 0.4, healReserve: 0.2, itemReserve: 0.8 };
    } else if (lookahead.bossBeforeRest) {
      overrides = { useReserve: 5.5, healReserve: 1.6, itemReserve: 2.6 };
    } else if (lookahead.fightsUntilRest >= 3) {
      overrides = { useReserve: 3.8, healReserve: 1.1, itemReserve: 2.0 };
    }
  }
  const weights = { ...overrides, ...(base?.weights ?? {}) };
  return Object.keys(weights).length ? { ...base, weights } : { ...base };
}

function seedForFight(base: number, index: number): number {
  const max = 0xfffffffe;
  return 1 + ((base - 1 + index * 2654435761) % max);
}

function countFacts(facts: readonly BattleFact[], type: BattleFact['type']): number {
  let total = 0;
  for (const fact of facts) if (fact.type === type) total += 1;
  return total;
}

function currentLevel(progression: ProgressionState): number {
  return progression.characters[0]?.level ?? 1;
}

interface MutableInventoryEntry {
  potionId: string;
  quantity: number;
}

function inventoryCopy(entries: readonly InventoryEntry[]): MutableInventoryEntry[] {
  return entries.map((entry) => ({ potionId: entry.potionId, quantity: entry.quantity }));
}

function addInventory(inventory: MutableInventoryEntry[], entries: readonly StoryInventoryReward[]): void {
  for (const entry of entries) {
    if (entry.quantity <= 0) continue;
    const existing = inventory.find((item) => item.potionId === entry.potionId);
    if (existing) existing.quantity += entry.quantity;
    else inventory.push({ potionId: entry.potionId, quantity: entry.quantity });
  }
}

/** Mirror the controller's post-battle sheet carry, tolerating a dead hero's missing slot. */
function carryResources(
  resources: RunResources,
  party: readonly ActorBinding[],
  sessionCombatants: readonly { readonly id: string; readonly hp: number; readonly status: 'alive' | 'downed' | 'dead' }[],
  sessionUses: readonly { readonly actorId: string; readonly abilityId: string; readonly maxUses: number | null; readonly remaining: number | null }[],
): RunResources {
  return resources.map((sheet) => {
    const binding = party.find((candidate) => candidate.sheetId === sheet.sheetId);
    if (!binding) return sheet;
    const actor = sessionCombatants.find((candidate) => candidate.id === binding.actorInstanceId);
    if (!actor) return sheet;
    if (actor.status === 'downed') throw new Error('Cannot carry an unclosed downed sheet');
    const fought = sessionUses.filter((use) => use.actorId === actor.id)
      .map(({ actorId: _id, ...use }) => use);
    const uses = sheet.uses.map((use) => fought.find((entry) => entry.abilityId === use.abilityId) ?? use);
    for (const use of fought) if (!uses.some((entry) => entry.abilityId === use.abilityId)) uses.push(use);
    return { ...sheet, hp: actor.hp, status: actor.status, uses } satisfies SheetResources;
  });
}

/** The party screen lets a player drink healing potions between activities without spending a turn. */
function healBetweenFights(
  resources: RunResources,
  inventory: MutableInventoryEntry[],
  potions: NonNullable<TacticalBattleSetup['potions']>,
  threshold: number,
): RunResources {
  let current = resources;
  for (let guard = 0; guard < 64; guard += 1) {
    const wounded = current
      .filter((sheet) => sheet.status === 'alive' && sheet.hp < sheet.maxHp
        && sheet.hp / Math.max(1, sheet.maxHp) <= threshold)
      .sort((left, right) => left.hp / left.maxHp - right.hp / right.maxHp);
    const target = wounded[0];
    if (!target) break;
    const missing = target.maxHp - target.hp;
    let choice: { readonly id: string; readonly healing: number; readonly quantity: number } | null = null;
    for (const entry of inventory) {
      if (entry.quantity <= 0) continue;
      const potion = potions.find((candidate) => candidate.id === entry.potionId);
      if (!potion || potion.healing <= 0) continue;
      const effective = Math.min(missing, potion.healing);
      if (!choice || effective > Math.min(missing, choice.healing)
        || (effective === Math.min(missing, choice.healing) && potion.healing < choice.healing)) {
        choice = { id: potion.id, healing: potion.healing, quantity: entry.quantity };
      }
    }
    if (!choice) break;
    const entry = inventory.find((candidate) => candidate.potionId === choice.id)!;
    entry.quantity -= 1;
    const healed = Math.min(missing, choice.healing);
    current = current.map((sheet) => sheet.sheetId === target.sheetId ? { ...sheet, hp: sheet.hp + healed } : sheet);
  }
  return current;
}

function noteDeaths(
  sessionCombatants: readonly { readonly id: string; readonly status: string }[],
  party: readonly ActorBinding[],
  encounterId: string,
  deaths: CampaignDeath[],
): void {
  for (const binding of party) {
    const actor = sessionCombatants.find((candidate) => candidate.id === binding.actorInstanceId);
    if (actor?.status !== 'dead') continue;
    if (deaths.some((death) => death.sheetId === binding.sheetId)) continue;
    deaths.push({ memberId: binding.memberId, sheetId: binding.sheetId, encounterId });
  }
}

function playFight(
  view: TacticalBattleView,
  initialFacts: readonly BattleFact[],
  options: CampaignBalanceOptions | IsolatedBalanceOptions,
  enemyProfile: TacticalAiProfile,
  allyAi: AllyAiOptions = options.allyAi ?? {},
): { readonly view: TacticalBattleView; readonly turns: number; readonly commands: number; readonly potionsUsed: number; readonly chestsAttempted: number; readonly chestsFound: number } {
  let current = view;
  let turns = countFacts(initialFacts, 'turn.started');
  let commands = 0;
  let potionsUsed = 0;
  const limit = options.maxCommandsPerFight ?? 4000;
  while (current.phase === 'player') {
    if (commands >= limit) {
      throw new Error(`Tactical AI exceeded ${limit} commands in ${current.session.snapshot.combat.encounter.encounterId}`);
    }
    const command = chooseAllyCommand(current.session, allyAi);
    if (!command) throw new Error('Ally AI found no command for an active player turn');
    if (command.type === 'item') potionsUsed += 1;
    const result = performTacticalCommand(current, command, enemyProfile);
    if (!result.ok) {
      throw new Error(`Ally AI command rejected (${command.type}): ${result.error.code}: ${result.error.message}`);
    }
    current = result.value.view;
    commands += 1;
    turns += countFacts(result.value.facts, 'turn.started');
    options.trace?.(current.session.snapshot.combat.encounter.encounterId, command, current);
  }
  const chestsAttempted = current.session.searches.filter((point) => point.attempted).length;
  const chestsFound = current.session.searches.filter((point) => point.found).length;
  return { view: current, turns, commands, potionsUsed, chestsAttempted, chestsFound };
}

/**
 * Play the authored campaign sequence. Read-only with respect to persisted data; returns a full
 * report instead of mutating any save. Stops at a defeat or a blocked tactical state.
 */
export function simulateCampaignBalance(options: CampaignBalanceOptions): CampaignBalanceReport {
  const enemyProfile = options.enemyProfile ?? DEFAULT_TACTICAL_AI_PROFILE;
  const firstStep = storyIndex.find((entry) => entry.kind === 'step'
    && (entry.activityType === 'combat' || entry.activityType === 'boss') && entry.binding?.key);
  if (!firstStep?.binding?.key) throw new Error('The authored campaign has no combat encounter');
  const firstEncounterId = firstStep.binding.key;

  let progression = initialProgression(options.party, options.heroes);
  const initialResources = initializeRunResources(options.content, firstEncounterId, options.party);
  if (!initialResources.ok) throw new Error(initialResources.error.message);
  let resources: RunResources = initialResources.value;
  let inventory = inventoryCopy(options.startingInventory);
  const deaths: CampaignDeath[] = [];
  const fights: FightBalanceReport[] = [];
  let completed = true;
  let stopReason: string | undefined;
  let fightIndex = 0;
  const lookahead = fightLookahead(options.route);

  for (const step of storyIndex) {
    if (step.kind !== 'step' || !includedInRoute(step.stageId, options.route)) continue;
    if (step.activityType === 'rest') {
      const recovered = prepareRestRecovery(resources, deaths);
      if (!recovered.ok) throw new Error(recovered.error.message);
      resources = recovered.value;
      continue;
    }
    if (step.activityType !== 'combat' && step.activityType !== 'boss') continue;
    const encounterId = step.binding?.key;
    if (!encounterId) throw new Error(`${step.id} has no encounter binding`);
    const setup = options.setups[encounterId];
    if (!setup) throw new Error(`${step.id} has no tactical setup for ${encounterId}`);
    const content = progressionContent(options.content, progression);
    const authored = setup;
    const baseThreshold = options.betweenFightHealThreshold ?? 0.6;
    const meta = lookahead.get(step.id);
    const threshold = meta?.isBoss ? Math.max(baseThreshold, 0.75) : baseThreshold;
    if (threshold > 0) {
      resources = healBetweenFights(resources, inventory, authored.potions ?? [], threshold);
    }
    const battleSetup: TacticalBattleSetup = {
      ...authored,
      inventory: inventory.filter((entry) => authored.potions?.some((potion) => potion.id === entry.potionId)),
    };
    const prepared = prepareTacticalCampaignBattle(
      content, encounterId, seedForFight(options.seed, fightIndex), options.party, resources, deaths, battleSetup,
    );
    if (!prepared.ok) throw new Error(`${step.id}: ${prepared.error.message}`);
    const preparedSession = prepared.value.session;
    const encounterProfile = options.enemyProfiles?.[encounterId] ?? enemyProfile;
    const allyHpStart = preparedSession.snapshot.combat.encounter.combatants
      .filter((actor) => actor.side === 'ally').reduce((sum, actor) => sum + actor.hp, 0);
    const opened = openTacticalBattle(preparedSession, encounterProfile);
    const played = playFight(opened.view, opened.facts, options, encounterProfile,
      foresightAllyOptions(options.allyAi, meta));
    const session = played.view.session;
    const outcome: FightBalanceReport['outcome'] = played.view.phase === 'finished' && played.view.outcome !== 'ongoing'
      ? played.view.outcome : 'blocked';
    const deadAllies = session.snapshot.combat.encounter.combatants
      .filter((actor) => actor.side === 'ally' && actor.status === 'dead')
      .map((actor) => actor.actorId);
    const allyHpEnd = session.snapshot.combat.encounter.combatants
      .filter((actor) => actor.side === 'ally').reduce((sum, actor) => sum + actor.hp, 0);
    const report: FightBalanceReport = {
      stepId: step.id,
      encounterId,
      kind: step.activityType,
      level: currentLevel(progression),
      outcome,
      turns: played.turns,
      commands: played.commands,
      potionsUsed: played.potionsUsed,
      chestsAttempted: played.chestsAttempted,
      chestsFound: played.chestsFound,
      allyHpStart,
      allyHpEnd,
      deadAllies,
      ...(played.view.error === null ? {} : { error: played.view.error }),
    };
    fights.push(report);
    fightIndex += 1;

    if (played.view.phase !== 'finished') {
      completed = false;
      stopReason = `${step.id}: ${played.view.error ?? played.view.phase}`;
      break;
    }

    noteDeaths(session.snapshot.combat.encounter.combatants, options.party, `${step.id}.encounter`, deaths);
    resources = carryResources(resources, options.party, session.snapshot.combat.encounter.combatants, session.snapshot.uses);
    inventory = inventoryCopy(session.inventory);

    if (outcome === 'defeat') {
      completed = false;
      stopReason = `${step.id}: defeat`;
      break;
    }
    const xp = encounterXp(encounterId);
    if (xp > 0) {
      const reward = awardEncounter(progression, { stepId: step.id, party: options.party, xp, heroes: options.heroes });
      progression = reward.state;
    }
    const rewardItems = options.storyInventory?.[step.id];
    if (rewardItems?.length) addInventory(inventory, rewardItems);
  }

  return {
    seed: options.seed,
    completed,
    fights,
    finalLevel: currentLevel(progression),
    deaths: deaths.map((death) => death.sheetId),
    ...(stopReason === undefined ? {} : { stopReason }),
  };
}

/**
 * Evaluate each authored encounter in isolation: full HP, full charges and the encounter's
 * configured starting stock at the level reached by the authored XP curve. This mirrors the
 * original static envelope model but resolves every round on the real tactical board.
 */
export function simulateIsolatedFights(options: IsolatedBalanceOptions): IsolatedBalanceReport {
  const enemyProfile = options.enemyProfile ?? DEFAULT_TACTICAL_AI_PROFILE;
  let progression = initialProgression(options.party, options.heroes);
  const fights: FightBalanceReport[] = [];
  let fightIndex = 0;

  for (const step of storyIndex) {
    if (step.kind !== 'step' || !includedInRoute(step.stageId, options.route)) continue;
    if (step.activityType !== 'combat' && step.activityType !== 'boss') continue;
    const encounterId = step.binding?.key;
    if (!encounterId) throw new Error(`${step.id} has no encounter binding`);
    const setup = options.setups[encounterId];
    if (!setup) throw new Error(`${step.id} has no tactical setup for ${encounterId}`);
    if (options.onlyStepIds && !options.onlyStepIds.includes(step.id)) {
      fightIndex += 1;
      const skippedXp = encounterXp(encounterId);
      if (skippedXp > 0) {
        progression = awardEncounter(progression, { stepId: step.id, party: options.party, xp: skippedXp, heroes: options.heroes }).state;
      }
      continue;
    }
    const content = progressionContent(options.content, progression);
    const fresh = initializeRunResources(options.content, encounterId, options.party);
    if (!fresh.ok) throw new Error(`${step.id}: ${fresh.error.message}`);
    const inventory = inventoryCopy(options.startingInventory);
    const battleSetup: TacticalBattleSetup = {
      ...setup,
      inventory: inventory.filter((entry) => setup.potions?.some((potion) => potion.id === entry.potionId)),
    };
    const encounterProfile = options.enemyProfiles?.[encounterId] ?? enemyProfile;
    const prepared = prepareTacticalCampaignBattle(
      content, encounterId, seedForFight(options.seed, fightIndex), options.party, fresh.value, [], battleSetup,
    );
    if (!prepared.ok) throw new Error(`${step.id}: ${prepared.error.message}`);
    const preparedSession = prepared.value.session;
    const allyHpStart = preparedSession.snapshot.combat.encounter.combatants
      .filter((actor) => actor.side === 'ally').reduce((sum, actor) => sum + actor.hp, 0);
    const opened = openTacticalBattle(preparedSession, encounterProfile);
    const played = playFight(opened.view, opened.facts, options, encounterProfile);
    const session = played.view.session;
    const outcome: FightBalanceReport['outcome'] = played.view.phase === 'finished' && played.view.outcome !== 'ongoing'
      ? played.view.outcome : 'blocked';
    const deadAllies = session.snapshot.combat.encounter.combatants
      .filter((actor) => actor.side === 'ally' && actor.status === 'dead')
      .map((actor) => actor.actorId);
    const allyHpEnd = session.snapshot.combat.encounter.combatants
      .filter((actor) => actor.side === 'ally').reduce((sum, actor) => sum + actor.hp, 0);
    fights.push({
      stepId: step.id,
      encounterId,
      kind: step.activityType,
      level: currentLevel(progression),
      outcome,
      turns: played.turns,
      commands: played.commands,
      potionsUsed: played.potionsUsed,
      chestsAttempted: played.chestsAttempted,
      chestsFound: played.chestsFound,
      allyHpStart,
      allyHpEnd,
      deadAllies,
      ...(played.view.error === null ? {} : { error: played.view.error }),
    });
    fightIndex += 1;
    const xp = encounterXp(encounterId);
    if (xp > 0) {
      progression = awardEncounter(progression, { stepId: step.id, party: options.party, xp, heroes: options.heroes }).state;
    }
  }
  return { seed: options.seed, fights };
}
