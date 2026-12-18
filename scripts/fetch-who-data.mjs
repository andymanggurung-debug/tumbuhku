#!/usr/bin/env node
/**
 * Downloads official WHO Child Growth Standards expanded z-score tables (.xlsx)
 * and converts them into compact JSON LMS tables in src/data/.
 *
 * Source: https://www.who.int/tools/child-growth-standards/standards
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import XLSX from 'xlsx';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(ROOT, '.cache', 'who');
const OUT_DIR = path.join(ROOT, 'src', 'data');

const TABLES = [
  {
    id: 'wfa_boys',
    url: 'https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/weight-for-age/expanded-tables/wfa-boys-zscore-expanded-tables.xlsx',
    keyCol: 'Day',
    step: 1,
  },
  {
    id: 'wfa_girls',
    url: 'https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/weight-for-age/expanded-tables/wfa-girls-zscore-expanded-tables.xlsx',
    keyCol: 'Day',
    step: 1,
  },
  {
    id: 'lhfa_boys',
    url: 'https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/length-height-for-age/expandable-tables/lhfa-boys-zscore-expanded-tables.xlsx',
    keyCol: 'Day',
    step: 1,
  },
  {
    id: 'lhfa_girls',
    url: 'https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/length-height-for-age/expandable-tables/lhfa-girls-zscore-expanded-tables.xlsx',
    keyCol: 'Day',
    step: 1,
  },
  {
    id: 'hcfa_boys',
    url: 'https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/head-circumference-for-age/expanded-tables/hcfa-boys-zscore-expanded-tables.xlsx',
    keyCol: 'Day',
    step: 1,
  },
  {
    id: 'hcfa_girls',
    url: 'https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/head-circumference-for-age/expanded-tables/hcfa-girls-zscore-expanded-tables.xlsx',
    keyCol: 'Day',
    step: 1,
  },
  {
    id: 'wfl_boys',
    url: 'https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/weight-for-length-height/expanded-tables/wfl-boys-zscore-expanded-table.xlsx',
    keyCol: 'Length',
    step: 0.1,
  },
  {
    id: 'wfl_girls',
    url: 'https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/weight-for-length-height/expanded-tables/wfl-girls-zscore-expanded-table.xlsx',
    keyCol: 'Length',
    step: 0.1,
  },
  {
    id: 'wfh_boys',
    url: 'https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/weight-for-length-height/expanded-tables/wfh-boys-zscore-expanded-tables.xlsx',
    keyCol: 'Height',
    step: 0.1,
  },
  {
    id: 'wfh_girls',
    url: 'https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/weight-for-length-height/expanded-tables/wfh-girls-zscore-expanded-tables.xlsx',
    keyCol: 'Height',
    step: 0.1,
  },
  {
    id: 'bfa_boys',
    url: 'https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/body-mass-index-for-age/expanded-tables/bfa-boys-zscore-expanded-tables.xlsx',
    keyCol: 'Day',
    step: 1,
  },
  {
    id: 'bfa_girls',
    url: 'https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/body-mass-index-for-age/expanded-tables/bfa-girls-zscore-expanded-tables.xlsx',
    keyCol: 'Day',
    step: 1,
  },
];

fs.mkdirSync(CACHE_DIR, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

async function downloadFile(url, dest) {
  if (fs.existsSync(dest)) return;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buf);
}

for (const t of TABLES) {
  const xlsxPath = path.join(CACHE_DIR, `${t.id}.xlsx`);
  process.stdout.write(`Fetching ${t.id}... `);
  await downloadFile(t.url, xlsxPath);
  const wb = XLSX.read(fs.readFileSync(xlsxPath));
  const ws = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json(ws);
  if (!raw.length) throw new Error(`Empty sheet for ${t.id}`);

  const start = Number(raw[0][t.keyCol]);
  const rows = raw.map((r) => [Number(r.L), Number(r.M), Number(r.S)]);

  const outPath = path.join(OUT_DIR, `${t.id}.json`);
  fs.writeFileSync(outPath, JSON.stringify({ start, step: t.step, rows }));
  console.log(`${rows.length} rows (start=${start}, step=${t.step})`);
}
