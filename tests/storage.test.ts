import { describe, it, expect, beforeEach } from 'vitest';
import {
  loadAllRecords,
  saveChildRecord,
  deleteChildRecord,
  type ChildRecord,
} from '../src/lib/storage';

function makeLocalStorageMock() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
    clear: () => store.clear(),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    get length() {
      return store.size;
    },
  };
}

describe('storage (outside Telegram localStorage fallback)', () => {
  beforeEach(() => {
    (globalThis as any).window = {};
    (globalThis as any).localStorage = makeLocalStorageMock();
  });

  it('saves, loads, and deletes child records in localStorage', async () => {
    const rec: ChildRecord = {
      profile: { id: 'c1', name: 'Budi', sex: 'M', dob: '2024-01-01', createdAt: 1 },
      measurements: [],
    };
    await saveChildRecord(rec);
    const loaded = await loadAllRecords();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].profile.name).toBe('Budi');

    await deleteChildRecord('c1');
    expect(await loadAllRecords()).toHaveLength(0);
  });
});

describe('storage (Telegram CloudStorage + chunking + errors)', () => {
  let cloudMap: Map<string, string>;

  beforeEach(() => {
    cloudMap = new Map();
    (globalThis as any).localStorage = makeLocalStorageMock();
    (globalThis as any).window = {
      Telegram: {
        WebApp: {
          initData: 'query_id=123',
          CloudStorage: {
            setItem: (k: string, v: string, cb: (err: string | null, ok?: boolean) => void) => {
              cloudMap.set(k, v);
              cb(null, true);
            },
            getItem: (k: string, cb: (err: string | null, val?: string) => void) => {
              cb(null, cloudMap.get(k) ?? '');
            },
            removeItems: (keys: string[], cb: (err: string | null, ok?: boolean) => void) => {
              for (const k of keys) cloudMap.delete(k);
              cb(null, true);
            },
            getKeys: (cb: (err: string | null, keys?: string[]) => void) => {
              cb(null, Array.from(cloudMap.keys()));
            },
          },
        },
      },
    };
  });

  it('chunks large child records (>3800 chars) across multiple CloudStorage keys', async () => {
    const bigNotes = 'A'.repeat(4500);
    const rec: ChildRecord = {
      profile: { id: 'c2', name: 'Siti', sex: 'F', dob: '2024-05-01', createdAt: 2 },
      measurements: [
        {
          id: 'm1',
          childId: 'c2',
          date: '2024-11-01',
          weightKg: 7.5,
          heightCm: 66.0,
          headCircCm: 43.0,
          position: 'lying',
          notes: bigNotes,
          createdAt: 3,
        },
      ],
    };
    await saveChildRecord(rec);
    expect(cloudMap.has('tk_child_c2_c0')).toBe(true);
    expect(cloudMap.has('tk_child_c2_c1')).toBe(true);

    const loaded = await loadAllRecords();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].measurements[0].notes).toBe(bigNotes);
  });

  it('surfaces CloudStorage errors clearly', async () => {
    (globalThis as any).window.Telegram.WebApp.CloudStorage.setItem = (
      _k: string,
      _v: string,
      cb: (err: string | null) => void
    ) => cb('QUOTA_EXCEEDED');

    await expect(
      saveChildRecord({
        profile: { id: 'c3', name: 'Err', sex: 'M', dob: '2024-01-01', createdAt: 4 },
        measurements: [],
      })
    ).rejects.toThrow(/QUOTA_EXCEEDED/);
  });
});
