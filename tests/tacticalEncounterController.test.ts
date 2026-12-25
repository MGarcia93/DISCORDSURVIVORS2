import { expect, it } from 'vitest';
import { loadContent } from '../src/content/loadContent.js';
import type { Content } from '../src/content/types.js';
import type { ConditionResult } from '../src/combat/conditionCombat.js';
import { createCampaign } from '../src/campaign/campaignState.js';
import type { CampaignDefinition, CampaignReferences } from '../src/campaign/campaignDefinition.js';
import { createDispatcher } from '../src/application/events/dispatcher.js';
import type { Command, Fact } from '../src/application/events/dispatcher.js';
import { createEncounterController } from '../src/application/encounters/encounterController.js';
import type { EncounterCommands, EncounterEvents } from '../src/application/encounters/encounterController.js';
import type { ActorBinding, RunResources } from '../src/integration/campaignBattle.js';
import { DEFAULT_TACTICAL_AI_PROFILE } from '../src/combat/planEnemyTurn.js';
import type { TacticalBattleSetup } from '../src/integration/tacticalCampaignBattle.js';

function value<T>(result: ConditionResult<T>): T { if (!result.ok) throw new Error(result.error.message); return result.value; }

const source = {
  schemaVersion: 2,
  abilities: [{ id: 'bolt', name: 'Bolt', target: 'enemy', effects: [{ type: 'damage', amount: 12 }],
    tactical: { range: 4, maxElevationDelta: 2, area: [{ x: 0, y: 0 }], targetFactions: ['enemy'] } },
  { id: 'claw', name: 'Claw', target: 'enemy', effects: [{ type: 'damage', amount: 3 }],
    tactical: { range: 1, maxElevationDelta: 1, area: [{ x: 0, y: 0 }], targetFactions: ['enemy'] } }],
  actors: [
    { id: 'hero', name: 'Hero', maxHp: 20, speed: 10, attackBonus: 5, defense: 10, abilityIds: ['bolt'], movement: { allowance: 4, maxStep: 1 } },
    { id: 'brute', name: 'Brute', maxHp: 6, speed: 6, attackBonus: 3, defense: 8, abilityIds: ['claw'], movement: { allowance: 3, maxStep: 1 },
      ai: [{ abilityId: 'claw', rating: 5, condition: { type: 'always' }, target: { type: 'random-opponent' } }] },
  ],
  encounters: [{ id: 'fight', combatants: [
    { id: 'hero', actorId: 'hero', side: 'ally', position: 0, cell: { x: 0, y: 3 }, elevation: 0 },
    { id: 'brute', actorId: 'brute', side: 'enemy', position: 0, cell: { x: 4, y: 0 }, elevation: 0 },
  ] }],
};
const terrain = { width: 5, height: 4, tiles: Array.from({ length: 20 }, (_, index) => ({
  cell: { x: index % 5, y: Math.floor(index / 5) }, elevation: 0, blocked: false,
})) };
const bindings: readonly ActorBinding[] = [{ actorInstanceId: 'hero', actorDefinitionId: 'hero', sheetId: 'sheet-hero', memberId: 'member-hero' }];
const resources: RunResources = [{ sheetId: 'sheet-hero', memberId: 'member-hero', actorDefinitionId: 'hero', hp: 17, maxHp: 20,
  status: 'alive', uses: [{ abilityId: 'bolt', maxUses: null, remaining: null }] }];

