import { ageInDays } from './who-lms';
import type { MeasurementEntry } from './storage';

export interface VelocityRow {
  fromDate: string;
  toDate: string;
  days: number;
  weightGainGPerMonth: number | null;
  heightGainCmPerMonth: number | null;
  headCircGainCmPerMonth: number | null;
}

export function computeVelocity(entries: MeasurementEntry[]): VelocityRow[] {
  const sorted = [...entries]
    .filter((e) => !e.implausibleConfirmed)
    .sort((a, b) => a.date.localeCompare(b.date));
  const rows: VelocityRow[] = [];

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    const days = ageInDays(prev.date, curr.date);
    if (days <= 0) continue;
    const months = days / 30.4375;

    rows.push({
      fromDate: prev.date,
      toDate: curr.date,
      days,
      weightGainGPerMonth:
        prev.weightKg != null && curr.weightKg != null
          ? ((curr.weightKg - prev.weightKg) * 1000) / months
          : null,
      heightGainCmPerMonth:
        prev.heightCm != null && curr.heightCm != null
          ? (curr.heightCm - prev.heightCm) / months
          : null,
      headCircGainCmPerMonth:
        prev.headCircCm != null && curr.headCircCm != null
          ? (curr.headCircCm - prev.headCircCm) / months
          : null,
    });
  }
  return rows;
}
