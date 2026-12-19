import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  loadAllRecords,
  saveChildRecord,
  deleteChildRecord,
  type ChildProfile,
  type ChildRecord,
  type MeasurementEntry,
} from './lib/storage';
import { getTg, applyTelegramTheme } from './lib/telegram';
import {
  analyzeMeasurement,
  ageInDays,
  ageInMonths,
  type IndicatorResult,
  type MeasurePosition,
  type Sex,
} from './lib/who-lms';
import { computeVelocity } from './lib/velocity';
import { buildCSV, downloadTextFile } from './lib/export';
import { GrowthChart } from './components/GrowthChart';
import { parseDecimalInput } from './lib/parse-decimal';

declare const __APP_VERSION__: string;
declare const __GIT_SHA__: string;

const todayISO = () => new Date().toISOString().slice(0, 10);

function IndicatorBadge({ res }: { res: IndicatorResult }) {
  if (res.outOfRange) {
    return (
      <div class="row between" style={{ padding: '0.25rem 0' }}>
        <span>{res.label}</span>
        <span class="muted" style={{ fontSize: '0.82rem' }}>di luar rentang WHO</span>
      </div>
    );
  }
  if (res.zScore == null || !res.status) return null;
  const sign = res.zScore >= 0 ? '+' : '';
  return (
    <div class="row between" style={{ padding: '0.3rem 0', borderBottom: '1px solid var(--border)' }}>
      <div>
        <strong>{res.label}</strong>:{' '}
        <span>
          {sign}
          {res.zScore.toFixed(2)} SD
        </span>{' '}
        <span class="muted" style={{ fontSize: '0.78rem' }}>
          (P{res.percentile?.toFixed(1)})
        </span>
        {res.indicator === 'BBU' && (
          <div class="muted" style={{ fontSize: '0.72rem' }}>
            Status gizi buruk/kurang ditegakkan dengan BB/PB atau BB/TB; BB/U rendah perlu dikonfirmasi dengan indeks tersebut.
          </div>
        )}
        {res.indicator === 'LKU' && (
          <div class="muted" style={{ fontSize: '0.72rem' }}>
            Konvensi WHO (bukan Permenkes 2020)
          </div>
        )}
      </div>
      <span class={`chip chip-${res.status.color}`}>{res.status.label}</span>
    </div>
  );
}

