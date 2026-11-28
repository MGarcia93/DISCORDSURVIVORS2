export const campaignSlots = [1, 2, 3] as const;
export type CampaignSlot = typeof campaignSlots[number];
export type StorageResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly message: string };
export interface CampaignStoragePort { getItem(key: string): string | null; setItem(key: string, value: string): void }

/** Injected storage access stays outside domain state; even obtaining localStorage can throw. */
export function createCampaignStorage(access: () => CampaignStoragePort) {
  const key = (slot: CampaignSlot) => `ds2.campaign.slot.${slot}`;
  const valid = (slot: CampaignSlot) => campaignSlots.includes(slot);
  const error = (cause: unknown): StorageResult<never> => ({ ok: false,
    message: `Campaign storage failed: ${cause instanceof Error ? cause.message : String(cause)}` });
  return {
    read(slot: CampaignSlot): StorageResult<string | null> {
      if (!valid(slot)) return error('Unknown save slot');
      try { return { ok: true, value: access().getItem(key(slot)) }; } catch (cause) { return error(cause); }
    },
    /** Expected bytes bind confirmation/autosaves to this exact slot version, including empty. */
    write(slot: CampaignSlot, value: string, expected: string | null): StorageResult<string> {
      if (!valid(slot)) return error('Unknown save slot');
      try {
        const storage = access();
        if (storage.getItem(key(slot)) !== expected) return error('Save slot changed; reload it before replacing it');
        storage.setItem(key(slot), value);
        return { ok: true, value };
      } catch (cause) { return error(cause); }
    },
  };
}
