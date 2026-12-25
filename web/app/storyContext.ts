import type { CampaignView } from '../../src/campaign/campaignState.js';
import type { ActorBinding, RunResources } from '../../src/integration/campaignBattle.js';
import type { ReserveResources } from '../../src/persistence/campaignSnapshot.js';
import type { StoryActor, StoryContext, StoryMember } from '../../src/story/storyTypes.js';

/**
 * Builds the narrative agent context from the live run. Party, reserves, HP, deaths and
 * consumption are saved state; flags and resolutions come from the campaign owner.
 */
type StoryInventory = StoryContext['inventory'];
/** Persisted story inventory facts live in campaign flags: `inventory.<owner>.items.<id>` / `.gold`. */
export function storyInventoryFromFlags(flags: StoryContext['flags'], base: StoryInventory = {}): StoryInventory {
  const bags = new Map<string, { gold: number; items: Record<string, number> }>();
  for (const [owner, bag] of Object.entries(base)) {
    if (bag) bags.set(owner, { gold: bag.gold, items: { ...bag.items } as Record<string, number> });
  }
  const bagFor = (owner: string): { gold: number; items: Record<string, number> } => {
    let bag = bags.get(owner);
    if (!bag) { bag = { gold: 0, items: {} }; bags.set(owner, bag); }
    return bag;
  };
  for (const [key, value] of Object.entries(flags)) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) continue;
    const item = /^inventory\.([^.]+)\.items\.([^.]+)$/.exec(key);
    if (item) {
      const bag = bagFor(item[1]!);
      bag.items[item[2]!] = (bag.items[item[2]!] ?? 0) + value;
      continue;
    }
    const gold = /^inventory\.([^.]+)\.gold$/.exec(key);
    if (gold) bagFor(gold[1]!).gold += value;
  }
  return Object.fromEntries([...bags.entries()].map(([owner, bag]) => [owner, { gold: bag.gold, items: bag.items }]));
}

export function buildStoryContext(input: {
  readonly base: StoryContext;
  readonly view: Pick<CampaignView, 'flags' | 'resolutions'>;
  readonly party: readonly ActorBinding[];
  readonly resources: RunResources;
  readonly reserves: ReserveResources;
  readonly consumed: readonly string[];
}): StoryContext {
  const members: Record<string, StoryMember> = {};
  const actors: Record<string, StoryActor> = {};
  // Authored conditions use the Discord name for this member; combat bindings use the data id.
  const aliases: Readonly<Record<string, string>> = { johnny: 'jhony' };
  const addSheet = (actorDefinitionId: string, sheetId: string | undefined,
    status: 'alive' | 'dead', hp: number, maxHp: number, combatActorId?: string) => {
    const member: StoryMember = {
      present: true,
      ...(sheetId === undefined ? {} : { sheetId }),
      sheetAlive: status === 'alive',
      ...(combatActorId === undefined ? {} : { combatActorId }),
    };
    const keys = [actorDefinitionId, ...(aliases[actorDefinitionId] ? [aliases[actorDefinitionId]] : [])];
    for (const key of keys) members[`member.${key}`] = member;
    actors[actorDefinitionId] = { status, hp, maxHp, active: status === 'alive', canSpeak: true };
  };
  for (const binding of input.party) {
    const sheet = input.resources.find((entry) => entry.sheetId === binding.sheetId);
    if (sheet) addSheet(binding.actorDefinitionId, binding.sheetId, sheet.status, sheet.hp, sheet.maxHp,
      binding.actorInstanceId);
  }
  for (const sheet of input.reserves) {
    addSheet(sheet.actorDefinitionId, undefined, sheet.status, sheet.hp, sheet.maxHp);
  }
  const results = Object.fromEntries(input.view.resolutions.map((entry) => [entry.stepId, entry.method]));
  return {
    ...input.base,
    flags: input.view.flags,
    inventory: storyInventoryFromFlags(input.view.flags, input.base.inventory),
    members,
    actors,
    results,
    consumed: input.consumed,
  };
}
