import wfaBoys from '../data/wfa_boys.json';
import wfaGirls from '../data/wfa_girls.json';
import lhfaBoys from '../data/lhfa_boys.json';
import lhfaGirls from '../data/lhfa_girls.json';
import hcfaBoys from '../data/hcfa_boys.json';
import hcfaGirls from '../data/hcfa_girls.json';
import wflBoys from '../data/wfl_boys.json';
import wflGirls from '../data/wfl_girls.json';
import wfhBoys from '../data/wfh_boys.json';
import wfhGirls from '../data/wfh_girls.json';
import bfaBoys from '../data/bfa_boys.json';
import bfaGirls from '../data/bfa_girls.json';

import {
  classifyBBU,
  classifyPBTBU,
  classifyBBPBTB,
  classifyIMTU,
  classifyLKU,
  type StatusClassification,
} from '../config/permenkes2020';

export type Sex = 'M' | 'F';
export type MeasurePosition = 'lying' | 'standing';

export interface LMSTable {
  start: number;
  step: number;
  rows: number[][];
}

export interface IndicatorResult {
  indicator: 'BBU' | 'PBTBU' | 'BBPBTB' | 'LKU' | 'IMTU';
  label: string;
  zScore: number | null;
  percentile: number | null;
  status: StatusClassification | null;
  outOfRange: boolean;
  flagged: boolean;
}

export interface MeasurementAnalysis {
  ageDays: number;
  ageMonths: number;
  adjustedHeightCm: number | null;
  heightAdjustmentNote: string | null;
  bmi: number | null;
  results: {
    BBU: IndicatorResult;
    PBTBU: IndicatorResult;
    BBPBTB: IndicatorResult;
    LKU: IndicatorResult;
    IMTU: IndicatorResult;
  };
  plausibilityWarnings: string[];
}

const TABLES = {
  wfa: { M: wfaBoys as LMSTable, F: wfaGirls as LMSTable },
  lhfa: { M: lhfaBoys as LMSTable, F: lhfaGirls as LMSTable },
  hcfa: { M: hcfaBoys as LMSTable, F: hcfaGirls as LMSTable },
  wfl: { M: wflBoys as LMSTable, F: wflGirls as LMSTable },
  wfh: { M: wfhBoys as LMSTable, F: wfhGirls as LMSTable },
  bfa: { M: bfaBoys as LMSTable, F: bfaGirls as LMSTable },
};

export function ageInDays(dobISO: string, measureDateISO: string): number {
  const [y1, m1, d1] = dobISO.split('-').map(Number);
  const [y2, m2, d2] = measureDateISO.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  if (t2 < t1) {
    throw new Error(`Tanggal ukur (${measureDateISO}) lebih awal dari tanggal lahir (${dobISO}).`);
  }
  return Math.floor((t2 - t1) / 86400000);
}

export function ageInMonths(days: number): number {
  return days / 30.4375;
}

export function adjustLengthHeight(
  rawCm: number,
  ageDays: number,
  position: MeasurePosition
): { value: number; adjusted: boolean; note: string | null } {
  const isUnder24m = ageDays < 731;
  if (isUnder24m && position === 'standing') {
    const val = Math.round((rawCm + 0.7) * 100) / 100;
    return {
      value: val,
      adjusted: true,
      note: `Usia < 24 bulan diukur berdiri: +0.7 cm (${rawCm} → ${val} cm)`,
    };
  }
  if (!isUnder24m && position === 'lying') {
    const val = Math.round((rawCm - 0.7) * 100) / 100;
    return {
      value: val,
      adjusted: true,
      note: `Usia ≥ 24 bulan diukur telentang: -0.7 cm (${rawCm} → ${val} cm)`,
    };
  }
  return { value: rawCm, adjusted: false, note: null };
}

export function lookupLMS(table: LMSTable, key: number): [number, number, number] | null {
  const maxKey = table.start + (table.rows.length - 1) * table.step;
  if (key < table.start - 1e-9 || key > maxKey + 1e-9) return null;

  const idxFloat = (key - table.start) / table.step;
  const i0 = Math.max(0, Math.min(table.rows.length - 1, Math.floor(idxFloat)));
  const i1 = Math.min(table.rows.length - 1, i0 + 1);
  const frac = idxFloat - i0;

  if (i0 === i1 || Math.abs(frac) < 1e-9) {
    const r = table.rows[i0];
    return [r[0], r[1], r[2]];
  }
  const r0 = table.rows[i0];
  const r1 = table.rows[i1];
  return [
    r0[0] + (r1[0] - r0[0]) * frac,
    r0[1] + (r1[1] - r0[1]) * frac,
    r0[2] + (r1[2] - r0[2]) * frac,
  ];
}

