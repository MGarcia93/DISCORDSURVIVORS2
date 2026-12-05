import type { BattleDialogueEvent, BattleDialogueLine, BattleDialogueScope,
  BattleDialogueSpeaker, createBattleDialogue } from '../../src/narrative/battleDialogue.js';
import type { BattleFact } from '../../src/presentation/battleFacts.js';
import type { StoryBattleTrigger } from '../../src/integration/storyCampaign.js';
import type { StoryContext, StoryEvent } from '../../src/story/storyTypes.js';

type Consumer = ReturnType<typeof createBattleDialogue>;

function toStoryEvent(fact: BattleFact, encounterId: string, deadlineFired: boolean): StoryEvent | null {
  if (fact.type === 'action.resolved') {
    const action = fact.action;
    if (action.kind === 'attack' || action.kind === 'multi-attack') {
      const attacks = action.attacks;
      return { type: 'action.resolved', encounterId, actorId: fact.actorId, targetIds: [action.targetId],
        action: action.kind, abilityId: action.abilityId, tags: [], hit: attacks.some((hit) => hit.hit),
        critical: attacks.some((hit) => hit.critical), damage: attacks.reduce((sum, hit) => sum + hit.damage, 0) };
    }
    if (action.kind === 'heal') {
      return { type: 'action.resolved', encounterId, actorId: fact.actorId, targetIds: [action.targetId],
        action: 'heal', abilityId: action.abilityId, tags: [], healed: action.healed };
    }
    return { type: 'action.resolved', encounterId, actorId: fact.actorId,
      targetIds: 'targetId' in action ? [action.targetId] : [], action: action.kind, tags: [] };
  }
  if (fact.type === 'damage.applied') {
    return { type: 'damage.applied', encounterId, actorId: fact.sourceActorId ?? fact.actorId,
      targetId: fact.actorId, amount: fact.amount,
      ...(fact.actorDefinitionId === undefined ? {} : { targetDefinitionId: fact.actorDefinitionId }) };
  }
  if (fact.type === 'actor.defeated') return { type: 'actor.defeated', encounterId, actorId: fact.actorId,
    ...(fact.sourceActorId === undefined ? {} : { sourceActorId: fact.sourceActorId }),
    ...(fact.actorDefinitionId === undefined ? {} : { actorDefinitionId: fact.actorDefinitionId }),
    ...(fact.lastEnemy === undefined ? {} : { lastEnemy: fact.lastEnemy }) };
  if (fact.type === 'actor.bloodied') return { type: 'actor.bloodied', encounterId, actorId: fact.actorId,
    ...(fact.sourceActorId === undefined ? {} : { sourceActorId: fact.sourceActorId }) };
  if (fact.type === 'encounter.completed') return { type: 'encounter.completed', encounterId, outcome: fact.outcome, deadlineFired };
  if (fact.type === 'deadline.fired') return { type: 'deadline.fired', encounterId, eventId: fact.eventId };
  if (fact.type === 'turn.started' || fact.type === 'turn.ended') {
    return { type: fact.type, encounterId, actorId: fact.actorId, turn: 0 };
  }
  if (fact.type === 'status.applied' || fact.type === 'status.removed') {
    return { type: fact.type, encounterId, actorId: fact.actorId, status: fact.condition.type,
      ...(fact.sourceActorId === undefined ? {} : { sourceActorId: fact.sourceActorId }) };
  }
  return null;
}

/**
 * Story-owned combat bark listener. The engine facts are the transport; the story decides which
 * authored trigger fires and what it shows. It never mutates combat.
 */
export function createStoryBarks(options: {
  readonly triggers: readonly StoryBattleTrigger[];
  readonly context: () => StoryContext;
  readonly memberFor: (speakerId: string) => string | undefined;
  /** Story-authored effects carried by a matched trigger, applied at the combat result. */
  readonly onTrigger?: (trigger: StoryBattleTrigger) => void;
}): Consumer {
  const limit = 8;
  let scope: BattleDialogueScope | null = null;
  let lastSequence = 0;
  let paused = false;
  let disposed = false;
  let deadlineFired = false;
  const queue: BattleDialogueLine[] = [];
  const counts = new Map<string, number>();
  let latestSpeakers: readonly BattleDialogueSpeaker[] = [];
  function end(): void {
    scope = null; lastSequence = 0; paused = false; queue.length = 0; counts.clear(); latestSpeakers = []; deadlineFired = false;
  }
  function canDisplay(line: BattleDialogueLine): boolean {
    if (disposed || line.encounterId !== scope?.encounterId) return false;
    const speaker = latestSpeakers.find((entry) => entry.memberId === line.speaker.memberId);
    return !!speaker?.present;
  }
  return {
    begin(next: BattleDialogueScope): void {
      if (disposed) return;
      if (scope?.encounterId === next.encounterId && scope.activityInstanceId === next.activityInstanceId
        && scope.streamId === next.streamId) return;
      end();
      scope = next;
    },
    accept(event: BattleDialogueEvent, speakers: readonly BattleDialogueSpeaker[]): number {
      if (disposed || !scope || event.encounterId !== scope.encounterId
        || event.activityInstanceId !== scope.activityInstanceId || event.streamId !== scope.streamId
        || !Number.isSafeInteger(event.sequence) || event.sequence <= lastSequence) return 0;
      lastSequence = event.sequence;
      latestSpeakers = speakers;
      if (event.fact.type === 'deadline.fired') deadlineFired = true;
      const storyEvent = toStoryEvent(event.fact, event.encounterId, deadlineFired);
      if (!storyEvent) return 0;
      const context = options.context();
      let added = 0;
      for (const trigger of options.triggers) {
        if (queue.length >= limit || trigger.event !== storyEvent.type) continue;
        const maximum = trigger.once ? 1 : 6;
        if ((counts.get(trigger.id) ?? 0) >= maximum) continue;
        let matched = false;
        try { matched = trigger.condition(context, storyEvent); } catch { matched = false; }
        if (!matched) continue;
        options.onTrigger?.(trigger);
        for (const line of trigger.lines) {
          if (queue.length >= limit) break;
          const memberId = options.memberFor(line.speakerId);
          const speaker = memberId ? speakers.find((entry) => entry.memberId === memberId) : undefined;
          if (!memberId || !speaker?.present) continue;
          queue.push({ ruleId: trigger.id, eventId: event.id, encounterId: event.encounterId,
            speaker: { memberId, label: line.speakerLabel }, text: line.text, kind: 'comment' });
          added += 1;
        }
        if (added > 0) counts.set(trigger.id, (counts.get(trigger.id) ?? 0) + 1);
      }
      return added;
    },
    next(): BattleDialogueLine | null {
      if (disposed || paused) return null;
      while (queue.length) {
        const line = queue.shift()!;
        if (canDisplay(line)) return line;
      }
      return null;
    },
    canDisplay,
    pendingCount: () => queue.length,
    pause() { if (!disposed) paused = true; },
    resume() { if (!disposed) paused = false; },
    isPaused: () => paused,
    end,
    dispose() { disposed = true; end(); },
  };
}
