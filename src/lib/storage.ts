import type { MeasurePosition, Sex } from './who-lms';
import { getTg } from './telegram';

export interface ChildProfile {
  id: string;
  name: string;
  sex: Sex;
  dob: string;
  createdAt: number;
}

export interface MeasurementEntry {
  id: string;
  childId: string;
  date: string;
  weightKg: number | null;
  heightCm: number | null;
  headCircCm: number | null;
  position: MeasurePosition;
  notes: string;
  implausibleConfirmed?: boolean;
  createdAt: number;
}

export interface ChildRecord {
  profile: ChildProfile;
  measurements: MeasurementEntry[];
}

const INDEX_KEY = 'tk_index';
// Telegram CloudStorage limits: max 1024 keys, key 1-128 chars, value max 4096 chars/bytes.
// Use 3800 UTF-8 bytes per chunk as a safe margin.
const CHUNK_BYTE_LIMIT = 3800;
const LOCAL_PREFIX = 'tumbuhku_';
const encoder = new TextEncoder();

function fnv1a(str: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

function splitUtf8Chunks(str: string, maxBytes: number): string[] {
  const chunks: string[] = [];
  let current = '';
  let currentBytes = 0;
  for (const ch of str) {
    const b = encoder.encode(ch).length;
    if (currentBytes + b > maxBytes && current.length > 0) {
      chunks.push(current);
      current = ch;
      currentBytes = b;
    } else {
      current += ch;
      currentBytes += b;
    }
  }
  if (current.length > 0 || chunks.length === 0) chunks.push(current);
  return chunks;
}

export interface CloudStorageLike {
  setItem: (key: string, value: string, cb: (err: string | null, ok?: boolean) => void) => void;
  getItem: (key: string, cb: (err: string | null, val?: string) => void) => void;
  removeItems: (keys: string[], cb: (err: string | null, ok?: boolean) => void) => void;
  getKeys: (cb: (err: string | null, keys?: string[]) => void) => void;
}

function getCloud(): CloudStorageLike | null {
  return getTg()?.CloudStorage ?? null;
}

function cloudCall<T>(fn: (cb: (err: string | null, res?: T) => void) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    fn((err, res) => {
      if (err) reject(new Error(`Telegram CloudStorage error: ${err}`));
      else resolve(res as T);
    });
  });
}

async function getItem(key: string): Promise<string | null> {
  const cloud = getCloud();
  if (!cloud) return localStorage.getItem(LOCAL_PREFIX + key);
  const val = await cloudCall<string>((cb) => cloud.getItem(key, cb));
  return val || null;
}

async function setItem(key: string, value: string): Promise<void> {
  const cloud = getCloud();
  if (!cloud) {
    localStorage.setItem(LOCAL_PREFIX + key, value);
    return;
  }
  await cloudCall<boolean>((cb) => cloud.setItem(key, value, cb));
}

async function getAllKeys(): Promise<string[]> {
  const cloud = getCloud();
  if (!cloud) {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith(LOCAL_PREFIX))
      .map((k) => k.slice(LOCAL_PREFIX.length));
  }
  return cloudCall<string[]>((cb) => cloud.getKeys(cb));
}

async function removeKeys(keys: string[]): Promise<void> {
  if (!keys.length) return;
  const cloud = getCloud();
  if (!cloud) {
    for (const k of keys) localStorage.removeItem(LOCAL_PREFIX + k);
    return;
  }
  await cloudCall<boolean>((cb) => cloud.removeItems(keys, cb));
}

export async function writeChunked(baseKey: string, jsonStr: string): Promise<void> {
  const chunks = splitUtf8Chunks(jsonStr, CHUNK_BYTE_LIMIT);
  const checksum = fnv1a(jsonStr);
  // Write all chunks first, then manifest last
  for (let i = 0; i < chunks.length; i++) {
    await setItem(`${baseKey}_c${i}`, chunks[i]);
  }
  await setItem(baseKey, JSON.stringify({ chunks: chunks.length, checksum }));
  // Clean up any stale trailing chunks
  const all = await getAllKeys();
  const stale = all.filter((k) => {
    if (!k.startsWith(`${baseKey}_c`)) return false;
    const idx = Number(k.slice(`${baseKey}_c`.length));
    return Number.isInteger(idx) && idx >= chunks.length;
  });
  await removeKeys(stale);
}

export async function readChunked(baseKey: string): Promise<string | null> {
  const metaRaw = await getItem(baseKey);
  if (!metaRaw) return null;
  const meta = JSON.parse(metaRaw) as { chunks?: number; checksum?: string };
  if (typeof meta.chunks !== 'number') return metaRaw;
  let out = '';
  for (let i = 0; i < meta.chunks; i++) {
    const part = await getItem(`${baseKey}_c${i}`);
    if (part == null) {
      throw new Error(`Data tidak lengkap: bagian ${i} dari ${baseKey} hilang.`);
    }
    out += part;
  }
  if (meta.checksum && fnv1a(out) !== meta.checksum) {
    throw new Error(`Data korup: checksum ${baseKey} tidak cocok.`);
  }
  return out;
}

export async function loadAllRecords(): Promise<ChildRecord[]> {
  const idxRaw = await getItem(INDEX_KEY);
  if (!idxRaw) return [];
  const ids = JSON.parse(idxRaw) as string[];
  const records: ChildRecord[] = [];
  const validIds: string[] = [];
  for (const id of ids) {
    const raw = await readChunked(`tk_child_${id}`);
    if (raw) {
      records.push(JSON.parse(raw) as ChildRecord);
      validIds.push(id);
    }
  }
  if (validIds.length !== ids.length) {
    await setItem(INDEX_KEY, JSON.stringify(validIds));
  }
  return records.sort((a, b) => a.profile.createdAt - b.profile.createdAt);
}

export async function saveChildRecord(record: ChildRecord): Promise<void> {
  const idxRaw = await getItem(INDEX_KEY);
  const ids: string[] = idxRaw ? JSON.parse(idxRaw) : [];
  if (!ids.includes(record.profile.id)) {
    ids.push(record.profile.id);
    await setItem(INDEX_KEY, JSON.stringify(ids));
  }
  await writeChunked(`tk_child_${record.profile.id}`, JSON.stringify(record));
}

export async function deleteChildRecord(childId: string): Promise<void> {
  // Remove data keys first, then remove from index only after data keys are gone
  const all = await getAllKeys();
  const toRemove = all.filter((k) => k === `tk_child_${childId}` || k.startsWith(`tk_child_${childId}_c`));
  await removeKeys(toRemove);
  const idxRaw = await getItem(INDEX_KEY);
  const ids: string[] = idxRaw ? JSON.parse(idxRaw) : [];
  await setItem(INDEX_KEY, JSON.stringify(ids.filter((id) => id !== childId)));
}