function wire(content: Content, definition: CampaignDefinition, references: CampaignReferences,
  inventory?: TacticalBattleSetup['inventory'], setup: TacticalBattleSetup = { terrain }) {
  type Commands = EncounterCommands & {
    'test.choice': { readonly choiceId: string; readonly optionId: string; readonly flags?: Readonly<Record<string, string | number | boolean | null>> };
    'test.result': { readonly activityInstanceId: string; readonly method: 'completed' | 'victory' | 'defeat' | 'negotiated' | 'escaped' };
  };
  const created = createCampaign(definition, references, { instanceId: 'run' });
  if (!created.ok) throw new Error(created.error.message);
  const campaign = created.value;
  const controller = createEncounterController({
    campaign, resources,
    ...(inventory ? { inventory } : {}),
    roster: () => ({ content, seed: 9, bindings }),
    tactical: () => ({ setup, profile: DEFAULT_TACTICAL_AI_PROFILE }),
  });
  const bus = createDispatcher<Commands, EncounterEvents>({ sessionId: 'session', streamId: 'stream', onSubscriberError: () => {} });
  bus.registerHandler('activity.start', controller.startHandler);
  bus.registerHandler('combat.open', controller.openHandler);
  bus.registerHandler('combat.act', controller.actionHandler);
  bus.registerHandler('test.choice', { owner: 'campaign', currentRevision: campaign.startHandler.currentRevision,
    prepare: (command) => campaign.prepareChoice({ ...command.payload, instanceId: command.target.instanceId,
      expectedRevision: command.target.expectedRevision }) });
  bus.registerHandler('test.result', { owner: 'campaign', currentRevision: campaign.startHandler.currentRevision,
    prepare: (command) => campaign.prepareResult({ ...command.payload, instanceId: command.target.instanceId,
      expectedRevision: command.target.expectedRevision }) });
  let sequence = 0;
  const facts: Fact<EncounterEvents>[] = [];
  for (const name of ['combat.transition', 'activity.completed', 'sheet.died'] as const) bus.subscribe(name, (fact) => { facts.push(fact); });
  const send = <K extends keyof Commands>(type: K, payload: Commands[K]) => {
    const encounter = controller.view();
    return bus.dispatch({ schemaVersion: 1, id: `command-${++sequence}`, type, sessionId: 'session', payload,
      target: type === 'combat.act' || type === 'combat.open'
        ? { owner: 'encounter', instanceId: encounter?.instanceId ?? 'missing', expectedRevision: encounter?.revision ?? 0 }
        : { owner: 'campaign', instanceId: 'run', expectedRevision: campaign.view().revision } } as Command<Commands>);
  };
  return { campaign, controller, facts, send };
}

it('carries campaign stock, consumption and loot across consecutive encounters', async () => {
  const content = value(loadContent(JSON.stringify(source)));
  const definition = { schemaVersion: 1, id: 'tac', contentRevision: '1', entryStepId: 'one',
    chapters: [{ id: 'chapter', title: 'Tactical', stages: [{ id: 'stage', title: 'Tactical', steps: [
      { id: 'one', type: 'combat', encounterId: 'fight', routes: [{ id: 'next', target: { kind: 'step', id: 'two' } }] },
      { id: 'two', type: 'combat', encounterId: 'fight', routes: [{ id: 'end', target: { kind: 'end' } }] },
    ] }] }] } as const satisfies CampaignDefinition;
  const references: CampaignReferences = { encounters: new Set(['fight']), events: new Set(), rests: new Set(), specials: new Set(), scenes: new Set() };
  const { controller, send } = wire(content, definition, references, [{ potionId: 'potion', quantity: 1 }], {
    terrain, potions: [{ id: 'potion', healing: 2, target: 'self', range: 0, maxElevationDelta: 0 }],
    inventory: [{ potionId: 'potion', quantity: 99 }],
    deadline: { afterTurns: 1, onExpire: { escape: 'brute' } },
    searches: [{ id: 'chest', cell: { x: 0, y: 3 }, range: 0, maxElevationDelta: 0,
      statistic: 'search', difficulty: 1, potionId: 'potion', retryOnFailure: false, attempted: false, found: false }],
    checks: [{ unitId: 'hero', statistic: 'search', modifier: 20 }],
  });
  expect((await send('activity.start', { nodeId: 'one' })).ok).toBe(true);
  expect((await send('combat.open', {})).ok).toBe(true);
  const battle = () => controller.view()!.battle!;
  expect(battle().session.inventory).toEqual([{ potionId: 'potion', quantity: 1 }]);
  const before = JSON.stringify(controller.inventory());
  expect((await send('combat.act', { action: { type: 'item', potionId: 'missing', targetId: 'hero' } })).ok).toBe(false);
  expect(JSON.stringify(controller.inventory())).toBe(before);
  expect((await send('combat.act', { action: { type: 'item', potionId: 'potion', targetId: 'hero' } })).ok).toBe(true);
  expect((await send('combat.act', { action: { type: 'wait' } })).ok).toBe(true);
  expect(battle().phase).toBe('finished');
  expect(controller.inventory().find(entry => entry.potionId === 'potion')?.quantity ?? 0).toBe(0);
  expect((await send('activity.start', { nodeId: 'two' })).ok).toBe(true);
  expect((await send('combat.open', {})).ok).toBe(true);
  expect(battle().session.inventory.find(entry => entry.potionId === 'potion')?.quantity ?? 0).toBe(0);
  expect((await send('combat.act', { action: { type: 'inspect', locationId: 'chest' } })).ok).toBe(true);
  expect((await send('combat.act', { action: { type: 'wait' } })).ok).toBe(true);
  expect(battle().phase).toBe('finished');
  expect(controller.inventory().find(entry => entry.potionId === 'potion')?.quantity).toBe(1);
});

