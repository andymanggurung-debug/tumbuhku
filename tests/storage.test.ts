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

  it('chunks emoji and accented names by UTF-8 byte length (<= 3800 bytes)', async () => {
    const emojiNotes = '👶🏻Åsa-Élodie '.repeat(350); // > 4096 UTF-8 bytes
    const rec: ChildRecord = {
      profile: { id: 'c2e', name: '👶🏻 Åsa-Élodie', sex: 'F', dob: '2024-05-01', createdAt: 2 },
      measurements: [
        {
          id: 'm1',
          childId: 'c2e',
          date: '2024-11-01',
          weightKg: 7.5,
          heightCm: 66.0,
          headCircCm: 43.0,
          position: 'lying',
          notes: emojiNotes,
          createdAt: 3,
        },
      ],
    };
    await saveChildRecord(rec);
    const enc = new TextEncoder();
    for (const [k, v] of cloudMap.entries()) {
      if (k.startsWith('tk_child_c2e_c')) {
        expect(enc.encode(v).length).toBeLessThanOrEqual(3800);
      }
    }
    const loaded = await loadAllRecords();
    expect(loaded[0].profile.name).toBe('👶🏻 Åsa-Élodie');
    expect(loaded[0].measurements[0].notes).toBe(emojiNotes);
  });

  it('detects partial-write / checksum mismatch on read', async () => {
    const rec: ChildRecord = {
      profile: { id: 'c_corrupt', name: 'Corrupt', sex: 'M', dob: '2024-01-01', createdAt: 5 },
      measurements: [],
    };
    await saveChildRecord(rec);
    cloudMap.set('tk_child_c_corrupt_c0', '{"tampered":true}');
    await expect(loadAllRecords()).rejects.toThrow(/checksum/i);
  });

  it('enforces CloudStorage 1024-item limit', async () => {
    (globalThis as any).window.Telegram.WebApp.CloudStorage.setItem = (
      k: string,
      v: string,
      cb: (err: string | null, ok?: boolean) => void
    ) => {
      if (!cloudMap.has(k) && cloudMap.size >= 1024) {
        cb('STORAGE_LIMIT_EXCEEDED');
        return;
      }
      cloudMap.set(k, v);
      cb(null, true);
    };
    for (let i = 0; i < 1024; i++) cloudMap.set(`dummy_${i}`, '1');
    await expect(
      saveChildRecord({
        profile: { id: 'c_limit', name: 'Limit', sex: 'M', dob: '2024-01-01', createdAt: 6 },
        measurements: [],
      })
    ).rejects.toThrow(/STORAGE_LIMIT_EXCEEDED/);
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

  it('removes all CloudStorage keys on deleteChildRecord and surfaces removeItems errors', async () => {
    const rec: ChildRecord = {
      profile: { id: 'c_del', name: 'Del', sex: 'M', dob: '2024-01-01', createdAt: 7 },
      measurements: [],
    };
    await saveChildRecord(rec);
    expect(cloudMap.has('tk_child_c_del')).toBe(true);
    expect(cloudMap.has('tk_child_c_del_c0')).toBe(true);

    await deleteChildRecord('c_del');
    expect(Array.from(cloudMap.keys()).some((k) => k.startsWith('tk_child_c_del'))).toBe(false);
    expect(JSON.parse(cloudMap.get('tk_index') || '[]')).not.toContain('c_del');

    await saveChildRecord(rec);
    (globalThis as any).window.Telegram.WebApp.CloudStorage.removeItems = (
      _keys: string[],
      cb: (err: string | null) => void
    ) => cb('REMOVE_FAILED');
    await expect(deleteChildRecord('c_del')).rejects.toThrow(/REMOVE_FAILED/);
  });

  it('skips and cleans index entries pointing to missing data or orphaned chunks', async () => {
    cloudMap.set('tk_index', JSON.stringify(['missing_id']));
    cloudMap.set('tk_child_missing_id_c0', '{"orphan":true}');
    const loaded = await loadAllRecords();
    expect(loaded).toEqual([]);
    expect(JSON.parse(cloudMap.get('tk_index') || '[]')).toEqual([]);
  });
});
