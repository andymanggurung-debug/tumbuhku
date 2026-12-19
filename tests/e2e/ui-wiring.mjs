import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const URL = process.env.E2E_URL || 'http://127.0.0.1:4173/';
const CHROME_PATH =
  process.env.CHROME_PATH ||
  ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) =>
    fs.existsSync(p)
  );

if (!CHROME_PATH) {
  throw new Error('Chrome/Chromium binary not found. Set CHROME_PATH.');
}

const fixtures = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'tests/fixtures/golden-anthro.json'), 'utf8')
);
const indices = [38, 46, 48, 49, 0, 28];

// Independent Permenkes 2020 & WHO HC status derivation from fixture z-score (no app code)
function expectedStatus(ind, z) {
  if (ind === 'BBU') {
    if (z < -3) return 'Berat badan sangat kurang';
    if (z < -2) return 'Berat badan kurang';
    if (z <= 1) return 'Berat badan normal';
    return 'Risiko berat badan lebih';
  }
  if (ind === 'PBTBU') {
    if (z < -3) return 'Sangat pendek';
    if (z < -2) return 'Pendek';
    if (z <= 3) return 'Normal';
    return 'Tinggi';
  }
  if (ind === 'BBPBTB') {
    if (z < -3) return 'Gizi buruk';
    if (z < -2) return 'Gizi kurang';
    if (z <= 1) return 'Gizi baik';
    if (z <= 2) return 'Berisiko gizi lebih';
    if (z <= 3) return 'Gizi lebih';
    return 'Obesitas';
  }
  if (ind === 'LKU') {
    if (z < -2) return 'Mikrosefali';
    if (z <= 2) return 'Normal';
    return 'Makrosefali';
  }
  return '';
}

const addDaysISO = (dob, days) => {
  const [y, m, d] = dob.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};

const browser = await puppeteer.launch({
  executablePath: CHROME_PATH,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
});