function lmsToValue(z: number, L: number, M: number, S: number): number {
  if (Math.abs(L) < 1e-9) return M * Math.exp(S * z);
  return M * Math.pow(1 + L * S * z, 1 / L);
}

export function computeLMSZScore(
  x: number,
  L: number,
  M: number,
  S: number,
  applyExtremeAdjustment: boolean
): number {
  let z =
    Math.abs(L) < 1e-9
      ? Math.log(x / M) / S
      : (Math.pow(x / M, L) - 1) / (S * L);

  if (applyExtremeAdjustment) {
    if (z > 3) {
      const sd3 = lmsToValue(3, L, M, S);
      const sd2 = lmsToValue(2, L, M, S);
      z = 3 + (x - sd3) / (sd3 - sd2);
    } else if (z < -3) {
      const sd3 = lmsToValue(-3, L, M, S);
      const sd2 = lmsToValue(-2, L, M, S);
      z = -3 + (x - sd3) / (sd2 - sd3);
    }
  }
  return z;
}

export function normalCDF(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804014327 * Math.exp((-z * z) / 2);
  const p =
    d *
    t *
    (0.31938153 +
      t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return (z >= 0 ? 1 - p : p) * 100;
}

export function valueAtZ(table: LMSTable, key: number, z: number): number | null {
  const lms = lookupLMS(table, key);
  if (!lms) return null;
  return lmsToValue(z, lms[0], lms[1], lms[2]);
}

export function getTable(
  indicator: 'wfa' | 'lhfa' | 'hcfa' | 'wfl' | 'wfh' | 'bfa',
  sex: Sex
): LMSTable {
  return TABLES[indicator][sex];
}

export function analyzeMeasurement(input: {
  sex: Sex;
  dob: string;
  date: string;
  weightKg?: number | null;
  heightCm?: number | null;
  headCircCm?: number | null;
  position: MeasurePosition;
}): MeasurementAnalysis {
  const ageDays = ageInDays(input.dob, input.date);
  const months = ageInMonths(ageDays);
  const isUnder24m = ageDays < 731;

  let adjustedHeightCm: number | null = null;
  let heightAdjustmentNote: string | null = null;
  if (input.heightCm != null && input.heightCm > 0) {
    const adj = adjustLengthHeight(input.heightCm, ageDays, input.position);
    adjustedHeightCm = adj.value;
    heightAdjustmentNote = adj.note;
  }

  const bmi =
    input.weightKg != null &&
    input.weightKg > 0 &&
    adjustedHeightCm != null &&
    adjustedHeightCm > 0
      ? input.weightKg / Math.pow(adjustedHeightCm / 100, 2)
      : null;

  const warnings: string[] = [];

  const ageInRange = ageDays >= 0 && ageDays <= 1855;

  // 1. BB/U
  let BBU: IndicatorResult = {
    indicator: 'BBU',
    label: 'BB/U',
    zScore: null,
    percentile: null,
    status: null,
    outOfRange: false,
    flagged: false,
  };
  if (input.weightKg != null && input.weightKg > 0) {
    const lms = ageInRange ? lookupLMS(TABLES.wfa[input.sex], ageDays) : null;
    if (!lms) {
      BBU.outOfRange = true;
    } else {
      const z = computeLMSZScore(input.weightKg, lms[0], lms[1], lms[2], true);
      const flagged = z < -6 || z > 5;
      if (flagged) warnings.push(`BB/U (${z.toFixed(2)} SD) di luar batas wajar WHO (-6 s/d +5 SD).`);
      BBU = {
        indicator: 'BBU',
        label: 'BB/U',
        zScore: z,
        percentile: normalCDF(z),
        status: classifyBBU(z),
        outOfRange: false,
        flagged,
      };
    }
  }

  // 2. PB/U or TB/U
  const pbtbuLabel = isUnder24m ? 'PB/U' : 'TB/U';
  let PBTBU: IndicatorResult = {
    indicator: 'PBTBU',
    label: pbtbuLabel,
    zScore: null,
    percentile: null,
    status: null,
    outOfRange: false,
    flagged: false,
  };
  if (adjustedHeightCm != null) {
    const lms = ageInRange ? lookupLMS(TABLES.lhfa[input.sex], ageDays) : null;
    if (!lms) {
      PBTBU.outOfRange = true;
    } else {
      const z = computeLMSZScore(adjustedHeightCm, lms[0], lms[1], lms[2], false);
      const flagged = z < -6 || z > 6;
      if (flagged) warnings.push(`${pbtbuLabel} (${z.toFixed(2)} SD) di luar batas wajar WHO (-6 s/d +6 SD).`);
      PBTBU = {
        indicator: 'PBTBU',
        label: pbtbuLabel,
        zScore: z,
        percentile: normalCDF(z),
        status: classifyPBTBU(z),
        outOfRange: false,
        flagged,
      };
    }
  }

  // 3. BB/PB or BB/TB
  const bbpbtbLabel = isUnder24m ? 'BB/PB' : 'BB/TB';
  let BBPBTB: IndicatorResult = {
    indicator: 'BBPBTB',
    label: bbpbtbLabel,
    zScore: null,
    percentile: null,
    status: null,
    outOfRange: false,
    flagged: false,
  };
  if (input.weightKg != null && input.weightKg > 0 && adjustedHeightCm != null) {
    const table = isUnder24m ? TABLES.wfl[input.sex] : TABLES.wfh[input.sex];
    const lms = ageInRange ? lookupLMS(table, adjustedHeightCm) : null;
    if (!lms) {
      BBPBTB.outOfRange = true;
    } else {
      const z = computeLMSZScore(input.weightKg, lms[0], lms[1], lms[2], true);
      const flagged = z < -5 || z > 5;
      if (flagged) warnings.push(`${bbpbtbLabel} (${z.toFixed(2)} SD) di luar batas wajar WHO (-5 s/d +5 SD).`);
      BBPBTB = {
        indicator: 'BBPBTB',
        label: bbpbtbLabel,
        zScore: z,
        percentile: normalCDF(z),
        status: classifyBBPBTB(z),
        outOfRange: false,
        flagged,
      };
    }
  }

  // 4. LK/U
  let LKU: IndicatorResult = {
    indicator: 'LKU',
    label: 'LK/U',
    zScore: null,
    percentile: null,
    status: null,
    outOfRange: false,
    flagged: false,
  };
  if (input.headCircCm != null && input.headCircCm > 0) {
    const lms = ageInRange ? lookupLMS(TABLES.hcfa[input.sex], ageDays) : null;
    if (!lms) {
      LKU.outOfRange = true;
    } else {
      const z = computeLMSZScore(input.headCircCm, lms[0], lms[1], lms[2], false);
      const flagged = z < -5 || z > 5;
      if (flagged) warnings.push(`LK/U (${z.toFixed(2)} SD) di luar batas wajar WHO (-5 s/d +5 SD).`);
      LKU = {
        indicator: 'LKU',
        label: 'LK/U',
        zScore: z,
        percentile: normalCDF(z),
        status: classifyLKU(z),
        outOfRange: false,
        flagged,
      };
    }
  }

  // 5. IMT/U
  let IMTU: IndicatorResult = {
    indicator: 'IMTU',
    label: 'IMT/U',
    zScore: null,
    percentile: null,
    status: null,
    outOfRange: false,
    flagged: false,
  };
  if (bmi != null) {
    const lms = ageInRange ? lookupLMS(TABLES.bfa[input.sex], ageDays) : null;
    if (!lms) {
      IMTU.outOfRange = true;
    } else {
      const z = computeLMSZScore(bmi, lms[0], lms[1], lms[2], true);
      const flagged = z < -5 || z > 5;
      if (flagged) warnings.push(`IMT/U (${z.toFixed(2)} SD) di luar batas wajar WHO (-5 s/d +5 SD).`);
      IMTU = {
        indicator: 'IMTU',
        label: 'IMT/U',
        zScore: z,
        percentile: normalCDF(z),
        status: classifyIMTU(z),
        outOfRange: false,
        flagged,
      };
    }
  }

  return {
    ageDays,
    ageMonths: months,
    adjustedHeightCm,
    heightAdjustmentNote,
    bmi,
    results: { BBU, PBTBU, BBPBTB, LKU, IMTU },
    plausibilityWarnings: warnings,
  };
}
