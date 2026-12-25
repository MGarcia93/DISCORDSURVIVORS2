import { expect, test } from 'vitest';
import data from '../data/prototype/console.json' with { type: 'json' };
import { loadContent } from '../src/index.js';
import { initializeRunResources } from '../src/integration/campaignBattle.js';
import { createCampaign } from '../src/campaign/campaignState.js';
import { decodeCampaignSnapshot, encodeCampaignSnapshot } from '../src/persistence/campaignSnapshot.js';
import { appFixtures } from '../web/app/fixtures.js';
import type { CampaignSaveContext, CampaignSnapshot } from '../src/persistence/campaignSnapshot.js';

const fixture = appFixtures[0]!;
const content = loadContent(JSON.stringify(data));
if (!content.ok) throw new Error(content.error.message);
const party = [1, 2, 3, 4].map((i) => ({
  actorInstanceId: `ally-${i}`, actorDefinitionId: 'test-ally', sheetId: `sheet-${i}`, memberId: `member-${i}`,
}));
const initial = initializeRunResources(content.value, 'test-4v2', party);
if (!initial.ok) throw new Error(initial.error.message);
const initialResources = initial.value;
const context: CampaignSaveContext = { definition: fixture.definition, references: fixture.references,
  initialResources: initial.value, sceneIds: Object.values(fixture.scenes).map((s) => s.id), choices: {} };
const resolve = (id: string) => id === fixture.id ? context : undefined;
test('optional reserves round trip without weakening roster or ability validation', () => {
  const { sheetId: _sheet, memberId: _member, ...template } = initialResources[0]!;
  const reserve = { ...template, actorDefinitionId: 'reserve-hero', hp: 1 };
  const resolveReserves = (id: string) => id === fixture.id
    ? { ...context, initialReserves: [reserve] } : undefined;
  const snapshot = { ...setup().snapshot(), reserves: [reserve] };
  const raw = encodeCampaignSnapshot(snapshot, resolveReserves);
  const restored = decodeCampaignSnapshot(raw, resolveReserves);
  expect(restored.ok && restored.snapshot.reserves).toEqual([reserve]);
  for (const reserves of [null, [reserve, reserve], [{ ...reserve, hp: 0, status: 'dead' }],
    [{ ...reserve, hp: reserve.maxHp + 1 }], [{ ...reserve, actorDefinitionId: 'unknown' }],
    [{ ...reserve, actorDefinitionId: template.actorDefinitionId }], [{ ...reserve, uses: [] }],
    [{ ...reserve, uses: reserve.uses.map(use => ({ ...use, remaining: -1 })) }]]) {
    expect(decodeCampaignSnapshot(JSON.stringify({ ...snapshot, reserves }), resolveReserves).ok).toBe(false);
    expect(JSON.stringify(snapshot)).toBe(raw);
  }
});
test('optional inventory preserves legacy bytes and rejects malformed stock', () => {
  const snapshot = setup().snapshot();
  const legacy = JSON.stringify(snapshot);
  const decoded = decodeCampaignSnapshot(legacy, resolve);
  expect(decoded.ok).toBe(true);
  if (!decoded.ok) return;
  expect(Object.hasOwn(decoded.snapshot, 'inventory')).toBe(false);
  expect(encodeCampaignSnapshot(decoded.snapshot, resolve)).toBe(legacy);

  for (const inventory of [[], [{ potionId: 'potion', quantity: 0 }], [{ potionId: 'potion', quantity: 2 }]]) {
    const result = decodeCampaignSnapshot(JSON.stringify({ ...snapshot, inventory }), resolve);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.snapshot.inventory).toEqual(inventory);
  }
  for (const inventory of [
    null, {}, '', [null],
    [{ potionId: 'potion', quantity: -1 }],
    [{ potionId: 'potion', quantity: 1.5 }],
    [{ potionId: 'potion', quantity: '2' }],
    [{ potionId: '', quantity: 1 }],
    [{ potionId: ' ', quantity: 1 }],
    [{ potionId: 'potion' }],
    [{ potionId: 'potion', quantity: 1, extra: true }],
    [{ potionId: 'potion', quantity: 1 }, { potionId: 'potion', quantity: 2 }],
  ]) {
    const raw = JSON.stringify({ ...snapshot, inventory });
    expect(decodeCampaignSnapshot(raw, resolve)).toEqual({
      ok: false, code: 'invalid', message: 'Invalid inventory',
    });
    expect(() => encodeCampaignSnapshot(JSON.parse(raw), resolve)).toThrow('Invalid inventory');
    expect(JSON.stringify(snapshot)).toBe(legacy);
  }
});
test('optional gold round trips and rejects malformed values', () => {
  const snapshot = setup().snapshot();
  const legacy = JSON.stringify(snapshot);
  const decoded = decodeCampaignSnapshot(legacy, resolve);
  expect(decoded.ok && Object.hasOwn(decoded.snapshot, 'gold')).toBe(false);
  for (const gold of [0, 12.5, 129]) {
    const raw = encodeCampaignSnapshot({ ...snapshot, gold }, resolve);
    const restored = decodeCampaignSnapshot(raw, resolve);
    expect(restored.ok && restored.snapshot.gold).toBe(gold);
  }
  for (const gold of [null, '5', -1, true, {}, []]) {
    const raw = JSON.stringify({ ...snapshot, gold });
    expect(decodeCampaignSnapshot(raw, resolve)).toEqual({ ok: false, code: 'invalid', message: 'Invalid gold' });
    expect(() => encodeCampaignSnapshot(JSON.parse(raw), resolve)).toThrow('Invalid gold');
  }
});