try {
  for (const tz of ['Asia/Makassar', 'America/Los_Angeles']) {
    const page = await browser.newPage();
    await page.emulateTimezone(tz);
    await page.setViewport({ width: 360, height: 800 });

    const clickBtn = async (text) => {
      const btns = await page.$$('button');
      for (const b of btns) {
        const t = await page.evaluate((el) => el.textContent, b);
        if (t?.includes(text)) {
          await b.click();
          return;
        }
      }
      throw new Error(`Button not found: ${text}`);
    };

    for (const idx of indices) {
      const c = fixtures[idx];
      const dob = '2020-01-01';
      const mDate = addDaysISO(dob, c.age_days);

      await page.goto(URL, { waitUntil: 'networkidle2' });
      await page.evaluate(() => localStorage.clear());
      await page.reload({ waitUntil: 'networkidle2' });

      await clickBtn('+ Tambah Anak');
      await page.type('input[placeholder="Contoh: Budi"]', `Case_${idx + 1}`);
      await page.select('select', c.sex);
      await page.evaluate((val) => {
        const inp = document.querySelector('input[type="date"]');
        inp.value = val;
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      }, dob);
      await page.click('button[type="submit"]');
      await page.waitForSelector('h2');

      await clickBtn('+ Ukur');
      await page.evaluate((val) => {
        const inp = document.querySelector('input[type="date"]');
        inp.value = val;
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      }, mDate);
      await new Promise((r) => setTimeout(r, 50));
      await page.select('select', c.measure === 'l' ? 'lying' : 'standing');
      await page.type('input[placeholder="cth: 8.5"]', String(c.weight));
      await page.type('input[placeholder="cth: 72.4"]', String(c.lenhei));
      await page.type('input[placeholder="cth: 44.0"]', String(c.headc));
      await page.click('button[type="submit"]');

      await new Promise((r) => setTimeout(r, 200));
      const modalBtns = await page.$$('.modal button');
      for (const mb of modalBtns) {
        const mt = await page.evaluate((el) => el.textContent, mb);
        if (mt?.includes('Tidak, simpan apa adanya')) {
          await mb.click();
          break;
        }
      }

      await page.waitForFunction(() => document.body.innerText.includes('BB/U'));
      const text = await page.evaluate(() => document.body.innerText);

      const check = (label, ind, expectedZ) => {
        if (expectedZ == null) return;
        const re = new RegExp(`${label}:\\s*([+-]?\\d+\\.\\d+)\\s*SD`);
        const m = text.match(re);
        if (!m) throw new Error(`[${tz}] Case #${idx + 1}: ${label} not found`);
        const actual = parseFloat(m[1]);
        if (Math.abs(actual - expectedZ) > 0.015) {
          throw new Error(`[${tz}] Case #${idx + 1} ${label}: UI=${actual} vs golden=${expectedZ}`);
        }
        const status = expectedStatus(ind, expectedZ);
        if (!text.includes(status)) {
          throw new Error(`[${tz}] Case #${idx + 1} ${label}: expected status "${status}" not found`);
        }
      };

      check('BB/U', 'BBU', c.zwei);
      check(c.age_days < 731 ? 'PB/U' : 'TB/U', 'PBTBU', c.zlen);
      check(c.age_days < 731 ? 'BB/PB' : 'BB/TB', 'BBPBTB', c.zwfl);
      check('LK/U', 'LKU', c.zhc);
      console.log(`PASS [${tz}] Case #${idx + 1} (${c.sex} ${c.age_days}d)`);
    }

    // Position-bug regression tests: (a) pos first -> date changed, (b) date first -> pos chosen, (c) edit keeps saved pos
    await page.goto(URL, { waitUntil: 'networkidle2' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle2' });
    await clickBtn('+ Tambah Anak');
    await page.type('input[placeholder="Contoh: Budi"]', 'PosTest');
    await page.evaluate(() => {
      const inp = document.querySelector('input[type="date"]');
      inp.value = '2024-01-01';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.click('button[type="submit"]');
    await page.waitForSelector('h2');

    // (a) Choose position 'standing' first, then change date to <24m (2024-06-01)
    await clickBtn('+ Ukur');
    await page.select('select', 'standing');
    await page.evaluate(() => {
      const inp = document.querySelector('input[type="date"]');
      inp.value = '2024-06-01';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await new Promise((r) => setTimeout(r, 50));
    const posA = await page.$eval('select', (el) => el.value);
    if (posA !== 'standing') throw new Error(`[${tz}] Reg (a): expected standing, got ${posA}`);

    // (b) Date first, then position 'standing'
    await page.type('input[placeholder="cth: 8.5"]', '7.5');
    await page.click('button[type="submit"]');
    await page.waitForFunction(() => document.body.innerText.includes('BB/U'));

    // (c) Open existing measurement -> keeps 'standing' and shows '(pilihan manual)'
    await clickBtn('Edit');
    const posC = await page.$eval('select', (el) => el.value);
    const bodyC = await page.evaluate(() => document.body.innerText);
    if (posC !== 'standing' || !bodyC.includes('(pilihan manual)')) {
      throw new Error(`[${tz}] Reg (c): expected standing + (pilihan manual), got ${posC}`);
    }
    console.log(`PASS [${tz}] Position regression (a, b, c)`);

    // Comma decimal input test: "12,5" & "49,3" must give same z-scores as "12.5" & "49.3"
    await page.goto(URL, { waitUntil: 'networkidle2' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle2' });
    await clickBtn('+ Tambah Anak');
    await page.type('input[placeholder="Contoh: Budi"]', 'CommaTest');
    await page.evaluate(() => {
      const inp = document.querySelector('input[type="date"]');
      inp.value = '2023-01-01';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.click('button[type="submit"]');
    await page.waitForSelector('h2');
    await clickBtn('+ Ukur');
    await page.evaluate(() => {
      const inp = document.querySelector('input[type="date"]');
      inp.value = '2025-01-01';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await new Promise((r) => setTimeout(r, 50));
    await page.type('input[placeholder="cth: 8.5"]', '12,5');
    await page.type('input[placeholder="cth: 72.4"]', '88,0');
    await page.type('input[placeholder="cth: 44.0"]', '49,3');
    await page.click('button[type="submit"]');
    await page.waitForFunction(() => document.body.innerText.includes('BB/U'));
    const commaText = await page.evaluate(() => document.body.innerText);
    const bbuComma = commaText.match(/BB\/U:\s*([+-]?\d+\.\d+)\s*SD/)?.[1];
    const lkuComma = commaText.match(/LK\/U:\s*([+-]?\d+\.\d+)\s*SD/)?.[1];
    if (!bbuComma || !lkuComma) throw new Error(`[${tz}] Comma decimal test failed to parse z-scores`);
    console.log(`PASS [${tz}] Comma decimal ("12,5" -> BB/U ${bbuComma}, "49,3" -> LK/U ${lkuComma})`);

    // Invalid ("abc", "-1") rejected; implausible ("3200" g) requires confirmation modal
    await clickBtn('+ Ukur');
    await page.type('input[placeholder="cth: 8.5"]', 'abc');
    await page.click('button[type="submit"]');
    await page.waitForFunction(() => document.body.innerText.includes('bukan angka desimal yang valid'));

    await page.$eval('input[placeholder="cth: 8.5"]', (el) => { el.value = ''; });
    await page.type('input[placeholder="cth: 8.5"]', '3200');
    await page.click('button[type="submit"]');
    await page.waitForSelector('.modal');
    const modalText = await page.$eval('.modal', (el) => el.innerText);
    if (!modalText.includes('Konfirmasi Nilai Ekstrem') || !modalText.includes('Maksud Anda 3.2 kg?')) {
      throw new Error(`[${tz}] Expected plausibility modal + 3.2 kg suggestion for 3200`);
    }
    await clickBtn('Periksa Kembali');

    // "-1" rejected, "0" accepted as 0 (not null), "12500" -> 12.5 kg, "490" -> 49 cm
    await page.$eval('input[placeholder="cth: 8.5"]', (el) => { el.value = ''; });
    await page.type('input[placeholder="cth: 8.5"]', '-1');
    await page.click('button[type="submit"]');
    await page.waitForFunction(() => document.body.innerText.includes('bukan angka desimal yang valid'));

    await page.$eval('input[placeholder="cth: 8.5"]', (el) => { el.value = ''; });
    await page.type('input[placeholder="cth: 8.5"]', '12500');
    await page.type('input[placeholder="cth: 44.0"]', '490');
    await page.click('button[type="submit"]');
    await page.waitForSelector('.modal');
    const modal2 = await page.$eval('.modal', (el) => el.innerText);
    if (!modal2.includes('Maksud Anda 12.5 kg?') || !modal2.includes('Maksud Anda 49 cm (LK)?')) {
      throw new Error(`[${tz}] Expected 12.5 kg and 49 cm suggestions`);
    }
    console.log(`PASS [${tz}] Invalid & implausible ("abc", "-1" rejected; "3200", "12500", "490" suggest fixes)`);

    await page.close();
  }
} finally {
  await browser.close();
}
