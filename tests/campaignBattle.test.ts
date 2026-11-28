import { expect, it } from 'vitest';
import data from '../data/prototype/console.json' with { type: 'json' };
import { loadContent, inflictCondition } from '../src/index.js';
import type { ConditionResult } from '../src/index.js';
import { createCampaign } from '../src/campaign/campaignState.js';
import { createDispatcher } from '../src/application/events/dispatcher.js';
import type { Command, Fact } from '../src/application/events/dispatcher.js';
import { initializeRunResources, prepareCampaignBattle, closeCampaignBattle, carryBattleResources } from '../src/integration/campaignBattle.js';
import { openBattleWithFacts, performBattleActionWithFacts } from '../src/presentation/battleSession.js';
import type { ActorBinding, RunResources } from '../src/integration/campaignBattle.js';
import { createEncounterController } from '../src/application/encounters/encounterController.js';
import type { EncounterCommands, EncounterEvents } from '../src/application/encounters/encounterController.js';

function value<T>(result: ConditionResult<T>): T { if (!result.ok) throw new Error(result.error.message); return result.value; }
const content = () => value(loadContent(JSON.stringify(data)));
function bindings(prefix = 'ally-'): ActorBinding[] {
  return [1, 2, 3, 4].map((n) => ({ actorInstanceId: `${prefix}${n}`, actorDefinitionId: 'test-ally', sheetId: `sheet-${n}`, memberId: `member-${n}` }));
}
function setup(resources?: RunResources, noAI = false, prefix = 'fixture', openingDefeat = false) {
  const loaded = content();
  const projected = openingDefeat ? value(loadContent(JSON.stringify({ ...data,
    abilities: data.abilities.map((ability, n) => n ? ability : { ...ability, effects: [{ type: 'damage', amount: 999 }] }),
    actors: data.actors.map((actor) => actor.id === 'test-enemy' ? { ...actor, speed: 1000 } : actor) })))
    : noAI ? value(loadContent(JSON.stringify({ ...data, actors: data.actors.map(({ ai: _ai, ...actor }) => actor) }))) : loaded;
  const definition = { schemaVersion: 1, id: prefix, contentRevision: '1', entryStepId: `${prefix}.one`, chapters: [{ id: `${prefix}.chapter`, title: 'Fixture', stages: [{ id: `${prefix}.stage`, title: 'Fixture', steps: [
    { id: `${prefix}.one`, type: 'combat', encounterId: 'test-4v2', routes: [{ id: `${prefix}.next`, target: { kind: 'step', id: `${prefix}.two` } }] },
    { id: `${prefix}.two`, type: 'boss', encounterId: 'test-4v2', routes: [{ id: `${prefix}.end`, target: { kind: 'end' } }] },
  ] }] }] };
  const created = createCampaign(definition, { encounters: new Set(['test-4v2']), events: new Set(), rests: new Set(), specials: new Set(), scenes: new Set() }, { instanceId: 'run' });
  if (!created.ok) throw new Error(created.error.message);
  const campaign = created.value;
  const controller = createEncounterController({ campaign, resources: resources ?? value(initializeRunResources(loaded, 'test-4v2', bindings())),
    roster: (activity) => {
      if (activity.nodeId.endsWith('.one')) return { content: projected, seed: 2, bindings: bindings() };
      const renamed = value(loadContent(JSON.stringify({ ...projected, encounters: projected.encounters.map((encounter) => ({ ...encounter,
        combatants: encounter.combatants.map((actor) => ({ ...actor, id: actor.side === 'ally' ? actor.id.replace('ally-', 'visit-') : actor.id })) })) })));
      return { content: renamed, seed: 2, bindings: bindings('visit-') };
    } });
  const bus = createDispatcher<EncounterCommands, EncounterEvents>({ sessionId: 'session', streamId: 'stream', onSubscriberError: () => {} });
  bus.registerHandler('activity.start', controller.startHandler);
  bus.registerHandler('combat.open', controller.openHandler);
  bus.registerHandler('combat.act', controller.actionHandler);
  let sequence = 0;
  const facts: Fact<EncounterEvents>[] = [];
  for (const name of ['combat.transition', 'activity.completed', 'sheet.died', 'dialogue.requested'] as const) bus.subscribe(name, (fact) => { facts.push(fact); });
  const send = <K extends keyof EncounterCommands>(type: K, payload: EncounterCommands[K], expectedRevision?: number, id?: string) => {
    const encounter = controller.view();
    return bus.dispatch({ schemaVersion: 1, id: id ?? `command-${++sequence}`, type, sessionId: 'session', payload,
      target: type === 'activity.start' ? { owner: 'campaign', instanceId: 'run', expectedRevision: expectedRevision ?? campaign.view().revision }
        : { owner: 'encounter', instanceId: encounter?.instanceId ?? 'missing', expectedRevision: expectedRevision ?? encounter?.revision ?? 0 } } as Command<EncounterCommands>);
  };
  const start = async () => { expect((await send('activity.start', { nodeId: campaign.view().availableStepId! })).ok).toBe(true); expect((await send('combat.open', {})).ok).toBe(true); };
  const win = async () => {
    for (let n = 0; n < 100 && controller.view()!.battle!.phase === 'player'; n++) {
      const targetId = controller.view()!.battle!.snapshot.combat.encounter.combatants.find((actor) => actor.side === 'enemy' && actor.status === 'alive')!.id;
      expect((await send('combat.act', { action: { type: 'ability', abilityId: 'test-strike', targetId } })).ok).toBe(true);
    }
    expect(controller.view()!.battle!.outcome).toBe('victory');
  };
  return { campaign, controller, bus, facts, send, start, win };
}

