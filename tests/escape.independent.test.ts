import { expect, test } from 'vitest';
import prototype from '../data/prototype/content.json' with { type: 'json' };
import { loadContent } from '../src/content/loadContent.js';
import { createTacticalSession } from '../src/combat/tacticalSession.js';
import { beginTacticalTurn, endTacticalTurn } from '../src/combat/tacticalTurn.js';
import { tacticalOutcome } from '../src/combat/deadline.js';
import { prepareTacticalCampaignBattle, tacticalCampaignResult } from '../src/integration/tacticalCampaignBattle.js';
import { createCampaign } from '../src/campaign/campaignState.js';
import type { CampaignDefinition, CampaignReferences } from '../src/campaign/campaignDefinition.js';
import type { ActorBinding, RunResources } from '../src/integration/campaignBattle.js';
import { sessionWithEscape, value } from './helpers/tacticalSessionFixture.js';

const v2 = (escape: unknown) => ({ ...prototype, schemaVersion: 2,
  abilities: (prototype.abilities as readonly any[]).map((a) => ({ ...a, tactical: { range: 4, maxElevationDelta: 1, area: [{ x: 0, y: 0 }], targetFactions: ['enemy'] } })),
  encounters: (prototype.encounters as readonly any[]).map((e) => ({ ...e, escape,
    combatants: e.combatants.map((u: any) => ({ ...u, cell: { x: u.position, y: u.side === 'ally' ? 0 : 2 }, elevation: 0 })) })) });

test.each([
  [{ combatantId: 'nobody', afterTurns: 3 }, 'escape.combatantId'],
  [{ combatantId: 'ally-1', afterTurns: 3 }, 'escape.combatantId'],
  [{ combatantId: 'enemy-1', afterTurns: 0 }, 'escape.afterTurns'],
  [{ combatantId: 'enemy-1', afterTurns: 1000 }, 'escape.afterTurns'],
  [{ combatantId: 'enemy-1', afterTurns: 1.5 }, 'escape.afterTurns'],
])('S3 loader rejects %j', (rule, path) => {
  const result = loadContent(JSON.stringify(v2(rule)));
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.error.path).toContain(path);
});

test('S3 loader rejects escape on v1 and accepts it on v2', () => {
  const v1 = { ...prototype, encounters: (prototype.encounters as readonly any[]).map((e) => ({ ...e, escape: { combatantId: 'enemy-1', afterTurns: 3 } })) };
  expect(loadContent(JSON.stringify(v1))).toMatchObject({ ok: false, error: { path: 'encounters[0].escape' } });
  expect(loadContent(JSON.stringify(v2({ combatantId: 'enemy-1', afterTurns: 3 })))).toMatchObject({ ok: true });
});

const exported = sessionWithEscape({ afterTurns: 2 });
const escapeEffect = { kind: 'escape' as const, combatantId: 'enemy-1' };
test.each([
  [{ afterTurns: 2, turnsElapsed: 0, blocked: false, fired: false, effect: { kind: 'escape', combatantId: 'nobody' } }, 'deadline.effect.combatantId'],
  [{ afterTurns: 0, turnsElapsed: 0, blocked: false, fired: false, effect: escapeEffect }, 'deadline.afterTurns'],
  [{ afterTurns: 2, turnsElapsed: 3, blocked: false, fired: false, effect: escapeEffect }, 'deadline.turnsElapsed'],
  [{ afterTurns: 2, turnsElapsed: 2, blocked: true, fired: true, effect: escapeEffect }, 'deadline.fired'],
  [{ afterTurns: 2, turnsElapsed: 1, blocked: false, fired: true, effect: escapeEffect }, 'deadline.fired'],
  [{ afterTurns: 2, turnsElapsed: 2, blocked: false, fired: false, effect: escapeEffect }, 'deadline.fired'],
  [{ afterTurns: 2, turnsElapsed: 0, blocked: false, fired: false, effect: { kind: 'unknown' } }, 'deadline.effect.kind'],
])('S3 session codec rejects malformed clock %j', (clock, path) => {
  const result = createTacticalSession({ ...exported, deadline: clock as never });
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.error.path).toContain(path);
});