it('runs a campaign encounter through the tactical battle and returns the same result contract', async () => {
  const content = value(loadContent(JSON.stringify(source)));
  const definition = { schemaVersion: 1, id: 'tac', contentRevision: '1', entryStepId: 'tac.one',
    chapters: [{ id: 'tac.chapter', title: 'Tactical', stages: [{ id: 'tac.stage', title: 'Tactical', steps: [
      { id: 'tac.one', type: 'combat', encounterId: 'fight', routes: [{ id: 'tac.end', target: { kind: 'end' } }] },
    ] }] }] } as const satisfies CampaignDefinition;
  const references: CampaignReferences = { encounters: new Set(['fight']), events: new Set(), rests: new Set(), specials: new Set(), scenes: new Set() };
  const { controller, facts, send } = wire(content, definition, references);

  expect((await send('activity.start', { nodeId: 'tac.one' })).ok).toBe(true);
  expect((await send('combat.open', {})).ok).toBe(true);
  const opened = controller.view()!.battle!;
  expect('kind' in opened && opened.kind === 'tactical').toBe(true);
  expect(opened.phase).toBe('player');
  expect(controller.view()!.battle!.snapshot.combat.encounter.combatants.find((actor) => actor.id === 'hero')?.hp).toBe(17);

  for (let turn = 0; turn < 12 && controller.view()!.battle!.phase === 'player'; turn++) {
    const battle = controller.view()!.battle!;
    const combat = battle.snapshot.combat;
    const brute = 'kind' in battle && battle.kind === 'tactical'
      ? battle.session.snapshot.board.units.find((unit: { id: string; cell: { x: number; y: number } }) => unit.id === 'brute')!.cell
      : { x: 4, y: 0 };
    const action = combat.turn?.acted
      ? { type: 'wait' as const }
      : { type: 'ability' as const, abilityId: 'bolt', aim: brute };
    const acted = await send('combat.act', { action });
    if (!acted.ok) throw new Error(JSON.stringify(acted));
  }
  expect(controller.view()!.battle!.phase).toBe('finished');
  expect(controller.view()!.battle!.outcome).toBe('victory');
  expect(controller.resources().find((sheet) => sheet.sheetId === 'sheet-hero')).toMatchObject({ hp: 17, status: 'alive' });
  expect(facts.some((fact) => fact.type === 'combat.transition' && fact.payload.fact.type === 'action.resolved')).toBe(true);
  expect(facts.some((fact) => fact.type === 'combat.transition' && fact.payload.fact.type === 'encounter.completed')).toBe(true);
  expect(facts.some((fact) => fact.type === 'activity.completed')).toBe(true);
});

