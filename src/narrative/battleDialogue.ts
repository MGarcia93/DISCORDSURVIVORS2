import type { BattleFact, ResolvedAction } from '../presentation/battleFacts.js';
import { isolated } from '../presentation/battleFacts.js';

export type BattleDialogueTrigger =
  | { readonly type: 'action.resolved'; readonly actorId?: string; readonly targetId?: string;
    readonly abilityId?: string; readonly actionKind?: ResolvedAction['kind'] }
  | { readonly type: 'damage.applied'; readonly actorId?: string; readonly minAmount?: number }
  | { readonly type: 'actor.defeated'; readonly actorId?: string; readonly status?: 'downed' | 'dead' }
  | { readonly type: 'turn.started' | 'turn.ended'; readonly actorId?: string }
  | { readonly type: 'encounter.completed'; readonly outcome?: 'victory' | 'defeat' | 'escaped' };
export interface BattleDialogueRule {
  readonly id: string;
  readonly trigger: BattleDialogueTrigger;
  readonly speaker: { readonly memberId: string; readonly policy: 'combatant' | 'participant' };
  readonly text: string;
  readonly kind: 'comment' | 'warning';
  readonly maxPerEncounter: number;
}
export interface BattleDialogueSpeaker {
  readonly memberId: string; readonly label: string; readonly present: boolean;
  readonly sheetAlive: boolean; readonly combatActorId: string | null; readonly combatAlive: boolean;
}
export interface BattleDialogueScope {
  readonly encounterId: string; readonly activityInstanceId: string; readonly streamId: string;
}
export interface BattleDialogueEvent extends BattleDialogueScope {
  readonly id: string; readonly sequence: number; readonly fact: BattleFact;
}
export interface BattleDialogueLine {
  readonly ruleId: string; readonly eventId: string; readonly encounterId: string;
  readonly speaker: { readonly memberId: string; readonly label: string };
  readonly text: string; readonly kind: 'comment' | 'warning';
}
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

function validateRule(rule: BattleDialogueRule): boolean {
  if (!rule || !text(rule.id) || !text(rule.text) || !['comment', 'warning'].includes(rule.kind)
    || !Number.isSafeInteger(rule.maxPerEncounter) || rule.maxPerEncounter < 1 || rule.maxPerEncounter > 100
    || !rule.speaker || !text(rule.speaker.memberId) || !['combatant', 'participant'].includes(rule.speaker.policy)
    || !rule.trigger || typeof rule.trigger !== 'object') return false;
  const trigger = rule.trigger;
  const fields = trigger.type === 'action.resolved' ? ['type', 'actorId', 'targetId', 'abilityId', 'actionKind']
    : trigger.type === 'damage.applied' ? ['type', 'actorId', 'minAmount']
    : trigger.type === 'actor.defeated' ? ['type', 'actorId', 'status']
    : trigger.type === 'turn.started' || trigger.type === 'turn.ended' ? ['type', 'actorId']
    : trigger.type === 'encounter.completed' ? ['type', 'outcome'] : [];
  if (!fields.length || Object.keys(trigger).some((key) => !fields.includes(key))) return false;
  for (const key of ['actorId', 'targetId', 'abilityId'] as const) {
    if (key in trigger && !text(trigger[key as keyof typeof trigger])) return false;
  }
  if (trigger.type === 'action.resolved' && trigger.actionKind !== undefined
    && !['attack', 'multi-attack', 'heal', 'rescue', 'pass', 'idle'].includes(trigger.actionKind)) return false;
  if (trigger.type === 'damage.applied' && trigger.minAmount !== undefined
    && (!Number.isFinite(trigger.minAmount) || trigger.minAmount < 0)) return false;
  if (trigger.type === 'encounter.completed' && trigger.outcome !== undefined
    && !['victory', 'defeat', 'escaped'].includes(trigger.outcome)) return false;
  return trigger.type !== 'actor.defeated' || trigger.status === undefined || ['downed', 'dead'].includes(trigger.status);
}