test('S3 counts completed turns, fires unblocked, and leaves the escapee alive', () => {
  const started = value(beginTacticalTurn(sessionWithEscape({ afterTurns: 2 })));
  expect(started.deadline).toMatchObject({ turnsElapsed: 0, fired: false });
  const first = value(endTacticalTurn(started));
  expect(first.deadline).toMatchObject({ turnsElapsed: 1, fired: false });
  const done = value(endTacticalTurn(value(beginTacticalTurn(first))));
  expect(done.deadline).toMatchObject({ turnsElapsed: 2, fired: true });
  expect(tacticalOutcome(done.deadline, done.snapshot.combat.encounter)).toMatchObject({ value: 'escaped' });
  expect(done.snapshot.combat.encounter.combatants.find((a) => a.id === 'enemy-1')?.status).toBe('alive');
  expect(beginTacticalTurn(done)).toMatchObject({ ok: false, error: { path: 'combat' } });
});

test('S3 a blocked clock caps at the limit and stays ongoing', () => {
  let session = value(beginTacticalTurn(sessionWithEscape({ afterTurns: 1, blocked: true })));
  session = value(endTacticalTurn(session));
  session = value(endTacticalTurn(value(beginTacticalTurn(session))));
  expect(session.deadline).toMatchObject({ turnsElapsed: 1, blocked: true, fired: false });
  expect(tacticalOutcome(session.deadline, session.snapshot.combat.encounter)).toMatchObject({ value: 'ongoing' });
});

test('S5 downed allies die at escape closure while the escapee stays alive', () => {
  const base = sessionWithEscape({ afterTurns: 1 });
  const downed = value(createTacticalSession({ ...base, snapshot: { ...base.snapshot, combat: { ...base.snapshot.combat,
    timeline: { ...base.snapshot.combat.timeline, actors: base.snapshot.combat.timeline.actors.filter((a) => a.id !== 'ally-2') },
    encounter: { ...base.snapshot.combat.encounter, combatants: base.snapshot.combat.encounter.combatants
      .map((a) => a.id === 'ally-2' ? { ...a, hp: 0, status: 'downed' as const } : a) } } } }));
  const done = value(endTacticalTurn(value(beginTacticalTurn(downed))));
  expect(done.deadline?.fired).toBe(true);
  expect(done.snapshot.combat.encounter.combatants.find((a) => a.id === 'ally-2')?.status).toBe('dead');
  expect(done.snapshot.combat.encounter.combatants.find((a) => a.id === 'enemy-1')?.status).toBe('alive');
});

const bridge = (escape: unknown) => ({ schemaVersion: 2,
  abilities: [{ id: 'strike', name: 'Strike', target: 'enemy', effects: [{ type: 'damage', amount: 4 }], tactical: { range: 1, maxElevationDelta: 1, area: [{ x: 0, y: 0 }], targetFactions: ['enemy'] } },
    { id: 'claw', name: 'Claw', target: 'enemy', effects: [{ type: 'damage', amount: 3 }], tactical: { range: 1, maxElevationDelta: 1, area: [{ x: 0, y: 0 }], targetFactions: ['enemy'] } }],
  actors: [{ id: 'hero', name: 'Hero', maxHp: 20, speed: 10, attackBonus: 5, defense: 10, abilityIds: ['strike'], movement: { allowance: 4, maxStep: 1 } },
    { id: 'brute', name: 'Brute', maxHp: 6, speed: 6, attackBonus: 3, defense: 8, abilityIds: ['claw'], movement: { allowance: 3, maxStep: 1 }, ai: [{ abilityId: 'claw', rating: 5, condition: { type: 'always' }, target: { type: 'random-opponent' } }] }],
  encounters: [{ id: 'fight', escape, combatants: [
    { id: 'hero', actorId: 'hero', side: 'ally', position: 0, cell: { x: 0, y: 3 }, elevation: 0 },
    { id: 'brute', actorId: 'brute', side: 'enemy', position: 0, cell: { x: 4, y: 0 }, elevation: 0 }] }] });
