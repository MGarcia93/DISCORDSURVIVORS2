import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { storyIndex } from '../src/story/storyIndex.js';
import { levelForXp } from '../src/progression/progression.js';

/**
 * First-pass balance guard, not a claim of final difficulty. It compares authored enemy HP and
 * per-round damage against the default party's fixed HP/healing and authored damage at the level
 * the campaign reaches each node. Final tuning still needs human play feedback (T16).
 */
const read = (path: string) => JSON.parse(readFileSync(join(process.cwd(), path), 'utf8'));
const rewards = read('data/progression/rewards.json');
const heroes = read('data/combat/heroes.json').heroes;
const enemies = read('data/combat/enemies.json').enemies;
const abilities = read('data/combat/abilities.json').abilities;
const encounters: Record<string, any> = {};
for (const file of ['c1-stage1', 'c1-stage2', 'c1-stage3', 'c2-campaign', 'c3-campaign', 'c4-campaign']) {
  for (const encounter of read(`data/encounters/${file}.json`)) encounters[encounter.id] = encounter;
}
const ability = new Map(abilities.map((entry: any) => [entry.id, entry]));
const damageOf = (id: string): number => (ability.get(id) as any)?.effects
  ?.filter((effect: any) => effect.type === 'damage').reduce((sum: number, effect: any) => sum + effect.amount, 0) ?? 0;
const usesOf = (id: string): number | null => (ability.get(id) as any)?.uses ?? null;
const healOf = (id: string): number => (ability.get(id) as any)?.effects
  ?.filter((effect: any) => effect.type === 'heal').reduce((sum: number, effect: any) => sum + effect.amount, 0) ?? 0;
const actor = (id: string): any => [...heroes, ...enemies].find((entry) => entry.id === id);
const abilitiesAt = (hero: any, level: number): string[] => {
  const ids: string[] = [];
  for (let current = 1; current <= level; current += 1) {
    for (const id of hero.abilitiesByLevel?.[String(current)] ?? []) if (!ids.includes(id)) ids.push(id);
  }
  return ids;
};
const party = ['papafrita', 'negro', 'papasito', 'johnny'];

function partyRound(level: number, rounds = 6): { hp: number; heal: number; dpr: number } {
  let hp = 0; let heal = 0; let dpr = 0;
  for (const id of party) {
    const hero = actor(id); hp += hero.maxHp;
    const ids = abilitiesAt(hero, level);
    const damages = ids.map((abilityId) => ({ damage: damageOf(abilityId), uses: usesOf(abilityId) }))
      .filter((entry) => entry.damage > 0).sort((a, b) => b.damage - a.damage);
    const best = damages[0];
    const basic = damages.find((entry) => entry.uses === null);
    if (best) {
      const limited = best.uses ?? rounds;
      dpr += (best.damage * Math.min(limited, rounds)
        + (basic?.damage ?? 0) * Math.max(0, rounds - Math.min(limited, rounds))) / rounds;
    }
    heal += Math.max(0, ...ids.map(healOf));
  }
  return { hp, heal: heal * 2 + 12, dpr };
}

test('every authored fight is within the first-pass survival envelope', () => {
  let xp = 0;
  const fights: { id: string; kill: number; survive: number }[] = [];
  for (const step of storyIndex) {
    if (step.kind !== 'step' || (step.activityType !== 'combat' && step.activityType !== 'boss')) continue;
    const level = levelForXp(xp);
    const encounterId = step.binding?.key;
    expect(encounterId, `${step.id} has no encounter binding`).toBeTruthy();
    if (!encounterId) continue;
    const encounter = encounters[encounterId];
    expect(encounter, `${step.id} has no encounter`).toBeDefined();
    const foes = encounter.combatants.filter((combatant: any) => combatant.side !== 'ally')
      .map((combatant: any) => actor(combatant.actorId));
    const enemyHp = foes.reduce((sum: number, foe: any) => sum + foe.maxHp, 0);
    const enemyDpr = foes.reduce((sum: number, foe: any) => sum + Math.max(0, ...foe.abilityIds.map(damageOf)), 0);
    const round = partyRound(level);
    const kill = enemyHp / Math.max(1, round.dpr);
    const survive = (round.hp + round.heal) / Math.max(1, enemyDpr);
    fights.push({ id: step.id, kill, survive });
    xp += rewards.encounters[encounterId] ?? 0;
  }
  expect(fights).toHaveLength(53);
  for (const fight of fights) {
    // The party must outlast the fight, not merely pass the old 30% slack.
    expect(fight.kill, fight.id).toBeLessThanOrEqual(fight.survive);
  }
  for (const id of ['c3.s3a.step4', 'c3.s3b.step3', 'c4.s2.step4']) {
    const fight = fights.find((entry) => entry.id === id)!;
    expect(fight.survive - fight.kill, id).toBeGreaterThanOrEqual(0.9);
  }
});
