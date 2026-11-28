import type { BattleDialogueRule } from '../../src/narrative/battleDialogue.js';

/** Noncanonical acceptance lines. No real chapter or character is selected here. */
export const battleDialogueRules: readonly BattleDialogueRule[] = [
  { id: 'ready', trigger: { type: 'turn.started' }, speaker: { memberId: 'member-1', policy: 'combatant' },
    text: 'Ready when you are.', kind: 'comment', maxPerEncounter: 1 },
  { id: 'strike', trigger: { type: 'action.resolved', targetId: 'enemy-1', abilityId: 'test-strike', actionKind: 'attack' },
    speaker: { memberId: 'member-1', policy: 'combatant' }, text: 'Strike committed against enemy one.', kind: 'comment', maxPerEncounter: 1 },
  { id: 'wounded', trigger: { type: 'damage.applied', actorId: 'ally-2', minAmount: 1 },
    speaker: { memberId: 'member-2', policy: 'combatant' }, text: 'I took some damage.', kind: 'warning', maxPerEncounter: 1 },
];