const terrain = { width: 5, height: 4, tiles: Array.from({ length: 20 }, (_, i) => ({ cell: { x: i % 5, y: Math.floor(i / 5) }, elevation: 0, blocked: false })) };
const bindings: readonly ActorBinding[] = [{ sheetId: 'hero-sheet', memberId: 'm-hero', actorDefinitionId: 'hero', actorInstanceId: 'hero' }];
const resources = (): RunResources => [{ sheetId: 'hero-sheet', memberId: 'm-hero', actorDefinitionId: 'hero', hp: 15, maxHp: 20, status: 'alive', uses: [{ abilityId: 'strike', maxUses: null, remaining: null }] }];

test('S4 deadlineBlocked comes from the battle setup, not campaign flags', () => {
  const content = value(loadContent(JSON.stringify(bridge({ combatantId: 'brute', afterTurns: 1 }))));
  const blocked = value(prepareTacticalCampaignBattle(content, 'fight', 7, bindings, resources(), [], { terrain, deadlineBlocked: true }));
  const active = value(prepareTacticalCampaignBattle(content, 'fight', 7, bindings, resources(), [], { terrain }));
  expect(blocked.session.deadline).toMatchObject({ blocked: true, fired: false });
  expect(active.session.deadline).toMatchObject({ blocked: false, fired: false });
  const done = value(endTacticalTurn(value(beginTacticalTurn(active.session))));
  expect(tacticalCampaignResult(done, bindings, 'fight.encounter')).toMatchObject({ ok: true, value: { method: 'escaped', deaths: [] } });
});

const refs: CampaignReferences = { encounters: new Set(['arena']), events: new Set(['scene']), rests: new Set(), specials: new Set(), scenes: new Set() };
const def = (): CampaignDefinition => ({ schemaVersion: 1, id: 'esc', contentRevision: '1', entryStepId: 'esc.entry', chapters: [{
  id: 'esc.chapter', title: 'C', stages: [{ id: 'esc.stage', title: 'S', steps: [
    { id: 'esc.entry', type: 'event', eventId: 'scene', routes: [{ id: 'esc.entry-end', target: { kind: 'step', id: 'esc.left' } }] },
    { id: 'esc.left', type: 'combat', encounterId: 'arena', routes: [
      { id: 'esc.deadlined', when: (context) => context.method === 'escaped', target: { kind: 'step', id: 'esc.after' } },
      { id: 'esc.end', target: { kind: 'end' } }] },
    { id: 'esc.after', type: 'event', eventId: 'scene', routes: [{ id: 'esc.after-end', target: { kind: 'end' } }] }] }] }] });

test('S5 records escaped, routes by method, keeps running and reloads from checkpoint', () => {
  const campaign = value(createCampaign(def(), refs, { instanceId: 'run1' }));
  const apply = (p: any) => { if (!p.ok) throw new Error(JSON.stringify(p)); p.commit(); };
  const view = () => campaign.view();
  apply(campaign.startHandler.prepare({ target: { instanceId: 'run1', expectedRevision: view().revision }, payload: { nodeId: 'esc.entry' } } as any));
  apply(campaign.prepareResult({ instanceId: 'run1', expectedRevision: view().revision, activityInstanceId: view().activeActivity!.id, method: 'completed' } as any));
  apply(campaign.startHandler.prepare({ target: { instanceId: 'run1', expectedRevision: view().revision }, payload: { nodeId: 'esc.left' } } as any));
  const transition = campaign.prepareResult({ instanceId: 'run1', expectedRevision: view().revision, activityInstanceId: view().activeActivity!.id, method: 'escaped' } as any);
  apply(transition);
  expect(view()).toMatchObject({ phase: 'ready', availableStepId: 'esc.after' });
  expect(view().resolutions.at(-1)).toEqual({ stepId: 'esc.left', method: 'escaped' });
  expect(transition.ok && transition.facts.some((f) => f.type === 'campaign.defeated')).toBe(false);
  const restored = createCampaign(def(), refs, { instanceId: 'run1', checkpoint: campaign.checkpoint() });
  expect(restored.ok).toBe(true);
  if (restored.ok) expect(restored.value.view()).toEqual(view());
});
