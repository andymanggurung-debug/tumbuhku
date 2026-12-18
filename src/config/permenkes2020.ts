/**
 * Klasifikasi Status Gizi Anak (0-60 bulan) berdasarkan:
 * Peraturan Menteri Kesehatan Republik Indonesia Nomor 2 Tahun 2020
 * tentang Standar Antropometri Anak (Lampiran).
 *
 * Catatan: Lingkar Kepala menurut Umur (LK/U) TIDAK tercantum dalam
 * Permenkes RI No. 2 Tahun 2020; menggunakan konvensi WHO (< -2 SD mikrosefali,
 * > +2 SD makrosefali).
 */

export type StatusColor = 'red' | 'amber' | 'green' | 'orange';

export interface StatusClassification {
  label: string;
  color: StatusColor;
  source: 'permenkes2020' | 'who-hc';
}

export function classifyBBU(z: number): StatusClassification {
  if (z < -3) return { label: 'Berat badan sangat kurang', color: 'red', source: 'permenkes2020' };
  if (z < -2) return { label: 'Berat badan kurang', color: 'amber', source: 'permenkes2020' };
  if (z <= 1) return { label: 'Berat badan normal', color: 'green', source: 'permenkes2020' };
  return { label: 'Risiko berat badan lebih', color: 'amber', source: 'permenkes2020' };
}

export function classifyPBTBU(z: number): StatusClassification {
  if (z < -3) return { label: 'Sangat pendek', color: 'red', source: 'permenkes2020' };
  if (z < -2) return { label: 'Pendek', color: 'amber', source: 'permenkes2020' };
  if (z <= 3) return { label: 'Normal', color: 'green', source: 'permenkes2020' };
  return { label: 'Tinggi', color: 'green', source: 'permenkes2020' };
}

export function classifyBBPBTB(z: number): StatusClassification {
  if (z < -3) return { label: 'Gizi buruk', color: 'red', source: 'permenkes2020' };
  if (z < -2) return { label: 'Gizi kurang', color: 'amber', source: 'permenkes2020' };
  if (z <= 1) return { label: 'Gizi baik', color: 'green', source: 'permenkes2020' };
  if (z <= 2) return { label: 'Berisiko gizi lebih', color: 'amber', source: 'permenkes2020' };
  if (z <= 3) return { label: 'Gizi lebih', color: 'orange', source: 'permenkes2020' };
  return { label: 'Obesitas', color: 'red', source: 'permenkes2020' };
}

export function classifyIMTU(z: number): StatusClassification {
  return classifyBBPBTB(z);
}

/**
 * Konvensi WHO untuk Lingkar Kepala menurut Umur (BUKAN dari Permenkes 2020).
 */
export function classifyLKU(z: number): StatusClassification {
  if (z < -2) return { label: 'Mikrosefali', color: 'red', source: 'who-hc' };
  if (z <= 2) return { label: 'Normal', color: 'green', source: 'who-hc' };
  return { label: 'Makrosefali', color: 'amber', source: 'who-hc' };
}