it('carries exact HP and finite/unlimited uses through two real ordinary combats and never heals on victory', async () => {
  const s = setup(); await s.start();
  await s.send('combat.act', { action: { type: 'ability', abilityId: 'test-heal', targetId: 'ally-1' } });
  await s.win();
  const first = s.controller.resources();
  const closed = s.controller.view()!.battle!;
  for (const sheet of first) expect(sheet.hp).toBe(closed.snapshot.combat.encounter.combatants.find((actor) => actor.id === `ally-${sheet.sheetId.at(-1)}`)!.hp);
  expect(first[0]!.uses.find((use) => use.abilityId === 'test-heal')!.remaining).toBe(2);
  expect(s.campaign.view()).toMatchObject({ phase: 'ready', availableStepId: 'fixture.two' });
  await s.start();
  expect(s.controller.resources()).toEqual(first);
  expect(s.controller.view()!.battle!.snapshot.combat.encounter.combatants[0]!.id).toBe('visit-1');
  for (const actor of s.controller.view()!.battle!.snapshot.combat.encounter.combatants.filter((actor) => actor.side === 'ally')) expect(actor.hp).toBe(first.find((sheet) => sheet.sheetId === `sheet-${actor.id.at(-1)}`)!.hp);
  await s.win(); expect(s.campaign.view().phase).toBe('completed');
});

it('maps carryover by sheet across changed runtime actor instances and preserves gaps after dead exclusion', () => {
  const loaded = content();
  const resources = value(initializeRunResources(loaded, 'test-4v2', bindings()));
  const next = value(loadContent(JSON.stringify({ ...data, encounters: data.encounters.map((encounter) => ({ ...encounter, combatants: encounter.combatants.map((actor) => ({ ...actor, id: actor.side === 'ally' ? actor.id.replace('ally-', 'visit-') : actor.id })) })) })));
  const carried = resources.map((sheet, n) => n === 0 ? { ...sheet, hp: 0, status: 'dead' as const } : { ...sheet, hp: 7, uses: sheet.uses.map((use) => use.maxUses === null ? use : { ...use, remaining: 1 }) });
  const prepared = value(prepareCampaignBattle(next, 'test-4v2', 2, bindings('visit-'), carried, [{ sheetId: 'sheet-1', memberId: 'member-1', encounterId: 'prior' }]));
  expect(prepared.snapshot.combat.encounter.encounterId).toBe('test-4v2');
  expect(prepared.snapshot.combat.encounter.combatants.filter((actor) => actor.side === 'ally').map((actor) => [actor.id, actor.position, actor.hp])).toEqual([['visit-2', 1, 7], ['visit-3', 2, 7], ['visit-4', 3, 7]]);
  expect(prepared.snapshot.uses.find((use) => use.actorId === 'visit-2' && use.abilityId === 'test-heal')!.remaining).toBe(1);
  expect(prepared.snapshot.uses.some((use) => use.actorId === 'visit-1')).toBe(false);
});

