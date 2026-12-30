import { test } from 'vitest';
import { loadContent } from '../src/content/loadContent.js';
import { squadContent } from '../src/content/squadEncounters.js';
import type { TacticalBattleSetup } from '../src/integration/tacticalCampaignBattle.js';
import type { HeroRecord } from '../src/content/combatFiles.js';
import type { Content } from '../src/content/types.js';
import { simulateCampaignBalance } from '../src/balance/campaignSimulation.js';
import { catalogIds } from '../web/audio/catalog.js';
import { audioCatalog } from '../web/audio/catalogData.js';
import { storyBattleContent, storyBattleSetups } from '../web/app/storyBattles.js';
import { DEFAULT_SQUAD, squadBindings } from '../web/app/squad.js';
import { STARTING_INVENTORY } from '../web/app/storyLoot.js';
import heroCatalog from '../data/combat/heroes.json' with { type: 'json' };

const loaded = loadContent(JSON.stringify(storyBattleContent), catalogIds(audioCatalog));
if (!loaded.ok) throw new Error(loaded.error.message);
const baseContent = squadContent(loaded.value, DEFAULT_SQUAD);
const party = squadBindings(DEFAULT_SQUAD);
const setups: Record<string, TacticalBattleSetup> = Object.fromEntries(
  Object.entries(storyBattleSetups).map(([id, entry]) => [id, entry.setup]),
);
const profiles = Object.fromEntries(Object.entries(storyBattleSetups).map(([id, entry]) => [id, entry.profile]));
const heroes = heroCatalog.heroes as unknown as readonly HeroRecord[];

function soften(content: Content, encounters: readonly string[], scale: number,
  hpScale = 1): Content {
  const clone = structuredClone(content);
  const selected = new Set(encounters);
  const targetActors = new Set(clone.encounters.filter((entry) => selected.has(entry.id))
    .flatMap((entry) => entry.combatants.filter((unit) => unit.side === 'enemy').map((unit) => unit.actorId)));
  const remapped = new Map<string, string>();
  const added: Content['abilities'][number][] = [];
  for (const original of [...clone.actors]) {
    if (!targetActors.has(original.id)) continue;
    const variant = `soft-${original.id}`;
    remapped.set(original.id, variant);
    const ids = new Map<string, string>();
    const abilityIds = original.abilityIds.map((id) => {
      const ability = clone.abilities.find((entry) => entry.id === id);
      if (!ability || !ability.effects.some((effect) => effect.type === 'damage')) return id;
      const next = `${variant}-${id}`;
      ids.set(id, next);
      added.push({ ...ability, id: next,
        effects: ability.effects.map((effect) => effect.type === 'damage'
          ? { ...effect, amount: Math.max(1, Math.floor(effect.amount * scale)) } : effect),
        ...(ability.onHit ? { onHit: ability.onHit.map((condition) => condition.type === 'poisoned'
          ? { ...condition, damage: Math.max(1, Math.floor(condition.damage * scale)) } : condition) } : {}) });
      return next;
    });
    const variantActor = structuredClone(original);
    variantActor.id = variant;
    variantActor.maxHp = Math.max(1, Math.floor(original.maxHp * hpScale));
    variantActor.abilityIds = abilityIds;
    if (variantActor.ai) variantActor.ai = variantActor.ai.map((rule) => ({
      ...rule, abilityId: ids.get(rule.abilityId) ?? rule.abilityId }));
    clone.actors.push(variantActor);
  }
  clone.abilities.push(...added);
  for (const encounter of clone.encounters) {
    if (!selected.has(encounter.id)) continue;
    for (const unit of encounter.combatants) {
      if (unit.side !== 'enemy') continue;
      unit.actorId = remapped.get(unit.actorId) ?? unit.actorId;
    }
  }
  return clone;
}

function summarize(content: Content, seeds: number[]) {
  return seeds.map((seed) => {
    const report = simulateCampaignBalance({
      content, setups, enemyProfiles: profiles, party, heroes, startingInventory: STARTING_INVENTORY,
      seed, route: 'thundertree',
      storyInventory: { 'c4.s2.step2': [{ potionId: 'vitality-potion', quantity: 1 }] },
    });
    if (process.env.EXPERIMENT_REPORT === '1') {
      console.log('FIGHTS', report.fights.map((fight) =>
        `${fight.stepId} ${fight.outcome} t=${fight.turns} hp=${fight.allyHpStart}->${fight.allyHpEnd}`
        + ` potions=${fight.potionsUsed} dead=${fight.deadAllies.join(',') || '-'}`
        + `${fight.error ? ` err=${fight.error}` : ''}`).join('\n'));
    }
    return { seed, completed: report.completed, victories: report.fights.length, deaths: report.deaths.length,
      stop: report.stopReason };
  });
}

test('experiment', { timeout: 600_000 }, () => {
  const seeds = [Number(process.env.EXPERIMENT_SEED ?? 2)];
  const target = process.env.EXPERIMENT_TARGET ?? 'c2';
  const scale = Number(process.env.EXPERIMENT_SCALE ?? 0.9);
  const hpScale = Number(process.env.EXPERIMENT_HP_SCALE ?? 1);
  const selected = baseContent.encounters
    .filter((entry) => target === 'all' || entry.id.startsWith(`${target}-`))
    .map((entry) => entry.id);
  const scaled = soften(baseContent, selected, scale, hpScale);
  if (process.env.EXPERIMENT_BASELINE !== '0') {
    console.log('BASELINE', JSON.stringify(summarize(baseContent, seeds)));
  }
  console.log(`SOFT-${target}-${scale}-hp${hpScale}`, JSON.stringify(summarize(scaled, seeds)));
});
