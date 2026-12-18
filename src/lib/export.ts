import type { ChildProfile, MeasurementEntry } from './storage';
import { getTg } from './telegram';
import { analyzeMeasurement } from './who-lms';

export function buildCSV(child: ChildProfile, entries: MeasurementEntry[]): string {
  const headers = [
    'Nama',
    'Jenis Kelamin',
    'Tanggal Lahir',
    'Tanggal Ukur',
    'Usia (hari)',
    'Usia (bulan)',
    'BB (kg)',
    'PB/TB Input (cm)',
    'Posisi',
    'PB/TB Disesuaikan (cm)',
    'LK (cm)',
    'IMT',
    'Z BB/U',
    'Status BB/U',
    'Z PB/TB-U',
    'Status PB/TB-U',
    'Z BB/PB-TB',
    'Status BB/PB-TB',
    'Z LK/U',
    'Status LK/U',
    'Z IMT/U',
    'Status IMT/U',
    'Catatan',
  ];

  const rows = entries.map((e) => {
    const a = analyzeMeasurement({
      sex: child.sex,
      dob: child.dob,
      date: e.date,
      weightKg: e.weightKg,
      heightCm: e.heightCm,
      headCircCm: e.headCircCm,
      position: e.position,
    });
    const fmtZ = (z: number | null) => (z != null ? z.toFixed(2) : '');
    const fmtS = (s: { label: string } | null, out: boolean) =>
      out ? 'di luar rentang WHO' : s ? s.label : '';

    return [
      child.name,
      child.sex === 'M' ? 'Laki-laki' : 'Perempuan',
      child.dob,
      e.date,
      a.ageDays,
      a.ageMonths.toFixed(1),
      e.weightKg ?? '',
      e.heightCm ?? '',
      e.position === 'lying' ? 'Telentang' : 'Berdiri',
      a.adjustedHeightCm ?? '',
      e.headCircCm ?? '',
      a.bmi != null ? a.bmi.toFixed(2) : '',
      fmtZ(a.results.BBU.zScore),
      fmtS(a.results.BBU.status, a.results.BBU.outOfRange),
      fmtZ(a.results.PBTBU.zScore),
      fmtS(a.results.PBTBU.status, a.results.PBTBU.outOfRange),
      fmtZ(a.results.BBPBTB.zScore),
      fmtS(a.results.BBPBTB.status, a.results.BBPBTB.outOfRange),
      fmtZ(a.results.LKU.zScore),
      fmtS(a.results.LKU.status, a.results.LKU.outOfRange),
      fmtZ(a.results.IMTU.zScore),
      fmtS(a.results.IMTU.status, a.results.IMTU.outOfRange),
      `"${(e.notes || '').replace(/"/g, '""')}"`,
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

export function downloadTextFile(filename: string, content: string, mime: string): void {
  const tg = getTg();
  if (tg?.downloadFile) {
    const dataUrl = `data:${mime};charset=utf-8,${encodeURIComponent(content)}`;
    tg.downloadFile({ url: dataUrl, file_name: filename });
    return;
  }
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