it('rejects missing, duplicate, incompatible finite/unlimited and dead ledgers instead of refreshing resources', () => {
  const loaded = content(), resources = value(initializeRunResources(loaded, 'test-4v2', bindings()));
  const cases = [resources.slice(1), resources.map((s, n) => n ? s : { ...s, uses: [] }),
    resources.map((s, n) => n ? s : { ...s, uses: [...s.uses, s.uses[0]!] }),
    resources.map((s, n) => n ? s : { ...s, uses: s.uses.map((use) => ({ ...use, remaining: 999 })) }),
    resources.map((s, n) => n ? s : { ...s, uses: s.uses.map((use) => ({ ...use, maxUses: 99 })) }),
    resources.map((s, n) => n ? s : { ...s, status: 'dead' as const, hp: 0, uses: [] })];
  for (const candidate of cases) {
    const before = JSON.stringify(candidate);
    expect(prepareCampaignBattle(loaded, 'test-4v2', 2, bindings(), candidate, []).ok).toBe(false);
    expect(JSON.stringify(candidate)).toBe(before);
  }
});

it('rejects an empty eligible roster before campaign start with no progress, facts or revival', async () => {
  const resources = value(initializeRunResources(content(), 'test-4v2', bindings())).map((sheet) => ({ ...sheet, hp: 0, status: 'dead' as const }));
  const s = setup(resources); const before = JSON.stringify([s.campaign.view(), s.controller.resources()]);
  expect(await s.send('activity.start', { nodeId: 'fixture.one' })).toMatchObject({ ok: false, code: 'ineligible' });
  expect(JSON.stringify([s.campaign.view(), s.controller.resources()])).toBe(before);
  expect(s.controller.view()).toBeNull(); expect(s.facts).toEqual([]);
});

it('rejects errors, duplicate/stale commands and blocked automatic batches without changing state, RNG, resources or campaign', async () => {
  const s = setup(undefined, true); await s.start();
  const before = JSON.stringify([s.controller.view(), s.controller.resources(), s.campaign.view(), s.facts]);
  expect(await s.send('combat.act', { action: { type: 'ability', abilityId: 'missing', targetId: 'enemy-1' } })).toMatchObject({ ok: false });
  expect(JSON.stringify([s.controller.view(), s.controller.resources(), s.campaign.view(), s.facts])).toBe(before);
  expect((await s.send('combat.act', { action: { type: 'pass' } }, undefined, 'once')).ok).toBe(true);
  const accepted = JSON.stringify([s.controller.view(), s.controller.resources(), s.campaign.view(), s.facts]);
  expect(await s.send('combat.act', { action: { type: 'pass' } }, undefined, 'once')).toMatchObject({ ok: false, code: 'duplicate-command' });
  expect(await s.send('combat.act', { action: { type: 'pass' } }, 0)).toMatchObject({ ok: false, code: 'stale-revision' });
  expect(JSON.stringify([s.controller.view(), s.controller.resources(), s.campaign.view(), s.facts])).toBe(accepted);
  await s.send('combat.act', { action: { type: 'pass' } }); await s.send('combat.act', { action: { type: 'pass' } });
  const preblocked = JSON.stringify([s.controller.view(), s.controller.resources(), s.campaign.view(), s.facts]);
  expect(await s.send('combat.act', { action: { type: 'pass' } })).toMatchObject({ ok: false, code: 'invalid-transition' });
  expect(JSON.stringify([s.controller.view(), s.controller.resources(), s.campaign.view(), s.facts])).toBe(preblocked);
});

