import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { analyzeMeasurement } from '../src/lib/who-lms';

const fixturePath = path.resolve(__dirname, 'fixtures/golden-anthro.json');
const skipGolden = process.env.SKIP_GOLDEN === '1';

interface GoldenCase {
  sex: 'M' | 'F';
  age_days: number;
  weight: number;
  lenhei: number;
  measure: 'l' | 'h';
  headc: number;
  zwei: number;
  zlen: number;
  zwfl: number;
  zhc: number;
  zbmi: number;
}

describe.skipIf(skipGolden)('WHO anthro golden tests (tolerance 0.01)', () => {
  it('requires tests/fixtures/golden-anthro.json and matches WHO anthro within 0.01 SD', () => {
    if (!fs.existsSync(fixturePath)) {
      throw new Error(
        `Missing golden fixture: ${fixturePath}. Generate with: Rscript scripts/validate/generate_golden.R > tests/fixtures/golden-anthro.json (or set SKIP_GOLDEN=1 for local dev only).`
      );
    }
    const cases: GoldenCase[] = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
    expect(cases.length).toBeGreaterThanOrEqual(20);
    for (const c of cases) {
      const dob = '2020-01-01';
      const d = new Date(Date.UTC(2020, 0, 1 + c.age_days));
      const date = d.toISOString().slice(0, 10);
      const res = analyzeMeasurement({
        sex: c.sex,
        dob,
        date,
        weightKg: c.weight,
        heightCm: c.lenhei,
        headCircCm: c.headc,
        position: c.measure === 'l' ? 'lying' : 'standing',
      });
      if (c.zwei != null) expect(res.results.BBU.zScore!).toBeCloseTo(c.zwei, 2);
      if (c.zlen != null) expect(res.results.PBTBU.zScore!).toBeCloseTo(c.zlen, 2);
      if (c.zwfl != null) expect(res.results.BBPBTB.zScore!).toBeCloseTo(c.zwfl, 2);
      if (c.zhc != null) expect(res.results.LKU.zScore!).toBeCloseTo(c.zhc, 2);
      if (c.zbmi != null) expect(res.results.IMTU.zScore!).toBeCloseTo(c.zbmi, 2);
    }
  });
});
