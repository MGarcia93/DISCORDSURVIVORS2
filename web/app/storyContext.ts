import type { CampaignView } from '../../src/campaign/campaignState.js';
import type { ActorBinding, RunResources } from '../../src/integration/campaignBattle.js';
import type { ReserveResources } from '../../src/persistence/campaignSnapshot.js';
import type { StoryActor, StoryContext, StoryMember } from '../../src/story/storyTypes.js';

/**
 * Builds the narrative agent context from the live run. Party, reserves, HP, deaths and
 * consumption are saved state; flags and resolutions come from the campaign owner.
 */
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
    members,
    actors,
    results,
    consumed: input.consumed,
  };
}
