import { describe, it, expect } from 'vitest';
import { parseDecimalInput } from '../src/lib/parse-decimal';
import {
  ageInDays,
  adjustLengthHeight,
  computeLMSZScore,
  normalCDF,
  analyzeMeasurement,
} from '../src/lib/who-lms';
import {
  classifyBBU,
  classifyPBTBU,
  classifyBBPBTB,
  classifyIMTU,
  classifyLKU,
} from '../src/config/permenkes2020';

describe('ageInDays', () => {
  it('computes completed days accurately across leap years', () => {
    expect(ageInDays('2024-02-28', '2024-03-01')).toBe(2);
    expect(ageInDays('2023-02-28', '2023-03-01')).toBe(1);
    expect(ageInDays('2024-01-01', '2024-01-01')).toBe(0);
  });
});

describe('adjustLengthHeight', () => {
  it('adds 0.7 cm when < 24 months measured standing', () => {
    const res = adjustLengthHeight(80.0, 730, 'standing');
    expect(res.adjusted).toBe(true);
    expect(res.value).toBe(80.7);
  });

  it('subtracts 0.7 cm when >= 24 months measured lying', () => {
    const res = adjustLengthHeight(90.0, 731, 'lying');
    expect(res.adjusted).toBe(true);
    expect(res.value).toBe(89.3);
  });

  it('does not adjust when position matches age group', () => {
    expect(adjustLengthHeight(70.0, 365, 'lying').adjusted).toBe(false);
    expect(adjustLengthHeight(95.0, 1000, 'standing').adjusted).toBe(false);
  });
});

describe('computeLMSZScore', () => {
  it('computes z = 0 when X === M', () => {
    expect(computeLMSZScore(10, 0.2, 10, 0.1, true)).toBeCloseTo(0, 6);
    expect(computeLMSZScore(10, 0, 10, 0.1, false)).toBeCloseTo(0, 6);
  });

  it('applies WHO SD2/SD3 extrapolation for |z| > 3 when enabled', () => {
    const L = -0.2;
    const M = 10;
    const S = 0.1;
    const rawZ = computeLMSZScore(16, L, M, S, false);
    const adjZ = computeLMSZScore(16, L, M, S, true);
    expect(rawZ).toBeGreaterThan(3);
    expect(adjZ).not.toBeCloseTo(rawZ, 2);
  });
});

describe('normalCDF', () => {
  it('returns 50% at z = 0 and ~97.72% at z = 2', () => {
    expect(normalCDF(0)).toBeCloseTo(50, 2);
    expect(normalCDF(2)).toBeCloseTo(97.72, 1);
    expect(normalCDF(-2)).toBeCloseTo(2.28, 1);
  });
});

describe('Permenkes RI No. 2 Tahun 2020 boundaries', () => {
  it('classifies BB/U boundaries', () => {
    expect(classifyBBU(-3.01).label).toBe('Berat badan sangat kurang');
    expect(classifyBBU(-3).label).toBe('Berat badan kurang');
    expect(classifyBBU(-2).label).toBe('Berat badan normal');
    expect(classifyBBU(1).label).toBe('Berat badan normal');
    expect(classifyBBU(1.01).label).toBe('Risiko berat badan lebih');
  });

  it('classifies PB/U-TB/U boundaries', () => {
    expect(classifyPBTBU(-3.01).label).toBe('Sangat pendek');
    expect(classifyPBTBU(-3).label).toBe('Pendek');
    expect(classifyPBTBU(-2).label).toBe('Normal');
    expect(classifyPBTBU(3).label).toBe('Normal');
    expect(classifyPBTBU(3.01).label).toBe('Tinggi');
  });

  it('classifies BB/PB-BB/TB & IMT/U boundaries', () => {
    expect(classifyBBPBTB(-3.01).label).toBe('Gizi buruk');
    expect(classifyBBPBTB(-3).label).toBe('Gizi kurang');
    expect(classifyBBPBTB(-2).label).toBe('Gizi baik');
    expect(classifyBBPBTB(1).label).toBe('Gizi baik');
    expect(classifyBBPBTB(1.01).label).toBe('Berisiko gizi lebih');
    expect(classifyBBPBTB(2).label).toBe('Berisiko gizi lebih');
    expect(classifyBBPBTB(2.01).label).toBe('Gizi lebih');
    expect(classifyBBPBTB(3).label).toBe('Gizi lebih');
    expect(classifyBBPBTB(3.01).label).toBe('Obesitas');
    expect(classifyIMTU(3.01).label).toBe('Obesitas');
  });

  it('classifies LK/U using WHO convention (non-Permenkes)', () => {
    expect(classifyLKU(-2.01).label).toBe('Mikrosefali');
    expect(classifyLKU(-2.01).source).toBe('who-hc');
    expect(classifyLKU(0).label).toBe('Normal');
    expect(classifyLKU(2.01).label).toBe('Makrosefali');
  });
});

describe('analyzeMeasurement integration', () => {
  it('flags out-of-range height for BB/PB and biologically implausible values', () => {
    const out = analyzeMeasurement({
      sex: 'M',
      dob: '2024-01-01',
      date: '2024-07-01',
      weightKg: 25, // implausible for 6 months
      heightCm: 40, // < 45 cm WHO range
      position: 'lying',
    });
    expect(out.results.BBPBTB.outOfRange).toBe(true);
    expect(out.results.BBPBTB.zScore).toBeNull();
    expect(out.results.BBU.flagged).toBe(true);
    expect(out.plausibilityWarnings.length).toBeGreaterThan(0);
  });
});

