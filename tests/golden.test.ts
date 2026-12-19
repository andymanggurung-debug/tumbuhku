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
  zwei: number | null;
  zlen: number | null;
  zwfl: number | null;
  zhc: number | null;
  zbmi: number | null;
}

const cases: GoldenCase[] =
  !skipGolden && fs.existsSync(fixturePath) ? JSON.parse(fs.readFileSync(fixturePath, 'utf8')) : [];

describe.skipIf(skipGolden)('WHO anthro golden tests (tolerance 0.01)', () => {
  it(`loads golden fixture (${cases.length} cases)`, () => {
    if (!fs.existsSync(fixturePath)) {
      throw new Error(`Missing golden fixture: ${fixturePath}`);
    }
    expect(cases.length).toBeGreaterThanOrEqual(50);
  });

  it.each(
    cases.map((c, idx) => ({
      ...c,
      label: `#${idx + 1} ${c.sex} ${c.age_days}d w=${c.weight} h=${c.lenhei}(${c.measure}) hc=${c.headc}`,
    }))
  )('$label', (c) => {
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

    if (c.zwei == null) expect(res.results.BBU.zScore).toBeNull();
    else expect(res.results.BBU.zScore!).toBeCloseTo(c.zwei, 2);

    if (c.zlen == null) expect(res.results.PBTBU.zScore).toBeNull();
    else expect(res.results.PBTBU.zScore!).toBeCloseTo(c.zlen, 2);

    if (c.zwfl == null) expect(res.results.BBPBTB.zScore).toBeNull();
    else expect(res.results.BBPBTB.zScore!).toBeCloseTo(c.zwfl, 2);

    if (c.zhc == null) expect(res.results.LKU.zScore).toBeNull();
    else expect(res.results.LKU.zScore!).toBeCloseTo(c.zhc, 2);

    if (c.zbmi == null) expect(res.results.IMTU.zScore).toBeNull();
    else expect(res.results.IMTU.zScore!).toBeCloseTo(c.zbmi, 2);
  });
});
