import type { Content } from './types.js';

/**
 * Pure squad projection: every encounter keeps its authored cells and enemies, while
 * the ally slots are re-bound to the chosen heroes in the squad's order. The base
 * content is never mutated, so repeated builds stay independent of each run.
 */
export function squadContent(base: Content, heroIds: readonly string[]): Content {
  if (heroIds.length === 0) throw new Error('Squad requires at least one hero');
  if (new Set(heroIds).size !== heroIds.length) throw new Error('Duplicate squad hero');
  const known = new Set(base.actors.map((actor) => actor.id));
  for (const id of heroIds) {
    if (!known.has(id)) throw new Error(`Unknown squad hero: ${id}`);
  }
  return {
    ...base,
    encounters: base.encounters.map((encounter) => {
      const allies = encounter.combatants
        .filter((combatant) => combatant.side === 'ally')
        .sort((a, b) => a.position - b.position);
      if (heroIds.length > allies.length) throw new Error(`Squad exceeds ally slots in ${encounter.id}`);
      const enemies = encounter.combatants.filter((combatant) => combatant.side !== 'ally');
      const chosen = allies.slice(0, heroIds.length).map((ally, index) => ({ ...ally, actorId: heroIds[index]! }));
      return { ...encounter, combatants: [...chosen, ...enemies] };
    }),
  };
}