it('ends defeat once through T3, records permanent sheets and requests later dialogue without prose', async () => {
  const s = setup(); await s.start();
  for (let n = 0; n < 250 && s.controller.view()!.battle!.phase === 'player'; n++) expect((await s.send('combat.act', { action: { type: 'pass' } })).ok).toBe(true);
  expect(s.campaign.view()).toMatchObject({ phase: 'defeated', availableStepId: null, pendingDialogue: { reason: 'defeat' } });
  expect(s.campaign.view().deaths).toHaveLength(4);
  expect(s.controller.resources().every((sheet) => sheet.status === 'dead' && sheet.hp === 0)).toBe(true);
  expect(s.facts.filter((fact) => fact.type === 'dialogue.requested')).toHaveLength(1);
  const before = JSON.stringify([s.campaign.view(), s.controller.view(), s.facts]);
  expect((await s.send('combat.act', { action: { type: 'pass' } })).ok).toBe(false);
  expect(JSON.stringify([s.campaign.view(), s.controller.view(), s.facts])).toBe(before);
});

it('coordinates real automatic opening defeat atomically without fabricating a player command', async () => {
  const s = setup(undefined, false, 'fixture', true);
  await s.start();
  expect(s.controller.view()!.battle!.outcome).toBe('defeat');
  expect(s.campaign.view().phase).toBe('defeated');
  expect(s.campaign.view().deaths).toHaveLength(4);
  const transitions = s.facts.filter((fact) => fact.type === 'combat.transition');
  expect(transitions.length).toBeGreaterThan(0);
  expect(new Set(transitions.map((fact) => fact.causationId))).toEqual(new Set(['command-2']));
  expect(transitions.filter((fact) => fact.payload.fact.type === 'action.resolved').every((fact) => fact.payload.fact.type === 'action.resolved' && fact.payload.fact.actorId.startsWith('enemy-'))).toBe(true);
});

it('rejects callbacks targeting a prior encounter instance after the next battle has opened', async () => {
  const s = setup(); await s.start(); const previous = s.controller.view()!; await s.win(); await s.start();
  const before = JSON.stringify([s.controller.view(), s.controller.resources(), s.campaign.view(), s.facts]);
  const result = await s.bus.dispatch({ schemaVersion: 1, id: 'late-callback', type: 'combat.act', sessionId: 'session',
    target: { owner: 'encounter', instanceId: previous.instanceId, expectedRevision: previous.revision }, payload: { action: { type: 'pass' } } });
  expect(result).toEqual({ ok: false, commandId: 'late-callback', code: 'stale-target', message: 'Target instance is not active' });
  expect(JSON.stringify([s.controller.view(), s.controller.resources(), s.campaign.view(), s.facts])).toBe(before);
});

it('keeps observer absence/failure irrelevant, facts immutable and disposed controllers inert with replaceable fixture IDs', async () => {
  const plain = setup(undefined, false, 'other'), observed = setup(undefined, false, 'other');
  observed.bus.subscribe('combat.transition', () => { throw new Error('presentation failed'); });
  await plain.start(); await observed.start(); await plain.win(); await observed.win();
  expect(observed.controller.view()).toEqual(plain.controller.view()); expect(observed.campaign.view()).toEqual(plain.campaign.view());
  expect(observed.controller.resources()).toEqual(plain.controller.resources());
  expect(Object.isFrozen(observed.facts[0]!.payload)).toBe(true);
  observed.controller.dispose(); observed.controller.dispose();
  const before = JSON.stringify([observed.campaign.view(), observed.controller.view()]);
  expect(await observed.send('activity.start', { nodeId: 'other.two' })).toMatchObject({ ok: false, code: 'disposed' });
  expect(JSON.stringify([observed.campaign.view(), observed.controller.view()])).toBe(before);
});

