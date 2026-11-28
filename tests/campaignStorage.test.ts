import { expect, test } from 'vitest';
import { createCampaignStorage } from '../web/persistence/campaignStorage.js';

test('exactly three slots remain isolated and replacement requires the observed bytes', () => {
  const data = new Map<string, string>();
  const storage = createCampaignStorage(() => ({ getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, value); } }));
  expect(storage.read(1)).toEqual({ ok: true, value: null });
  expect(storage.write(1, 'first', null).ok).toBe(true);
  expect(storage.write(1, 'wrong', null).ok).toBe(false);
  expect(storage.write(2, 'second', null).ok).toBe(true);
  expect(storage.read(1)).toEqual({ ok: true, value: 'first' });
  expect(storage.read(3)).toEqual({ ok: true, value: null });
  expect(storage.read(4 as any).ok).toBe(false);
  expect(storage.write(1, 'updated', 'first').ok).toBe(true);
  expect(storage.read(2)).toEqual({ ok: true, value: 'second' });
});
test('browser access and quota failures are explicit and leave prior data unchanged', () => {
  const denied = createCampaignStorage(() => { throw new Error('Access denied'); });
  expect(denied.read(1)).toMatchObject({ ok: false });
  const data = new Map([['ds2.campaign.slot.1', 'saved']]);
  const full = createCampaignStorage(() => ({ getItem: (key) => data.get(key) ?? null,
    setItem: () => { throw new Error('Quota exceeded'); } }));
  expect(full.write(1, 'new', 'saved')).toMatchObject({ ok: false });
  expect([...data.values()]).toEqual(['saved']);
});
