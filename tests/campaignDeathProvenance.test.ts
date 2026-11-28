import { expect, it } from 'vitest';
import { createCampaign } from '../src/campaign/campaignState.js';

it('S13 rejects conflicting confirmed-death provenance atomically', () => {
  const made = createCampaign({ schemaVersion: 1, id: 'campaign', contentRevision: '1', entryStepId: 'a',
    chapters: [{ id: 'chapter', title: 'Development', stages: [{ id: 'stage', title: 'Stage', steps:
      ['a', 'b'].map((id, i) => ({ id, type: 'combat', encounterId: 'fight', routes: [
        { id: id + 'route', target: i ? { kind: 'end' } : { kind: 'step', id: 'b' } },
      ] })),
    }] }],
  }, { encounters: new Set(['fight']), events: new Set(), rests: new Set(), specials: new Set(), scenes: new Set() }, { instanceId: 'run' });
  if (!made.ok) throw new Error('Invalid fixture');
  const owner = made.value;
  const start = (nodeId: string) => {
    const prepared = owner.startHandler.prepare({ schemaVersion: 1, id: nodeId, type: 'activity.start', sessionId: 'session',
      target: { owner: 'campaign', instanceId: 'run', expectedRevision: owner.view().revision }, payload: { nodeId } });
    if (!prepared.ok) throw new Error(prepared.message);
    prepared.commit();
  };
  const result = (encounterId: string) => owner.prepareResult({ instanceId: 'run', expectedRevision: owner.view().revision,
    activityInstanceId: owner.view().activeActivity!.id, method: 'victory', deaths: [{ memberId: 'member', sheetId: 'sheet', encounterId }] });
  start('a');
  const first = result('first');
  if (!first.ok) throw new Error(first.message);
  first.commit(); start('b');
  const before = JSON.stringify(owner.view());
  expect(result('different')).toMatchObject({ ok: false, code: 'invalid-command' });
  expect(JSON.stringify(owner.view())).toBe(before);
});
