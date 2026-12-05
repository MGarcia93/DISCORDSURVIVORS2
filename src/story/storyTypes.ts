/** Read models for trusted authored callbacks; no combat or persistence implementation. */
export type StoryScalar = string | number | boolean | null;
export type StoryOutcome = 'victory' | 'defeat' | 'escaped' | 'captured' | 'released' | 'avoided';

export type StoryEvent =
  | { readonly type: 'story.advanced'; readonly documentId: string; readonly blockId: string }
  | { readonly type: 'stage.entered' | 'stage.completed'; readonly stageId: string }
  | { readonly type: 'choice.resolved'; readonly choiceId: string; readonly optionId: string }
  | { readonly type: 'check.resolved'; readonly checkId: string; readonly outcome: string; readonly total?: number }
  | { readonly type: 'turn.started' | 'turn.ended'; readonly encounterId: string; readonly actorId: string; readonly turn: number }
  | { readonly type: 'action.resolved'; readonly encounterId: string; readonly actorId: string;
      readonly targetIds: readonly string[]; readonly action: string; readonly abilityId?: string;
      readonly tags: readonly string[]; readonly hit?: boolean; readonly critical?: boolean;
      readonly damage?: number; readonly healed?: number }
  | { readonly type: 'damage.applied'; readonly encounterId: string; readonly actorId: string;
      readonly targetId: string; readonly amount: number; readonly damageType?: string; readonly targetDefinitionId?: string }
  | { readonly type: 'status.applied' | 'status.removed'; readonly encounterId: string;
      readonly actorId: string; readonly status: string; readonly sourceActorId?: string }
  | { readonly type: 'actor.defeated'; readonly encounterId: string; readonly actorId: string; readonly sourceActorId?: string;
      readonly actorDefinitionId?: string; readonly lastEnemy?: boolean }
  | { readonly type: 'actor.bloodied'; readonly encounterId: string; readonly actorId: string; readonly sourceActorId?: string }
  | { readonly type: 'sheet.died'; readonly memberId: string; readonly sheetId: string; readonly encounterId?: string }
  | { readonly type: 'encounter.completed'; readonly encounterId: string; readonly outcome: StoryOutcome; readonly deadlineFired?: boolean }
  | { readonly type: 'deadline.fired'; readonly encounterId: string; readonly eventId: string }
  | { readonly type: 'rest.confirmed'; readonly restId: string }
  | { readonly type: 'inventory.changed'; readonly ownerId: string; readonly transactionId: string }
  | { readonly type: 'objective.changed'; readonly encounterId: string; readonly objectiveId: string; readonly value: StoryScalar };

export const STORY_EVENTS: Record<StoryEvent['type'], true> = {
  'story.advanced': true, 'stage.entered': true, 'stage.completed': true,
  'choice.resolved': true, 'check.resolved': true, 'turn.started': true, 'turn.ended': true,
  'action.resolved': true, 'damage.applied': true, 'status.applied': true, 'status.removed': true,
  'actor.defeated': true, 'actor.bloodied': true, 'sheet.died': true, 'encounter.completed': true, 'deadline.fired': true,
  'rest.confirmed': true, 'inventory.changed': true, 'objective.changed': true,
};

export interface StoryActor {
  readonly status: 'alive' | 'unconscious' | 'dead' | 'captured' | 'escaped';
  readonly hp?: number;
  readonly maxHp?: number;
  readonly active?: boolean;
  readonly canSpeak?: boolean;
  readonly conditions?: readonly string[];
}
export interface StoryMember {
  readonly present: boolean;
  readonly sheetId?: string;
  readonly sheetAlive?: boolean;
  readonly combatActorId?: string;
}
export interface StoryHistoryEntry {
  readonly sequence: number;
  readonly stageId?: string;
  readonly visitId?: string;
  readonly event: StoryEvent;
}
export interface StoryContext {
  readonly flags: Readonly<Record<string, StoryScalar | undefined>>;
  readonly actors: Readonly<Record<string, StoryActor | undefined>>;
  readonly members: Readonly<Record<string, StoryMember | undefined>>;
  readonly inventory: Readonly<Record<string, {
    readonly gold: number;
    readonly items: Readonly<Record<string, number | undefined>>;
  } | undefined>>;
  readonly history: readonly StoryHistoryEntry[];
  readonly results: Readonly<Record<string, string | undefined>>;
  readonly consumed: readonly string[];
}

/** Pure, synchronous query; missing facts are unknown, not implicit success. */
export type StoryPredicate = (context: StoryContext, event: StoryEvent) => boolean;