it('ends a campaign combat as escaped through the tactical board and routes on the method', async () => {
  const escaped = { ...source, encounters: [{ id: 'fight', escape: { combatantId: 'brute', afterTurns: 1 },
    combatants: source.encounters[0]!.combatants }] };
  const content = value(loadContent(JSON.stringify(escaped)));
  const definition = { schemaVersion: 1, id: 'tac', contentRevision: '1', entryStepId: 'tac.one',
    chapters: [{ id: 'tac.chapter', title: 'Tactical', stages: [{ id: 'tac.stage', title: 'Tactical', steps: [
      { id: 'tac.one', type: 'combat', encounterId: 'fight', routes: [
        { id: 'tac.deadlined', when: (context) => context.method === 'escaped', target: { kind: 'step', id: 'tac.after' } },
        { id: 'tac.end', target: { kind: 'end' } },
      ] },
      { id: 'tac.after', type: 'event', eventId: 'scene', routes: [{ id: 'tac.after-end', target: { kind: 'end' } }] },
    ] }] }] } as const satisfies CampaignDefinition;
  const references: CampaignReferences = { encounters: new Set(['fight']), events: new Set(['scene']), rests: new Set(), specials: new Set(), scenes: new Set() };
  const { campaign, controller, facts, send } = wire(content, definition, references);

  expect((await send('activity.start', { nodeId: 'tac.one' })).ok).toBe(true);
  expect((await send('combat.open', {})).ok).toBe(true);
  expect((await send('combat.act', { action: { type: 'wait' } })).ok).toBe(true);

  const battle = controller.view()!.battle!;
  expect(battle.phase).toBe('finished');
  expect(battle.outcome).toBe('escaped');
  expect(battle.snapshot.combat.encounter.combatants.find((actor) => actor.id === 'brute')?.status).toBe('alive');
  expect(campaign.view()).toMatchObject({ phase: 'ready', availableStepId: 'tac.after' });
  expect(campaign.view().resolutions.at(-1)).toEqual({ stepId: 'tac.one', method: 'escaped' });
  expect(campaign.view().deaths).toEqual([]);
  expect(facts.some((fact) => fact.type === 'sheet.died')).toBe(false);

  const restored = createCampaign(definition, references, { instanceId: 'run', checkpoint: campaign.checkpoint() });
  expect(restored.ok).toBe(true);
  if (!restored.ok) return;
  expect(restored.value.view()).toEqual(campaign.view());
});

it('lets a campaign step rule block the escape declared by the encounter', async () => {
  const escaped = { ...source, encounters: [{ id: 'fight', escape: { combatantId: 'brute', afterTurns: 1 },
    combatants: source.encounters[0]!.combatants }] };
  const content = value(loadContent(JSON.stringify(escaped)));
  const definition = { schemaVersion: 1, id: 'tac', contentRevision: '1', entryStepId: 'tac.brief',
    chapters: [{ id: 'tac.chapter', title: 'Tactical', stages: [{ id: 'tac.stage', title: 'Tactical', steps: [
      { id: 'tac.brief', type: 'event', eventId: 'scene', routes: [{ id: 'tac.to-fight', target: { kind: 'step', id: 'tac.fight' } }] },
      { id: 'tac.fight', type: 'combat', encounterId: 'fight', encounterRules: [
        { id: 'tac.block', when: (context) => context.flags.glasstaff === 'interceptado', setup: { deadlineBlocked: true } },
      ], routes: [{ id: 'tac.end', target: { kind: 'end' } }] },
    ] }] }] } as const satisfies CampaignDefinition;
  const references: CampaignReferences = { encounters: new Set(['fight']), events: new Set(['scene']), rests: new Set(), specials: new Set(), scenes: new Set() };
  const { campaign, controller, send } = wire(content, definition, references);

  expect((await send('activity.start', { nodeId: 'tac.brief' })).ok).toBe(true);
  expect((await send('test.choice', { choiceId: 'route', optionId: 'intercept', flags: { glasstaff: 'interceptado' } })).ok).toBe(true);
  expect((await send('test.result', { activityInstanceId: campaign.view().activeActivity!.id, method: 'completed' })).ok).toBe(true);
  expect((await send('activity.start', { nodeId: 'tac.fight' })).ok).toBe(true);
  expect(campaign.view().activeActivity?.encounterSetup).toEqual({ deadlineBlocked: true });
  expect((await send('combat.open', {})).ok).toBe(true);
  expect((await send('combat.act', { action: { type: 'wait' } })).ok).toBe(true);

  const battle = controller.view()!.battle!;
  expect(battle.phase).toBe('player');
  expect('kind' in battle && battle.kind === 'tactical' ? battle.session.deadline : null)
    .toMatchObject({ blocked: true, fired: false, turnsElapsed: 1 });
  expect(battle.outcome).toBe('ongoing');
  expect(campaign.view()).toMatchObject({ phase: 'active', availableStepId: null });
});