export function App() {
  const tg = useMemo(() => getTg(), []);
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    tg ? tg.colorScheme : localStorage.getItem('tumbuhku-theme') === 'dark' ? 'dark' : 'light'
  );
  const [records, setRecords] = useState<ChildRecord[]>([]);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [tab, setTab] = useState<'hasil' | 'grafik' | 'kecepatan'>('hasil');
  const [showIMT, setShowIMT] = useState(false);
  const [showAbout, setShowAbout] = useState(false);

  const [showChildForm, setShowChildForm] = useState(false);
  const [cName, setCName] = useState('');
  const [cSex, setCSex] = useState<Sex>('M');
  const [cDob, setCDob] = useState('');

  const [showMeasureForm, setShowMeasureForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [mDate, setMDate] = useState(todayISO());
  const [mWeight, setMWeight] = useState('');
  const [mHeight, setMHeight] = useState('');
  const [mHead, setMHead] = useState('');
  const [mPos, setMPos] = useState<MeasurePosition>('lying');
  const [mPosTouched, setMPosTouched] = useState(false);
  const [mNotes, setMNotes] = useState('');
  const [pendingSave, setPendingSave] = useState<{
    entry: MeasurementEntry;
    warnings: string[];
    suggestions: { field: 'weight' | 'height' | 'head'; label: string; fixed: number }[];
  } | null>(null);

  const measureSubmitRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (tg) {
      tg.ready();
      tg.expand();
      applyTelegramTheme(tg);
    } else {
      document.documentElement.setAttribute('data-theme', theme);
      localStorage.setItem('tumbuhku-theme', theme);
    }
  }, [tg, theme]);

  useEffect(() => {
    if (!tg) return;
    const onBack = () => {
      if (showMeasureForm) setShowMeasureForm(false);
      else if (selectedChildId) setSelectedChildId(null);
    };
    if (selectedChildId || showMeasureForm) {
      tg.BackButton.show();
      tg.BackButton.onClick(onBack);
    } else {
      tg.BackButton.hide();
    }
    return () => tg.BackButton.offClick(onBack);
  }, [tg, selectedChildId, showMeasureForm]);

  useEffect(() => {
    if (!tg) return;
    const onMain = () => measureSubmitRef.current();
    if (showMeasureForm) {
      tg.MainButton.setText('Simpan');
      tg.MainButton.show();
      tg.MainButton.onClick(onMain);
    } else {
      tg.MainButton.hide();
    }
    return () => tg.MainButton.offClick(onMain);
  }, [tg, showMeasureForm]);

  const reloadAll = async () => {
    try {
      setStorageError(null);
      setRecords(await loadAllRecords());
    } catch (err) {
      setStorageError(err instanceof Error ? err.message : 'Gagal memuat data.');
    }
  };

  useEffect(() => {
    reloadAll();
  }, []);

  const children = useMemo(() => records.map((r) => r.profile), [records]);
  const measurementsByChild = useMemo(() => {
    const map: Record<string, MeasurementEntry[]> = {};
    for (const r of records) {
      map[r.profile.id] = r.measurements.slice().sort((a, b) => a.date.localeCompare(b.date));
    }
    return map;
  }, [records]);

  const selectedRecord = useMemo(
    () => records.find((r) => r.profile.id === selectedChildId) || null,
    [records, selectedChildId]
  );
  const selectedChild = selectedRecord?.profile || null;
  const selectedMeasurements = selectedChild ? measurementsByChild[selectedChild.id] || [] : [];

  const liveAgeDays = useMemo(() => {
    if (!selectedChild || !mDate) return null;
    return ageInDays(selectedChild.dob, mDate);
  }, [selectedChild, mDate]);

  useEffect(() => {
    if (liveAgeDays != null && !editingId && !mPosTouched) {
      setMPos(liveAgeDays < 731 ? 'lying' : 'standing');
    }
  }, [liveAgeDays, editingId, mPosTouched]);

  const handleAddChild = async (e: Event) => {
    e.preventDefault();
    if (!cName.trim() || !cDob) return;
    const child: ChildProfile = {
      id: crypto.randomUUID(),
      name: cName.trim(),
      sex: cSex,
      dob: cDob,
      createdAt: Date.now(),
    };
    try {
      await saveChildRecord({ profile: child, measurements: [] });
      tg?.HapticFeedback?.notificationOccurred('success');
      setCName('');
      setCDob('');
      setShowChildForm(false);
      await reloadAll();
      setSelectedChildId(child.id);
    } catch (err) {
      setStorageError(err instanceof Error ? err.message : 'Gagal menyimpan profil.');
    }
  };

  const handleDeleteChild = async (id: string) => {
    const child = children.find((c) => c.id === id);
    const nama = child?.name || 'anak ini';
    if (!confirm(`Hapus data ${nama}? Tidak bisa dibatalkan. Ekspor dulu?`)) return;
    try {
      await deleteChildRecord(id);
      if (selectedChildId === id) setSelectedChildId(null);
      await reloadAll();
    } catch (err) {
      setStorageError(err instanceof Error ? err.message : 'Gagal menghapus profil.');
    }
  };

  const openNewMeasurement = () => {
    setEditingId(null);
    setMPosTouched(false);
    setMDate(todayISO());
    setMWeight('');
    setMHeight('');
    setMHead('');
    setMNotes('');
    setShowMeasureForm(true);
  };

  const openEditMeasurement = (m: MeasurementEntry) => {
    setEditingId(m.id);
    setMPosTouched(true);
    setMDate(m.date);
    setMWeight(m.weightKg != null ? String(m.weightKg) : '');
    setMHeight(m.heightCm != null ? String(m.heightCm) : '');
    setMHead(m.headCircCm != null ? String(m.headCircCm) : '');
    setMPos(m.position);
    setMNotes(m.notes);
    setShowMeasureForm(true);
  };

  const persistMeasurement = async (entry: MeasurementEntry) => {
    if (!selectedRecord) return;
    const updatedMeasurements = editingId
      ? selectedRecord.measurements.map((m) => (m.id === editingId ? entry : m))
      : [...selectedRecord.measurements, entry];
    await saveChildRecord({ profile: selectedRecord.profile, measurements: updatedMeasurements });
    tg?.HapticFeedback?.notificationOccurred('success');
    setShowMeasureForm(false);
    await reloadAll();
  };

  const submitMeasurement = async () => {
    if (!selectedChild) return;
    setStorageError(null);

    const wParsed = parseDecimalInput(mWeight, 'Berat Badan');
    if (!wParsed.ok) { setStorageError(wParsed.error); return; }
    const hParsed = parseDecimalInput(mHeight, 'Panjang / Tinggi');
    if (!hParsed.ok) { setStorageError(hParsed.error); return; }
    const hcParsed = parseDecimalInput(mHead, 'Lingkar Kepala');
    if (!hcParsed.ok) { setStorageError(hcParsed.error); return; }

    const entry: MeasurementEntry = {
      id: editingId || crypto.randomUUID(),
      childId: selectedChild.id,
      date: mDate,
      weightKg: wParsed.value,
      heightCm: hParsed.value,
      headCircCm: hcParsed.value,
      position: mPos,
      notes: mNotes.trim(),
      createdAt: Date.now(),
    };

    const analysis = analyzeMeasurement({
      sex: selectedChild.sex,
      dob: selectedChild.dob,
      date: entry.date,
      weightKg: entry.weightKg,
      heightCm: entry.heightCm,
      headCircCm: entry.headCircCm,
      position: entry.position,
    });

    const suggestions: { field: 'weight' | 'height' | 'head'; label: string; fixed: number }[] = [];
    if (entry.weightKg != null && entry.weightKg >= 500 && entry.weightKg <= 20000) {
      const fixed = Math.round((entry.weightKg / 1000) * 100) / 100;
      suggestions.push({ field: 'weight', label: `Maksud Anda ${fixed} kg?`, fixed });
    }
    if (entry.heightCm != null && entry.heightCm >= 200 && entry.heightCm <= 1300) {
      const fixed = Math.round((entry.heightCm / 10) * 10) / 10;
      suggestions.push({ field: 'height', label: `Maksud Anda ${fixed} cm (PB/TB)?`, fixed });
    }
    if (entry.headCircCm != null && entry.headCircCm >= 200 && entry.headCircCm <= 1300) {
      const fixed = Math.round((entry.headCircCm / 10) * 10) / 10;
      suggestions.push({ field: 'head', label: `Maksud Anda ${fixed} cm (LK)?`, fixed });
    }

    if (analysis.plausibilityWarnings.length > 0 || suggestions.length > 0) {
      setPendingSave({ entry, warnings: analysis.plausibilityWarnings, suggestions });
      return;
    }

    try {
      await persistMeasurement(entry);
    } catch (err) {
      setStorageError(err instanceof Error ? err.message : 'Gagal menyimpan pengukuran.');
    }
  };

  measureSubmitRef.current = submitMeasurement;

  const handleSaveMeasurement = async (e: Event) => {
    e.preventDefault();
    await submitMeasurement();
  };

  const confirmPendingSave = async () => {
    if (!pendingSave) return;
    try {
      await persistMeasurement({ ...pendingSave.entry, implausibleConfirmed: true });
      setPendingSave(null);
    } catch (err) {
      setStorageError(err instanceof Error ? err.message : 'Gagal menyimpan pengukuran.');
    }
  };

  const applySuggestion = (s: { field: 'weight' | 'height' | 'head'; fixed: number }) => {
    if (s.field === 'weight') setMWeight(String(s.fixed));
    if (s.field === 'height') setMHeight(String(s.fixed));
    if (s.field === 'head') setMHead(String(s.fixed));
    setPendingSave(null);
  };

  const handleExportJSON = () => {
    const payload = { version: 1, exportedAt: new Date().toISOString(), records };
    downloadTextFile(`tumbuhku-backup-${todayISO()}.json`, JSON.stringify(payload, null, 2), 'application/json');
  };

  const handleImportJSON = async (e: Event) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed.records)) {
        alert('Format file backup tidak valid.');
        return;
      }
      for (const r of parsed.records as ChildRecord[]) {
        await saveChildRecord(r);
      }
      await reloadAll();
      alert('Data berhasil dipulihkan.');
    } catch {
      alert('Gagal membaca file JSON.');
    }
  };

  return (
    <div class="app-shell">
      <header class="topbar no-print">
        <div class="row gap-sm">
          {selectedChild && (
            <button type="button" class="btn-secondary" onClick={() => setSelectedChildId(null)}>
              ←
            </button>
          )}
          <h1>TumbuhKu</h1>
        </div>
        <div class="row gap-xs">
          <button
            type="button"
            class="btn-secondary"
            onClick={() => setShowAbout(true)}
          >
            Tentang
          </button>
          {!tg && (
            <button
              type="button"
              class="btn-secondary"
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              aria-label="Ubah tema"
            >
              {theme === 'light' ? '🌙' : '☀️'}
            </button>
          )}
        </div>
      </header>

      {!tg && (
        <div class="disclaimer" style={{ background: 'var(--border)', color: 'var(--text)' }}>
          Mode browser (di luar Telegram): data disimpan di <code>localStorage</code> perangkat ini.
        </div>
      )}

      {storageError && (
        <div class="disclaimer" style={{ background: 'var(--red-bg)', color: 'var(--red-fg)' }}>
          <strong>Kesalahan Penyimpanan:</strong> {storageError}
        </div>
      )}

      <div class="disclaimer">
        <strong>BETA - hasil belum divalidasi penuh.</strong> Alat bantu skrining pertumbuhan (WHO & Permenkes RI No. 2/2020), bukan diagnosis medis. Konsultasikan hasil dengan tenaga kesehatan.
      </div>

      {!selectedChild ? (
        <>
          <div class="row between" style={{ marginBottom: '0.75rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Daftar Anak</h2>
            <button type="button" class="btn-primary" onClick={() => setShowChildForm(!showChildForm)}>
              + Tambah Anak
            </button>
          </div>

          {showChildForm && (
            <form class="card" onSubmit={handleAddChild}>
              <div class="field">
                <label>Nama Anak</label>
                <input
                  required
                  value={cName}
                  onInput={(e) => setCName((e.target as HTMLInputElement).value)}
                  placeholder="Contoh: Budi"
                />
              </div>
              <div class="grid-2">
                <div class="field">
                  <label>Jenis Kelamin</label>
                  <select value={cSex} onChange={(e) => setCSex((e.target as HTMLSelectElement).value as Sex)}>
                    <option value="M">Laki-laki</option>
                    <option value="F">Perempuan</option>
                  </select>
                </div>
                <div class="field">
                  <label>Tanggal Lahir</label>
                  <input
                    type="date"
                    required
                    max={todayISO()}
                    value={cDob}
                    onInput={(e) => setCDob((e.target as HTMLInputElement).value)}
                  />
                </div>
              </div>
              <div class="row gap-sm">
                <button type="submit" class="btn-primary">Simpan</button>
                <button type="button" class="btn-secondary" onClick={() => setShowChildForm(false)}>Batal</button>
              </div>
            </form>
          )}

          {children.length === 0 ? (
            <div class="card muted">Belum ada profil anak. Ketuk "+ Tambah Anak" untuk mulai.</div>
          ) : (
            children.map((c) => {
              const entries = measurementsByChild[c.id] || [];
              const latest = entries[entries.length - 1];
              const daysNow = ageInDays(c.dob, todayISO());
              const monthsNow = ageInMonths(daysNow);
              const latestAnalysis = latest
                ? analyzeMeasurement({
                    sex: c.sex,
                    dob: c.dob,
                    date: latest.date,
                    weightKg: latest.weightKg,
                    heightCm: latest.heightCm,
                    headCircCm: latest.headCircCm,
                    position: latest.position,
                  })
                : null;

              return (
                <div
                  key={c.id}
                  class="card"
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedChildId(c.id)}
                >
                  <div class="row between">
                    <div>
                      <strong>{c.name}</strong>{' '}
                      <span class="muted" style={{ fontSize: '0.82rem' }}>
                        ({c.sex === 'M' ? 'L' : 'P'} • {monthsNow.toFixed(1)} bln)
                      </span>
                    </div>
                    <button
                      type="button"
                      class="btn-danger"
                      style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteChild(c.id);
                      }}
                    >
                      Hapus
                    </button>
                  </div>
                  {monthsNow > 60 && (
                    <div class="chip chip-amber" style={{ marginTop: '0.4rem' }}>
                      Usia &gt; 60 bulan (di luar rentang standar WHO 0-5 tahun)
                    </div>
                  )}
                  {latestAnalysis ? (
                    <div class="row wrap gap-xs" style={{ marginTop: '0.5rem' }}>
                      {(['BBU', 'PBTBU', 'BBPBTB', 'LKU'] as const).map((k) => {
                        const r = latestAnalysis.results[k];
                        if (!r.status) return null;
                        return (
                          <span key={k} class={`chip chip-${r.status.color}`}>
                            {r.label}: {r.status.label}
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <div class="muted" style={{ fontSize: '0.8rem', marginTop: '0.35rem' }}>
                      Belum ada pengukuran
                    </div>
                  )}
                </div>
              );
            })
          )}

          <div class="card no-print">
            <strong style={{ display: 'block', marginBottom: '0.5rem' }}>Cadangkan & Pulihkan Data</strong>
            <div class="row wrap gap-sm">
              <button type="button" class="btn-secondary" onClick={handleExportJSON}>
                Ekspor JSON
              </button>
              <label class="btn-secondary" style={{ cursor: 'pointer', display: 'inline-block' }}>
                Impor JSON
                <input type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={handleImportJSON} />
              </label>
            </div>
          </div>
        </>
      ) : (
        <>
          <div class="card">
            <div class="row between wrap gap-sm">
              <div>
                <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{selectedChild.name}</h2>
                <div class="muted" style={{ fontSize: '0.82rem' }}>
                  {selectedChild.sex === 'M' ? 'Laki-laki' : 'Perempuan'} • Lahir: {selectedChild.dob} (
                  {ageInMonths(ageInDays(selectedChild.dob, todayISO())).toFixed(1)} bln)
                </div>
              </div>
              <div class="row gap-xs no-print">
                <button type="button" class="btn-primary" onClick={openNewMeasurement}>
                  + Ukur
                </button>
                <button
                  type="button"
                  class="btn-secondary"
                  onClick={() =>
                    downloadTextFile(
                      `tumbuhku-${selectedChild.name.toLowerCase().replace(/\s+/g, '-')}.csv`,
                      buildCSV(selectedChild, selectedMeasurements),
                      'text/csv;charset=utf-8'
                    )
                  }
                >
                  CSV
                </button>
              </div>
            </div>
          </div>

          {showMeasureForm && (
            <form class="card no-print" onSubmit={handleSaveMeasurement}>
              <div class="row between" style={{ marginBottom: '0.5rem' }}>
                <strong>{editingId ? 'Edit Pengukuran' : 'Catat Pengukuran Baru'}</strong>
                {liveAgeDays != null && (
                  <span class="chip chip-green">
                    Usia: {liveAgeDays} hr ({ageInMonths(liveAgeDays).toFixed(1)} bln)
                  </span>
                )}
              </div>
              <div class="grid-2">
                <div class="field">
                  <label>Tanggal Ukur</label>
                  <input
                    type="date"
                    required
                    value={mDate}
                    onInput={(e) => setMDate((e.target as HTMLInputElement).value)}
                  />
                </div>
                <div class="field">
                  <label>Posisi Ukur {mPosTouched ? '(pilihan manual)' : '(otomatis sesuai usia)'}</label>
                  <select
                    value={mPos}
                    onChange={(e) => {
                      setMPosTouched(true);
                      setMPos((e.target as HTMLSelectElement).value as MeasurePosition);
                    }}
                  >
                    <option value="lying">Telentang (&lt; 24 bln)</option>
                    <option value="standing">Berdiri (≥ 24 bln)</option>
                  </select>
                </div>
              </div>
              <div class="grid-2">
                <div class="field">
                  <label>Berat Badan (kg)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="cth: 8.5"
                    value={mWeight}
                    onInput={(e) => setMWeight((e.target as HTMLInputElement).value)}
                  />
                </div>
                <div class="field">
                  <label>Panjang / Tinggi (cm)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="cth: 72.4"
                    value={mHeight}
                    onInput={(e) => setMHeight((e.target as HTMLInputElement).value)}
                  />
                </div>
              </div>
              <div class="grid-2">
                <div class="field">
                  <label>Lingkar Kepala (cm)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="cth: 44.0"
                    value={mHead}
                    onInput={(e) => setMHead((e.target as HTMLInputElement).value)}
                  />
                </div>
                <div class="field">
                  <label>Catatan</label>
                  <input
                    placeholder="Opsional"
                    value={mNotes}
                    onInput={(e) => setMNotes((e.target as HTMLInputElement).value)}
                  />
                </div>
              </div>
              <div class="row gap-sm">
                {!tg && (
                  <button type="submit" class="btn-primary">Simpan</button>
                )}
                <button type="button" class="btn-secondary" onClick={() => setShowMeasureForm(false)}>
                  Batal
                </button>
              </div>
            </form>
          )}

          <div class="tabs no-print">
            <button type="button" class={`tab ${tab === 'hasil' ? 'active' : ''}`} onClick={() => setTab('hasil')}>
              Hasil ({selectedMeasurements.length})
            </button>
            <button type="button" class={`tab ${tab === 'grafik' ? 'active' : ''}`} onClick={() => setTab('grafik')}>
              Grafik WHO
            </button>
            <button
              type="button"
              class={`tab ${tab === 'kecepatan' ? 'active' : ''}`}
              onClick={() => setTab('kecepatan')}
            >
              Kecepatan Tumbuh
            </button>
          </div>

          {tab === 'hasil' && (
            <>
              <div class="row between no-print" style={{ marginBottom: '0.5rem' }}>
                <label class="chip-check">
                  <input type="checkbox" checked={showIMT} onChange={() => setShowIMT(!showIMT)} />
                  Tampilkan IMT/U (BMI)
                </label>
              </div>
              {selectedMeasurements.length === 0 ? (
                <div class="card muted">Belum ada data pengukuran. Ketuk "+ Ukur" untuk menambah.</div>
              ) : (
                [...selectedMeasurements].reverse().map((m) => {
                  const a = analyzeMeasurement({
                    sex: selectedChild.sex,
                    dob: selectedChild.dob,
                    date: m.date,
                    weightKg: m.weightKg,
                    heightCm: m.heightCm,
                    headCircCm: m.headCircCm,
                    position: m.position,
                  });
                  return (
                    <div key={m.id} class="card">
                      <div class="row between" style={{ marginBottom: '0.35rem' }}>
                        <strong>
                          {m.date} ({a.ageMonths.toFixed(1)} bln / {a.ageDays} hr)
                        </strong>
                        <div class="row gap-xs no-print">
                          <button
                            type="button"
                            class="btn-secondary"
                            style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
                            onClick={() => openEditMeasurement(m)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            class="btn-danger"
                            style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
                            onClick={async () => {
                              if (confirm('Hapus pengukuran ini?') && selectedRecord) {
                                await saveChildRecord({
                                  profile: selectedRecord.profile,
                                  measurements: selectedRecord.measurements.filter((x) => x.id !== m.id),
                                });
                                await reloadAll();
                              }
                            }}
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                      <div class="muted" style={{ fontSize: '0.82rem', marginBottom: '0.4rem' }}>
                        {m.weightKg != null && `BB: ${m.weightKg} kg `}
                        {m.heightCm != null && `• PB/TB: ${m.heightCm} cm (${m.position === 'lying' ? 'telentang' : 'berdiri'}) `}
                        {m.headCircCm != null && `• LK: ${m.headCircCm} cm`}
                      </div>
                      {a.heightAdjustmentNote && (
                        <div class="chip chip-amber" style={{ marginBottom: '0.4rem' }}>
                          {a.heightAdjustmentNote}
                        </div>
                      )}
                      {m.implausibleConfirmed && (
                        <div class="chip chip-red" style={{ marginBottom: '0.4rem' }}>
                          ⚠️ Nilai ekstrem (tidak dihitung di kecepatan tumbuh)
                        </div>
                      )}
                      <IndicatorBadge res={a.results.BBU} />
                      <IndicatorBadge res={a.results.PBTBU} />
                      <IndicatorBadge res={a.results.BBPBTB} />
                      <IndicatorBadge res={a.results.LKU} />
                      {showIMT && <IndicatorBadge res={a.results.IMTU} />}
                      {m.notes && (
                        <div class="muted" style={{ fontSize: '0.8rem', marginTop: '0.35rem' }}>
                          Catatan: {m.notes}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </>
          )}

          {tab === 'grafik' && (
            <GrowthChart
              primaryChild={selectedChild}
              allChildren={children}
              measurementsByChild={measurementsByChild}
            />
          )}

          {tab === 'kecepatan' && (
            <div class="card">
              <strong style={{ display: 'block', marginBottom: '0.5rem' }}>Kecepatan Tumbuh Antar Kunjungan</strong>
              {selectedMeasurements.length < 2 ? (
                <div class="muted">Butuh minimal 2 pengukuran untuk menghitung kecepatan tumbuh.</div>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Periode</th>
                      <th>BB (g/bln)</th>
                      <th>TB (cm/bln)</th>
                      <th>LK (cm/bln)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {computeVelocity(selectedMeasurements).map((v, i) => (
                      <tr key={i}>
                        <td>
                          {v.fromDate} → {v.toDate} ({v.days} hr)
                        </td>
                        <td>{v.weightGainGPerMonth != null ? v.weightGainGPerMonth.toFixed(0) : '-'}</td>
                        <td>{v.heightGainCmPerMonth != null ? v.heightGainCmPerMonth.toFixed(2) : '-'}</td>
                        <td>{v.headCircGainCmPerMonth != null ? v.headCircGainCmPerMonth.toFixed(2) : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </>
      )}

      {pendingSave && (
        <div class="modal-backdrop">
          <div class="modal">
            <h3 style={{ marginTop: 0 }}>Konfirmasi Nilai Ekstrem</h3>
            <p style={{ fontSize: '0.88rem' }}>
              Pengukuran berikut terdeteksi di luar batas kewajaran biologis WHO:
            </p>
            <ul style={{ fontSize: '0.85rem', paddingLeft: '1.2rem' }}>
              {pendingSave.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
              <li>
                <strong>Privasi:</strong> Data disimpan di server Telegram dalam akun Telegram Anda (CloudStorage). GitHub Pages dapat mencatat IP pengunjung sesuai kebijakan GitHub. Bot tidak menyimpan atau mencatat isi pesan.
              </li>
            </ul>
            <p style={{ fontSize: '0.85rem' }}>Apakah Anda yakin ingin tetap menyimpan?</p>
            {pendingSave.suggestions.length > 0 && (
              <div class="row wrap gap-xs" style={{ marginBottom: '0.6rem' }}>
                {pendingSave.suggestions.map((s, i) => (
                  <button key={i} type="button" class="btn-primary" onClick={() => applySuggestion(s)}>
                    {s.label}
                  </button>
                ))}
              </div>
            )}
            <div class="row gap-sm">
              <button type="button" class="btn-secondary" onClick={confirmPendingSave}>
                Tidak, simpan apa adanya
              </button>
              <button type="button" class="btn-secondary" onClick={() => setPendingSave(null)}>
                Periksa Kembali
              </button>
            </div>
          </div>
        </div>
      )}

      {showAbout && (
        <div class="modal-backdrop" onClick={() => setShowAbout(false)}>
          <div class="modal" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Tentang TumbuhKu</h3>
            <p style={{ fontSize: '0.85rem' }}>
              <strong>Versi:</strong> {__APP_VERSION__} (<code>{__GIT_SHA__}</code>)
            </p>
            <ul style={{ fontSize: '0.82rem', paddingLeft: '1.2rem' }}>
              <li>
                <strong>Data Referensi:</strong> WHO Child Growth Standards (tabel LMS resmi WHO, hak cipta WHO).
              </li>
              <li>
                <strong>Validasi:</strong> Paket R resmi WHO <code>anthro</code> (toleransi 0.01 SD).
              </li>
              <li>
                <strong>Klasifikasi:</strong> Permenkes RI No. 2 Tahun 2020 tentang Standar Antropometri Anak (0–60 bulan).
              </li>
              <li>
                <strong>Privasi:</strong> Data disimpan di server Telegram dalam akun Telegram Anda (CloudStorage). GitHub Pages dapat mencatat IP pengunjung sesuai kebijakan GitHub. Bot tidak menyimpan atau mencatat isi pesan.
              </li>
            </ul>
            <p class="disclaimer" style={{ margin: '0.5rem 0' }}>
              Alat bantu skrining, bukan diagnosis medis. Konsultasikan hasil dengan tenaga kesehatan.
            </p>
            <button type="button" class="btn-primary" onClick={() => setShowAbout(false)}>
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
