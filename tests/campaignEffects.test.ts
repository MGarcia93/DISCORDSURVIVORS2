import { expect, test } from 'vitest';
import { createCampaign } from '../src/campaign/campaignState.js';
import { storyCampaignFixture } from '../web/app/fixtures.js';

function start(owner: ReturnType<typeof createCampaign> & { ok: true }) {
  const view = owner.value.view();
  const started = owner.value.startHandler.prepare({ schemaVersion: 1, id: 'start', type: 'activity.start', sessionId: 'test',
    target: { owner: 'campaign', instanceId: view.instanceId, expectedRevision: view.revision },
    payload: { nodeId: 'c1.s1.step1' } });
  if (!started.ok) throw new Error(started.message);
  started.commit();
  return owner.value;
}

test('merges authored scene flags into the activity result', () => {
  const created = createCampaign(storyCampaignFixture.definition, storyCampaignFixture.references, { instanceId: 'effects' });
  expect(created.ok).toBe(true);
  if (!created.ok) return;
  const owner = start(created);
  const view = owner.view();
  const result = owner.prepareResult({ instanceId: view.instanceId, expectedRevision: view.revision,
    activityInstanceId: view.activeActivity!.id, method: 'completed',
    flags: { cragmaw_sendero_descubierto: true, cragmaw_trampa_resultado: 'activada' } });
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  result.commit();
  expect(owner.view().flags).toEqual({ cragmaw_sendero_descubierto: true, cragmaw_trampa_resultado: 'activada' });
  expect(owner.view().phase).toBe('ready');
});

test('rejects invalid result flags without changing state', () => {
  const created = createCampaign(storyCampaignFixture.definition, storyCampaignFixture.references, { instanceId: 'effects-bad' });
  expect(created.ok).toBe(true);
  if (!created.ok) return;
  const owner = start(created);
  const view = owner.view();
  for (const flags of [{ '': true }, { key: Number.POSITIVE_INFINITY }, { key: undefined }]) {
    const result = owner.prepareResult({ instanceId: view.instanceId, expectedRevision: view.revision,
      activityInstanceId: view.activeActivity!.id, method: 'completed', flags: flags as never });
    expect(result.ok).toBe(false);
    expect(owner.view().revision).toBe(view.revision);
    expect(owner.view().flags).toEqual({});
  }
});