function matches(trigger: BattleDialogueTrigger, fact: BattleFact): boolean {
  if (!fact || trigger.type !== fact.type) return false;
  if ('actorId' in trigger && trigger.actorId !== undefined
    && (!('actorId' in fact) || trigger.actorId !== fact.actorId)) return false;
  if (trigger.type === 'action.resolved' && fact.type === 'action.resolved') {
    const action = fact.action;
    return (trigger.actionKind === undefined || action.kind === trigger.actionKind)
      && (trigger.targetId === undefined || ('targetId' in action && action.targetId === trigger.targetId))
      && (trigger.abilityId === undefined || ('abilityId' in action && action.abilityId === trigger.abilityId));
  }
  if (trigger.type === 'damage.applied' && fact.type === 'damage.applied') return fact.amount >= (trigger.minAmount ?? 0);
  if (trigger.type === 'actor.defeated' && fact.type === 'actor.defeated') return trigger.status === undefined || trigger.status === fact.status;
  if (trigger.type === 'encounter.completed' && fact.type === 'encounter.completed') {
    return trigger.outcome === undefined || trigger.outcome === fact.outcome;
  }
  return true;
}

/** Read-only committed-fact consumer. No commands, timers, persistence or combat authority. */
export function createBattleDialogue(input: readonly BattleDialogueRule[], options: { readonly maxQueued?: number } = {}) {
  const limit = options.maxQueued ?? 4;
  if (!Array.isArray(input) || input.length > 100 || !input.every(validateRule)
    || new Set(input.map((rule) => rule.id)).size !== input.length
    || !Number.isSafeInteger(limit) || limit < 1 || limit > 32) throw new Error('Invalid battle dialogue configuration');
  const rules = isolated(input);
  let scope: BattleDialogueScope | null = null;
  let lastSequence = 0;
  let paused = false;
  let disposed = false;
  const queue: BattleDialogueLine[] = [];
  const counts = new Map<string, number>();
  let latestSpeakers: readonly BattleDialogueSpeaker[] = [];
  function eligible(rule: BattleDialogueRule, speaker: BattleDialogueSpeaker | undefined): boolean {
    return !!speaker?.present && text(speaker.label) && (rule.speaker.policy === 'participant'
      || (speaker.sheetAlive && !!speaker.combatActorId && speaker.combatAlive));
  }
  function canDisplay(line: BattleDialogueLine): boolean {
    const rule = rules.find((entry) => entry.id === line.ruleId);
    return !disposed && line.encounterId === scope?.encounterId && !!rule
      && eligible(rule, latestSpeakers.find((speaker) => speaker.memberId === line.speaker.memberId));
  }
  function end(): void { scope = null; lastSequence = 0; paused = false; queue.length = 0; counts.clear(); latestSpeakers = []; }
  return {
    begin(next: BattleDialogueScope): void {
      if (disposed) return;
      if (!next || !text(next.encounterId) || !text(next.activityInstanceId) || !text(next.streamId)) throw new Error('Invalid battle dialogue scope');
      if (scope?.encounterId === next.encounterId && scope.activityInstanceId === next.activityInstanceId && scope.streamId === next.streamId) return;
      end(); scope = isolated(next);
    },
    accept(event: BattleDialogueEvent, speakers: readonly BattleDialogueSpeaker[]): number {
      if (disposed || !scope || !event || !text(event.id) || event.encounterId !== scope.encounterId
        || event.activityInstanceId !== scope.activityInstanceId || event.streamId !== scope.streamId
        || !Number.isSafeInteger(event.sequence) || event.sequence <= lastSequence) return 0;
      lastSequence = event.sequence;
      latestSpeakers = isolated(speakers);
      let added = 0;
      for (const rule of rules) {
        if (queue.length >= limit) break;
        if ((counts.get(rule.id) ?? 0) >= rule.maxPerEncounter || !matches(rule.trigger, event.fact)) continue;
        const speaker = speakers.find((entry) => entry.memberId === rule.speaker.memberId);
        if (!speaker || !eligible(rule, speaker)) continue;
        queue.push(isolated({ ruleId: rule.id, eventId: event.id, encounterId: event.encounterId,
          speaker: { memberId: speaker.memberId, label: speaker.label }, text: rule.text, kind: rule.kind }));
        counts.set(rule.id, (counts.get(rule.id) ?? 0) + 1);
        added++;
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