function setup() {
  const created = createCampaign(fixture.definition, fixture.references, { instanceId: 'run' });
  if (!created.ok) throw new Error(created.error.message);
  const owner = created.value;
  const start = () => {
    const v = owner.view();
    const transition = owner.startHandler.prepare({ schemaVersion: 1, id: `s-${v.revision}`, sessionId: 'test', type: 'activity.start',
      target: { owner: 'campaign', instanceId: 'run', expectedRevision: v.revision }, payload: { nodeId: v.availableStepId! } });
    if (!transition.ok) throw new Error(transition.message);
    transition.commit();
  };
  const finish = (method: 'completed' | 'defeat' | 'victory') => {
    const v = owner.view();
    const transition = owner.prepareResult({ instanceId: 'run', expectedRevision: v.revision,
      activityInstanceId: v.activeActivity!.id, method,
      ...(method === 'defeat' ? { deaths: initialResources.map((s) => ({ sheetId: s.sheetId, memberId: s.memberId })) } : {}) });
    if (!transition.ok) throw new Error(transition.message);
    transition.commit();
  };
  const snapshot = (): CampaignSnapshot => ({ saveVersion: 2, fixtureId: fixture.id,
    campaign: owner.checkpoint()!, party, resources: initialResources, consumedScenes: [] });
  return { owner, start, finish, snapshot };
}
test('round trip preserves remaining HP/uses and restores without executing routes', () => {
  const s = setup(); s.start(); s.finish('completed');
  const snapshot = s.snapshot();
  const resources = snapshot.resources.map((sheet) => ({ ...sheet, hp: 2,
    uses: sheet.uses.map((use) => ({ ...use, remaining: use.maxUses === null ? null : 0 })) }));
  const raw = encodeCampaignSnapshot({ ...snapshot, resources }, resolve);
  const decoded = decodeCampaignSnapshot(raw, resolve);
  expect(decoded.ok).toBe(true);
  if (!decoded.ok) return;
  expect(decoded.snapshot.resources).toEqual(resources);
  expect(decoded.owner.view()).toEqual(s.owner.view());
  expect(decoded.owner.checkpoint()).toEqual(snapshot.campaign);
});
test('terminal defeat with no living sheets and completion both restore', () => {
  for (const outcome of ['defeat', 'victory'] as const) {
    const s = setup(); s.start(); s.finish('completed'); s.start(); s.finish(outcome);
    if (outcome === 'victory') { s.start(); s.finish('completed'); }
    const snapshot = s.snapshot();
    const resources = outcome === 'defeat' ? initial.value.map((sheet) => ({ ...sheet, hp: 0, status: 'dead' as const })) : initial.value;
    const decoded = decodeCampaignSnapshot(encodeCampaignSnapshot({ ...snapshot, resources }, resolve), resolve);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) expect(decoded.owner.view().phase).toBe(outcome === 'defeat' ? 'defeated' : 'completed');
  }
});
test('rejects missing, malformed, incompatible, active and resource/death/ledger corruption without mutations', () => {
  const s = setup();
  const before = JSON.stringify(s.owner.view());
  const base = JSON.stringify(s.snapshot());
  for (const mutate of [
    (v: any) => { v.saveVersion = 1; },
    (v: any) => { v.party = []; },
    (v: any) => { v.party[0].sheetId = 'missing'; },
    (v: any) => { v.party[0].actorInstanceId = v.party[1].actorInstanceId; },
    (v: any) => { delete v.party; },
    (v: any) => { v.fixtureId = 'missing'; },
    (v: any) => { v.campaign.view.contentRevision = 'old'; },
    (v: any) => { v.campaign.view.phase = 'active'; },
    (v: any) => { v.resources[0].hp = 9999; },
    (v: any) => { v.resources[0].status = 'dead'; },
    (v: any) => { v.resources[0].uses[0].remaining = -1; },
    (v: any) => { v.resources[0].sheetId = v.resources[1].sheetId; },
    (v: any) => { v.consumedScenes = ['missing']; },
  ]) {
    const candidate = JSON.parse(base); mutate(candidate);
    expect(decodeCampaignSnapshot(JSON.stringify(candidate), resolve).ok).toBe(false);
    expect(JSON.stringify(s.owner.view())).toBe(before);
    expect(JSON.stringify(s.snapshot())).toBe(base);
  }
  for (const raw of ['', 'null', '{}', '{', '[]']) expect(decodeCampaignSnapshot(raw, resolve).ok).toBe(false);
});
