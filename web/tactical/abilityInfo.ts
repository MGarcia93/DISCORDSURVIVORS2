/**
 * Read-only wording for one authored ability: what it does, how far it reaches and what it costs.
 *
 * Every value comes from the content definition or the live charge ledger; nothing here invents
 * damage, range or lore. The tactical screen shows this next to the focused action row.
 */
import type { AbilityDefinition, ConditionDefinition, Effect, TacticalAbilityDefinition } from '../../src/content/types.js';

export interface AbilityFacts {
  /** Optional authored flavour line; null when the content declares none. */
  readonly description: string | null;
  /** "Damage 6" or "Heal 10", one entry per authored effect. */
  readonly effect: string;
  /** "Range 4". */
  readonly reach: string;
  /** "Elevation ±2" or "Same level only". */
  readonly elevation: string;
  /** "Single cell", "Cross, 5 cells", "3×3, 9 cells" or "<n> cells". */
  readonly area: string;
  /** "Enemies", "Allies", "Self" or "Any target". */
  readonly target: string;
  /** "Unlimited", "2 uses left" or "1 use left". */
  readonly uses: string;
  /** "Poisoned 2 turns (3 damage each)" or null when the ability has no on-hit condition. */
  readonly onHit: string | null;
}

const TARGET_LABELS = { enemy: 'Enemies', ally: 'Allies', self: 'Self', any: 'Any target' } as const;

function effectLabel(effect: Effect): string {
  return effect.type === 'damage' ? `Damage ${effect.amount}` : `Heal ${effect.amount}`;
}

function areaLabel(area: readonly { readonly x: number; readonly y: number }[]): string {
  const offsets = new Set(area.map((cell) => `${cell.x},${cell.y}`));
  if (area.length === 1) return 'Single cell';
  if (area.length === 5 && offsets.has('0,0')
    && ['1,0', '-1,0', '0,1', '0,-1'].every((key) => offsets.has(key))) return 'Cross, 5 cells';
  if (area.length === 9) {
    const full = [];
    for (let y = -1; y <= 1; y += 1) for (let x = -1; x <= 1; x += 1) full.push(`${x},${y}`);
    if (full.every((key) => offsets.has(key))) return '3×3, 9 cells';
  }
  return `${area.length} cells`;
}

function conditionLabel(condition: ConditionDefinition): string {
  const turns = `${condition.turns} ${condition.turns === 1 ? 'turn' : 'turns'}`;
  if (condition.type === 'poisoned') return `Poisoned ${turns} (${condition.damage} damage each)`;
  return `${condition.type === 'stunned' ? 'Stunned' : 'Prone'} ${turns}`;
}

function tacticalOf(ability: AbilityDefinition): TacticalAbilityDefinition | null {
  return ability.tactical ?? null;
}

function usesLabel(remaining: number | null | undefined): string {
  if (remaining === null || remaining === undefined) return 'Unlimited';
  return `${remaining} ${remaining === 1 ? 'use left' : 'uses left'}`;
}

export function describeAbility(ability: AbilityDefinition, remaining: number | null | undefined): AbilityFacts {
  const tactical = tacticalOf(ability);
  return {
    description: ability.description ?? null,
    effect: ability.effects.map(effectLabel).join(' · '),
    reach: tactical ? `Range ${tactical.range}` : 'No tactical range',
    elevation: tactical && tactical.maxElevationDelta > 0
      ? `Elevation ±${tactical.maxElevationDelta}` : 'Same level only',
    area: tactical ? areaLabel(tactical.area) : 'Single cell',
    target: TARGET_LABELS[ability.target ?? 'any'],
    uses: usesLabel(remaining),
    onHit: ability.onHit?.length ? ability.onHit.map(conditionLabel).join(' · ') : null,
  };
}
