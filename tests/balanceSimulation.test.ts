import { expect, test } from 'vitest';
import { loadContent } from '../src/content/loadContent.js';
import { squadContent } from '../src/content/squadEncounters.js';
import type { TacticalBattleSetup } from '../src/integration/tacticalCampaignBattle.js';
import type { HeroRecord } from '../src/content/combatFiles.js';
import type { TacticalBattleView } from '../src/presentation/tacticalBattleSession.js';
import { simulateCampaignBalance, simulateIsolatedFights } from '../src/balance/campaignSimulation.js';
import type { CampaignBalanceReport, FightBalanceReport, IsolatedBalanceReport } from '../src/balance/campaignSimulation.js';
import { catalogIds } from '../web/audio/catalog.js';
import { audioCatalog } from '../web/audio/catalogData.js';
import { storyBattleContent, storyBattleSetups } from '../web/app/storyBattles.js';
import { DEFAULT_SQUAD, squadBindings } from '../web/app/squad.js';
import { STARTING_INVENTORY } from '../web/app/storyLoot.js';
import heroCatalog from '../data/combat/heroes.json' with { type: 'json' };

const loaded = loadContent(JSON.stringify(storyBattleContent), catalogIds(audioCatalog));
if (!loaded.ok) throw new Error(`Story combat content failed to load: ${loaded.error.path}: ${loaded.error.message}`);
const baseContent = squadContent(loaded.value, DEFAULT_SQUAD);
const party = squadBindings(DEFAULT_SQUAD);
const setups: Record<string, TacticalBattleSetup> = Object.fromEntries(
  Object.entries(storyBattleSetups).map(([id, entry]) => [id, entry.setup]),
);
const profiles = Object.fromEntries(Object.entries(storyBattleSetups).map(([id, entry]) => [id, entry.profile]));
const heroes = heroCatalog.heroes as unknown as readonly HeroRecord[];
const ROUTES = ['thundertree', 'wyvern-tor'] as const;

function traceObserver(encounterId: string | undefined) {
  if (!encounterId) return {};
  return {
    trace: (id: string, command: { readonly type: string }, view: TacticalBattleView) => {
      if (id !== encounterId) return;
      const snapshot = view.session.snapshot;
      const units = snapshot.combat.encounter.combatants
        .map((unit) => `${unit.id}:${unit.hp}/${unit.maxHp}:${unit.status}`).join(' ');
      const conditions = snapshot.combat.conditions
        .map((condition) => `${condition.actorId}:${condition.type}(${condition.turns})`).join(',');
      console.log(`${id} ${JSON.stringify(command)} | ${units} | cond=${conditions}`
        + ` | turn=${snapshot.combat.turn?.actorId ?? '-'} acted=${snapshot.combat.turn?.acted ?? '-'} | phase=${view.phase}`);
    },
  };
}

function fightLine(fight: FightBalanceReport): string {
  return `${fight.stepId} ${fight.encounterId} L${fight.level} ${fight.outcome} turns=${fight.turns} `
    + `hp=${fight.allyHpStart}->${fight.allyHpEnd} potions=${fight.potionsUsed}`
    + ` chests=${fight.chestsFound}/${fight.chestsAttempted}`
    + `${fight.deadAllies.length ? ` dead=${fight.deadAllies.join(',')}` : ''}`
    + `${fight.error ? ` error=${fight.error}` : ''}`;
}

function isolatedSummary(route: string, report: IsolatedBalanceReport): string {
  const victories = report.fights.filter((fight) => fight.outcome === 'victory').length;
  return [`route=${route} seed=${report.seed} fights=${report.fights.length} victories=${victories}`,
    ...report.fights.map(fightLine)].join('\n');
}

function campaignSummary(report: CampaignBalanceReport): string {
  const victories = report.fights.filter((fight) => fight.outcome === 'victory').length;
  return [`seed=${report.seed} completed=${report.completed} fights=${report.fights.length} victories=${victories} `
    + `finalLevel=${report.finalLevel} deaths=${report.deaths.join(',') || 'none'}`
    + `${report.stopReason ? ` stop=${report.stopReason}` : ''}`, ...report.fights.map(fightLine)].join('\n');
}

function runIsolated(seed: number, route: string): IsolatedBalanceReport {
  const only = process.env.BALANCE_ONLY?.split(',').filter(Boolean);
  return simulateIsolatedFights({
    content: baseContent,
    setups,
    enemyProfiles: profiles,
    party,
    heroes,
    startingInventory: STARTING_INVENTORY,
    seed,
    route,
    ...(only ? { onlyStepIds: only } : {}),
    ...traceObserver(process.env.BALANCE_TRACE),
  });
}

test('a tactical ally AI wins at least 90% of isolated fights on both authored routes', { timeout: 300_000 }, () => {
  const seed = Number(process.env.BALANCE_SEED ?? 2);
  for (const route of ROUTES) {
    const report = runIsolated(seed, route);
    if (process.env.BALANCE_REPORT === '1') console.log(isolatedSummary(route, report));
    const expectedFights = route === 'thundertree' ? 50 : 48;
    expect(report.fights.length, route).toBe(expectedFights);
    for (const fight of report.fights) {
      expect(fight.outcome, `${route} ${fight.stepId} ${fight.encounterId}`).not.toBe('blocked');
    }
    for (const stepId of ['c1.s1.step2', 'c1.s1.step3', 'c1.s1.step4']) {
      const fight = report.fights.find((entry) => entry.stepId === stepId);
      expect(fight, `${route} ${stepId}`).toBeDefined();
      expect(fight!.chestsAttempted, `${route} ${stepId} chest attempted`).toBe(1);
    }
    const victories = report.fights.filter((fight) => fight.outcome === 'victory').length;
    expect(victories, `${route} victories:\n${isolatedSummary(route, report)}`)
      .toBeGreaterThanOrEqual(Math.ceil(expectedFights * 0.9));
  }
});

test.skipIf(process.env.BALANCE_CAMPAIGN !== '1')(
  'full campaign balance diagnostic (set BALANCE_CAMPAIGN=1 to run)',
  { timeout: 300_000 },
  () => {
    const seed = Number(process.env.BALANCE_SEED ?? 2);
    const route = process.env.BALANCE_ROUTE ?? 'thundertree';
    const report = simulateCampaignBalance({
      content: baseContent,
      setups,
      enemyProfiles: profiles,
      party,
      heroes,
      startingInventory: STARTING_INVENTORY,
      seed,
      route,
      storyInventory: { 'c4.s2.step2': [{ potionId: 'vitality-potion', quantity: 1 }] },
      ...traceObserver(process.env.BALANCE_TRACE),
    });
    if (process.env.BALANCE_REPORT === '1') console.log(campaignSummary(report));
    expect(report.fights.length).toBeGreaterThan(0);
    for (const fight of report.fights) {
      expect(['victory', 'defeat', 'escaped']).toContain(fight.outcome);
    }
  },
);