describe('Permenkes 2/2020 exact boundary values (-3, -2, +1, +2, +3 SD)', () => {
  it('classifies exact boundaries', () => {
    expect(classifyBBU(-3).label).toBe('Berat badan kurang');
    expect(classifyBBU(-2).label).toBe('Berat badan normal');
    expect(classifyBBU(1).label).toBe('Berat badan normal');

    expect(classifyPBTBU(-3).label).toBe('Pendek');
    expect(classifyPBTBU(-2).label).toBe('Normal');
    expect(classifyPBTBU(3).label).toBe('Normal');

    expect(classifyBBPBTB(-3).label).toBe('Gizi kurang');
    expect(classifyBBPBTB(-2).label).toBe('Gizi baik');
    expect(classifyBBPBTB(1).label).toBe('Gizi baik');
    expect(classifyBBPBTB(2).label).toBe('Berisiko gizi lebih');
    expect(classifyBBPBTB(3).label).toBe('Gizi lebih');

    expect(classifyIMTU(-3).label).toBe('Gizi kurang');
    expect(classifyIMTU(-2).label).toBe('Gizi baik');
    expect(classifyIMTU(1).label).toBe('Gizi baik');
    expect(classifyIMTU(2).label).toBe('Berisiko gizi lebih');
    expect(classifyIMTU(3).label).toBe('Gizi lebih');
  });
});

describe('BB/U and TB/U label hygiene', () => {
  it('never contains the word "gizi" in BB/U or PB/U-TB/U labels', () => {
    for (let z = -5; z <= 5; z += 0.5) {
      expect(classifyBBU(z).label.toLowerCase()).not.toContain('gizi');
      expect(classifyPBTBU(z).label.toLowerCase()).not.toContain('gizi');
    }
  });
});

describe('ageInDays edge cases (date-only UTC arithmetic)', () => {
  it('handles leap day, end-of-month, 729/730/731 boundary, and rejects measureDate < DOB', () => {
    expect(ageInDays('2024-02-29', '2025-02-28')).toBe(365);
    expect(ageInDays('2024-02-29', '2025-03-01')).toBe(366);
    expect(ageInDays('2024-01-31', '2024-02-29')).toBe(29);
    expect(ageInDays('2023-01-31', '2023-02-28')).toBe(28);
    expect(ageInDays('2020-01-01', '2021-12-30')).toBe(729);
    expect(ageInDays('2020-01-01', '2021-12-31')).toBe(730);
    expect(ageInDays('2020-01-01', '2022-01-01')).toBe(731);
    expect(() => ageInDays('2024-05-10', '2024-05-09')).toThrow();
  });
});

describe('parseDecimalInput (comma & dot support)', () => {
  it('accepts comma and dot, and rejects ambiguous/invalid inputs without coercing', () => {
    expect(parseDecimalInput('12,5')).toEqual({ ok: true, value: 12.5 });
    expect(parseDecimalInput('12.5')).toEqual({ ok: true, value: 12.5 });
    expect(parseDecimalInput('  ')).toEqual({ ok: true, value: null });
    expect(parseDecimalInput('1.234,5').ok).toBe(false);
    expect(parseDecimalInput('12,3,4').ok).toBe(false);
    expect(parseDecimalInput('abc').ok).toBe(false);
    expect(parseDecimalInput('-5').ok).toBe(false);
  });
});

describe('grams/mm typo & invalid input handling', () => {
  it('parses 3200, 12500, 3,2, 12,5, 0, 490 and rejects -1, abc', () => {
    expect(parseDecimalInput('3200')).toEqual({ ok: true, value: 3200 });
    expect(parseDecimalInput('12500')).toEqual({ ok: true, value: 12500 });
    expect(parseDecimalInput('3,2')).toEqual({ ok: true, value: 3.2 });
    expect(parseDecimalInput('12,5')).toEqual({ ok: true, value: 12.5 });
    expect(parseDecimalInput('0')).toEqual({ ok: true, value: 0 });
    expect(parseDecimalInput('490')).toEqual({ ok: true, value: 490 });
    expect(parseDecimalInput('').ok).toBe(true);
    expect(parseDecimalInput('-1').ok).toBe(false);
    expect(parseDecimalInput('abc').ok).toBe(false);
  });

  it('flags 3200 kg, 12500 kg, 490 cm length, and 490 cm HC as implausible', () => {
    const w1 = analyzeMeasurement({ sex: 'M', dob: '2024-01-01', date: '2024-06-01', weightKg: 3200, position: 'lying' });
    expect(w1.results.BBU.flagged).toBe(true);
    expect(w1.plausibilityWarnings.length).toBeGreaterThan(0);

    const w2 = analyzeMeasurement({ sex: 'F', dob: '2024-01-01', date: '2024-06-01', weightKg: 12500, position: 'lying' });
    expect(w2.results.BBU.flagged).toBe(true);
    expect(w2.plausibilityWarnings.length).toBeGreaterThan(0);

    const h1 = analyzeMeasurement({ sex: 'M', dob: '2024-01-01', date: '2024-06-01', heightCm: 490, position: 'lying' });
    expect(h1.results.PBTBU.flagged).toBe(true);
    expect(h1.plausibilityWarnings.length).toBeGreaterThan(0);

    const hc1 = analyzeMeasurement({ sex: 'F', dob: '2024-01-01', date: '2024-06-01', headCircCm: 490, position: 'lying' });
    expect(hc1.results.LKU.flagged).toBe(true);
    expect(hc1.plausibilityWarnings.length).toBeGreaterThan(0);
  });
});