it('lets the story declare the escape parameters on the step', async () => {
  const content = value(loadContent(JSON.stringify(source)));
  const definition = { schemaVersion: 1, id: 'tac', contentRevision: '1', entryStepId: 'tac.fight',
    chapters: [{ id: 'tac.chapter', title: 'Tactical', stages: [{ id: 'tac.stage', title: 'Tactical', steps: [
      { id: 'tac.fight', type: 'combat', encounterId: 'fight',
        encounterRules: [{ id: 'tac.limit', setup: { deadline: { afterTurns: 1, onExpire: { escape: 'brute' } } } }],
        routes: [{ id: 'tac.end', target: { kind: 'end' } }] },
    ] }] }] } as const satisfies CampaignDefinition;
  const references: CampaignReferences = { encounters: new Set(['fight']), events: new Set(), rests: new Set(), specials: new Set(), scenes: new Set() };
  const { campaign, controller, send } = wire(content, definition, references);

  expect((await send('activity.start', { nodeId: 'tac.fight' })).ok).toBe(true);
  expect((await send('combat.open', {})).ok).toBe(true);
  expect((await send('combat.act', { action: { type: 'wait' } })).ok).toBe(true);

  const battle = controller.view()!.battle!;
  expect(battle.phase).toBe('finished');
  expect(battle.outcome).toBe('escaped');
  expect(campaign.view().resolutions.at(-1)).toEqual({ stepId: 'tac.fight', method: 'escaped' });
  expect(campaign.view().phase).toBe('completed');
});

it('lets the story make the turn limit a defeat', async () => {
  const content = value(loadContent(JSON.stringify(source)));
  const definition = { schemaVersion: 1, id: 'tac', contentRevision: '1', entryStepId: 'tac.fight',
    chapters: [{ id: 'tac.chapter', title: 'Tactical', stages: [{ id: 'tac.stage', title: 'Tactical', steps: [
      { id: 'tac.fight', type: 'combat', encounterId: 'fight',
        encounterRules: [{ id: 'tac.limit', setup: { deadline: { afterTurns: 1, onExpire: 'defeat' } } }],
        routes: [{ id: 'tac.end', target: { kind: 'end' } }] },
    ] }] }] } as const satisfies CampaignDefinition;
  const references: CampaignReferences = { encounters: new Set(['fight']), events: new Set(), rests: new Set(), specials: new Set(), scenes: new Set() };
  const { campaign, controller, send } = wire(content, definition, references);

  expect((await send('activity.start', { nodeId: 'tac.fight' })).ok).toBe(true);
  expect((await send('combat.open', {})).ok).toBe(true);
  expect((await send('combat.act', { action: { type: 'wait' } })).ok).toBe(true);

  const battle = controller.view()!.battle!;
  expect(battle.phase).toBe('finished');
  expect(battle.outcome).toBe('defeat');
  expect(campaign.view()).toMatchObject({ phase: 'defeated', pendingDialogue: { reason: 'defeat' } });
  expect(campaign.view().nodes['tac.fight']).toBe('failed');
});

it('adds granted story consumables to the carried inventory without touching local stock', () => {
  const content = value(loadContent(JSON.stringify(source)));
  const definition = { schemaVersion: 1, id: 'grant', contentRevision: '1', entryStepId: 'one',
    chapters: [{ id: 'chapter', title: 'Grant', stages: [{ id: 'stage', title: 'Grant', steps: [
      { id: 'one', type: 'event', eventId: 'one.event', routes: [{ id: 'end', target: { kind: 'end' } }] },
    ] }] }] } as const satisfies CampaignDefinition;
  const references: CampaignReferences = { encounters: new Set(), events: new Set(['one.event']), rests: new Set(), specials: new Set(), scenes: new Set() };
  const carried = wire(content, definition, references, [{ potionId: 'potion', quantity: 1 }]);
  carried.controller.addInventory([{ potionId: 'vitality-potion', quantity: 1 }]);
  carried.controller.addInventory([{ potionId: 'vitality-potion', quantity: 2 }, { potionId: 'potion', quantity: 1 }]);
  expect(carried.controller.inventory()).toEqual([
    { potionId: 'potion', quantity: 2 }, { potionId: 'vitality-potion', quantity: 3 },
  ]);
  const local = wire(content, definition, references);
  local.controller.addInventory([{ potionId: 'vitality-potion', quantity: 1 }]);
  expect(local.controller.inventory()).toEqual([]);
});