it('retains explicit healing and temporary conditions until integrated closure, then clears only encounter conditions', () => {
  const loaded = content(), mapping = bindings();
  const resources = value(initializeRunResources(loaded, 'test-4v2', mapping)).map((sheet) => ({ ...sheet, hp: 9 }));
  const prepared = value(prepareCampaignBattle(loaded, 'test-4v2', 2, mapping, resources, []));
  let view = openBattleWithFacts(prepared.snapshot).view;
  const prone = value(inflictCondition(view.snapshot.combat, 'ally-1', { type: 'prone', turns: 20 }));
  const stunned = value(inflictCondition(prone, 'enemy-1', { type: 'stunned', turns: 20 }));
  const poisoned = value(inflictCondition(stunned, 'enemy-2', { type: 'poisoned', turns: 20, damage: 1 }));
  view = { ...view, snapshot: { ...view.snapshot, combat: poisoned } };
  const healed = value(performBattleActionWithFacts(view, { type: 'ability', abilityId: 'test-heal', targetId: 'ally-1' }));
  expect(healed.view.snapshot.combat.encounter.combatants[0]!.hp).toBe(11);
  expect(closeCampaignBattle(healed)).toBe(healed);
  expect(healed.view.snapshot.combat.conditions).toHaveLength(3);
  // A terminal snapshot is a public adapter boundary, not a new healing/death mechanic.
  const terminal = structuredClone(healed.view.snapshot);
  for (const actor of terminal.combat.encounter.combatants.filter((actor) => actor.side === 'enemy')) Object.assign(actor, { hp: 0, status: 'dead' });
  const standalone = openBattleWithFacts(terminal);
  expect(standalone.view.snapshot.combat.conditions.length).toBeGreaterThan(0);
  const closed = closeCampaignBattle(standalone);
  expect(closed.view.snapshot.combat.conditions).toEqual([]);
  expect(closed.facts.at(-1)).toEqual({ type: 'encounter.completed', outcome: 'victory' });
  expect(closed.facts.filter((fact) => fact.type === 'status.removed' && fact.cause === 'closure')).toHaveLength(3);
  expect(closed.view.snapshot.combat.encounter).toEqual(standalone.view.snapshot.combat.encounter);
  expect(closed.view.snapshot.combat.random).toEqual(standalone.view.snapshot.combat.random);
  expect(closed.view.snapshot.uses).toEqual(standalone.view.snapshot.uses);
  const carried = carryBattleResources(resources, mapping, closed.view);
  const next = value(prepareCampaignBattle(loaded, 'test-4v2', 2, mapping, carried, []));
  expect(next.snapshot.combat.encounter.combatants[0]!.hp).toBe(11);
  expect(next.snapshot.uses.find((use) => use.actorId === 'ally-1' && use.abilityId === 'test-heal')!.remaining).toBe(2);
  expect(next.snapshot.combat.conditions).toEqual([]);
});

it('filters unequipped limits after a permanently dead unique caster is removed without refreshing its stored ledger', () => {
  const raw = { ...data, abilities: [...data.abilities, { id: 'unique-spell', name: 'Fixture spell', uses: 2, effects: [{ type: 'damage', amount: 1 }] }],
    actors: [...data.actors, { ...data.actors[0], id: 'unique-caster', abilityIds: ['unique-spell'] }],
    encounters: data.encounters.map((encounter) => ({ ...encounter, combatants: encounter.combatants.map((actor) => actor.id === 'ally-1' ? { ...actor, actorId: 'unique-caster' } : actor) })) };
  const loaded = value(loadContent(JSON.stringify(raw)));
  const mapping = bindings().map((binding, n) => n ? binding : { ...binding, actorDefinitionId: 'unique-caster' });
  const resources = value(initializeRunResources(loaded, 'test-4v2', mapping)).map((sheet, n) => n ? sheet : { ...sheet, hp: 0, status: 'dead' as const, uses: sheet.uses.map((use) => ({ ...use, remaining: 0 })) });
  const before = JSON.stringify(resources);
  const prepared = value(prepareCampaignBattle(loaded, 'test-4v2', 2, mapping, resources, []));
  expect(prepared.snapshot.uses.some((use) => use.abilityId === 'unique-spell')).toBe(false);
  expect(JSON.stringify(resources)).toBe(before);
  expect(prepared.snapshot.combat.encounter.combatants.some((actor) => actor.id === 'ally-1')).toBe(false);
});
