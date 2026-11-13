import type { CombatSnapshot } from '../combat/combatSnapshot.js';
import type { ConditionResult } from '../combat/conditionCombat.js';
import type { ContentAbilityExecution } from '../combat/useContentAbility.js';
import { beginCombatTurn, endCombatTurn, rescueAlly } from '../combat/conditionCombat.js';
import { combatOutcome, finalizeCombat } from '../combat/outcome.js';
import { previewTurns } from '../combat/timeline.js';
import { executeEnemyAction } from '../combat/executeEnemyAction.js';
import { useContentAbility } from '../combat/useContentAbility.js';

export interface ConsoleIO {
  readLine(): Promise<string | undefined>;
  writeLine(line: string): void;
}
export interface ConsoleResult {
  readonly snapshot: CombatSnapshot;
  readonly outcome: 'paused' | 'victory' | 'defeat' | 'blocked';
}
export const CONSOLE_HELP = 'Commands: use <ability-id> <target-id> | rescue <target-id> | pass | status | preview | help | quit';

class CombatFailure extends Error {}
function value<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new CombatFailure(`${result.error.code} (${result.error.path}): ${result.error.message}`);
  return result.value;
}
function showPreview(snapshot: CombatSnapshot, io: ConsoleIO): void {
  if (snapshot.combat.timeline.actors.length) {
    const turns = value(previewTurns(snapshot.combat.timeline));
    io.writeLine(`Next 10: ${turns.map((turn) => turn.actorId).join(' -> ')} (current speeds; future actions not predicted)`);
  }
}
function showStatus(snapshot: CombatSnapshot, io: ConsoleIO): void {
  for (const actor of snapshot.combat.encounter.combatants) {
    const conditions = snapshot.combat.conditions.filter((entry) => entry.actorId === actor.id)
      .map((entry) => `${entry.type}:${entry.turns}`).join(',');
    io.writeLine(`${actor.id} ${actor.hp}/${actor.maxHp} ${actor.status}${conditions ? ` [${conditions}]` : ''}`);
  }
}
function showAction(actorId: string, action: ContentAbilityExecution, io: ConsoleIO): void {
  const label = `${actorId} uses ${action.abilityId} on ${action.targetId}`;
  if (action.kind === 'heal') io.writeLine(`${label}: heals ${action.healed}`);
  else {
    const attacks = action.kind === 'attack' ? [action.attack] : action.attacks;
    io.writeLine(`${label}: ${attacks.map((hit) => `d20=${hit.naturalRoll} total=${hit.total} ${hit.critical ? 'critical' : hit.hit ? 'hit' : 'miss'} damage=${hit.damage}`).join('; ')}`);
  }
}

/** Orchestrate turns through domain APIs. Input/output are injected; no disk access or combat formulas. */
export async function runCombatConsole(initial: CombatSnapshot, io: ConsoleIO): Promise<ConsoleResult> {
  let current = initial;
  io.writeLine('Discord Survivors 2 — noncanonical console prototype');
  io.writeLine(CONSOLE_HELP);
  try {
    for (;;) {
      const outcome = value(combatOutcome(current.combat.encounter)).outcome;
      if (outcome !== 'ongoing') {
        let combat = current.combat.turn ? value(endCombatTurn(current.combat)) : current.combat;
        const closed = value(finalizeCombat(combat.encounter));
        // endCombatTurn reconciles living eligibility; terminal input with no open turn needs it explicitly.
        combat = { ...combat, encounter: closed.encounter,
          timeline: { ...combat.timeline, actors: combat.timeline.actors.filter((slot) =>
            closed.encounter.combatants.some((actor) => actor.id === slot.id && actor.status === 'alive')) } };
        current = { ...current, combat };
        showStatus(current, io);
        io.writeLine(`Outcome: ${outcome}`);
        return { snapshot: current, outcome };
      }
      if (!current.combat.turn) {
        current = { ...current, combat: value(beginCombatTurn(current.combat)) };
        // Poison may end combat before an action. Never ask or roll for a fallen owner.
        if (value(combatOutcome(current.combat.encounter)).outcome !== 'ongoing') continue;
      }
      const turn = current.combat.turn!;
      const actor = current.combat.encounter.combatants.find((entry) => entry.id === turn.actorId)!;
      if (turn.acted) {
        current = { ...current, combat: value(endCombatTurn(current.combat)) };
        continue;
      }
      if (actor.status !== 'alive' || current.combat.conditions.some((entry) => entry.actorId === actor.id && entry.type === 'stunned')) {
        io.writeLine(`${actor.id} cannot act`);
        current = { ...current, combat: value(endCombatTurn(current.combat)) };
        continue;
      }
      if (actor.side === 'enemy') {
        const action = value(executeEnemyAction(current.content, current.combat, current.uses));
        if (action.kind === 'idle') io.writeLine(`${actor.id} has no available action`);
        else showAction(actor.id, action, io);
        current = { ...current, combat: value(endCombatTurn(action.combat)), uses: action.uses };
        continue;
      }
      showStatus(current, io);
      showPreview(current, io);
      const skills = actor.abilityIds.map((id) => {
        const uses = current.uses.find((entry) => entry.actorId === actor.id && entry.abilityId === id);
        return `${id} (${uses?.remaining === null ? 'unlimited' : uses?.remaining ?? 'unavailable'})`;
      });
      io.writeLine(`Turn: ${actor.id}; abilities: ${skills.join(', ')}`);
      io.writeLine('>');
      const line = await io.readLine();
      if (line === undefined || line.trim() === 'quit') {
        io.writeLine('Paused. No save file written.');
        return { snapshot: current, outcome: 'paused' };
      }
      const parts = line.trim().split(/\s+/);
      try {
        if (parts.length === 1 && ['help', 'status', 'preview'].includes(parts[0]!)) {
          if (parts[0] === 'help') io.writeLine(CONSOLE_HELP);
          else if (parts[0] === 'status') showStatus(current, io);
          else showPreview(current, io);
          continue;
        }
        if (parts[0] === 'pass' && parts.length === 1) io.writeLine(`${actor.id} passes`);
        else if (parts[0] === 'rescue' && parts.length === 2) {
          const combat = value(rescueAlly(current.combat, parts[1]!));
          current = { ...current, combat };
          io.writeLine(`${actor.id} rescues ${parts[1]}`);
        } else if (parts[0] === 'use' && parts.length === 3) {
          const action = value(useContentAbility(current.content, current.combat, current.uses, { abilityId: parts[1]!, targetId: parts[2]! }));
          current = { ...current, combat: action.combat, uses: action.uses };
          showAction(actor.id, action, io);
        } else throw new CombatFailure(`invalid-command: ${CONSOLE_HELP}`);
        current = { ...current, combat: value(endCombatTurn(current.combat)) };
      } catch (error) {
        if (!(error instanceof CombatFailure)) throw error;
        io.writeLine(`Error: ${error.message}`);
      }
    }
  } catch (error) {
    if (!(error instanceof CombatFailure)) throw error;
    io.writeLine(`Blocked: ${error.message}`);
    return { snapshot: current, outcome: 'blocked' };
  }
}
