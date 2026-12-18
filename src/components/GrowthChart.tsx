import { useEffect, useRef, useState } from 'preact/hooks';
import Chart from 'chart.js/auto';
import {
  getTable,
  valueAtZ,
  ageInDays,
  adjustLengthHeight,
  type Sex,
} from '../lib/who-lms';
import type { ChildProfile, MeasurementEntry } from '../lib/storage';

export type ChartIndicator = 'BBU' | 'PBTBU' | 'BBPBTB' | 'LKU' | 'IMTU';

const SD_CURVES = [
  { z: -3, label: '-3 SD', color: '#dc2626', dash: [4, 4] },
  { z: -2, label: '-2 SD', color: '#d97706', dash: [4, 4] },
  { z: -1, label: '-1 SD', color: '#65a30d', dash: [2, 2] },
  { z: 0, label: 'Median (0 SD)', color: '#16a34a', dash: [] },
  { z: 1, label: '+1 SD', color: '#65a30d', dash: [2, 2] },
  { z: 2, label: '+2 SD', color: '#d97706', dash: [4, 4] },
  { z: 3, label: '+3 SD', color: '#dc2626', dash: [4, 4] },
];

const PCT_CURVES = [
  { z: -1.8808, label: 'P3', color: '#dc2626', dash: [4, 4] },
  { z: -1.0364, label: 'P15', color: '#d97706', dash: [4, 4] },
  { z: 0, label: 'P50', color: '#16a34a', dash: [] },
  { z: 1.0364, label: 'P85', color: '#d97706', dash: [4, 4] },
  { z: 1.8808, label: 'P97', color: '#dc2626', dash: [4, 4] },
];

const CHILD_COLORS = ['#2563eb', '#9333ea', '#0891b2', '#db2777', '#ea580c'];

interface Props {
  primaryChild: ChildProfile;
  allChildren: ChildProfile[];
  measurementsByChild: Record<string, MeasurementEntry[]>;
}

export function GrowthChart({ primaryChild, allChildren, measurementsByChild }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);
  const [indicator, setIndicator] = useState<ChartIndicator>('BBU');
  const [mode, setMode] = useState<'sd' | 'pct'>('sd');
  const [overlayIds, setOverlayIds] = useState<string[]>([primaryChild.id]);

  useEffect(() => {
    if (!overlayIds.includes(primaryChild.id)) {
      setOverlayIds([primaryChild.id]);
    }
  }, [primaryChild.id]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const sex: Sex = primaryChild.sex;
    const tableKey =
      indicator === 'BBU'
        ? 'wfa'
        : indicator === 'PBTBU'
        ? 'lhfa'
        : indicator === 'LKU'
        ? 'hcfa'
        : indicator === 'IMTU'
        ? 'bfa'
        : 'wfl';

    const table = getTable(tableKey, sex);
    const curves = mode === 'sd' ? SD_CURVES : PCT_CURVES;

    // Sample reference curve points for smooth rendering
    const xKeys: number[] = [];
    if (tableKey === 'wfl') {
      for (let k = 45; k <= 110; k += 1) xKeys.push(k);
    } else {
      for (let d = 0; d <= 1856; d += 30) xKeys.push(d);
      xKeys.push(1856);
    }

    const datasets: any[] = curves.map((c) => ({
      label: c.label,
      data: xKeys.map((k) => ({
        x: tableKey === 'wfl' ? k : Math.round((k / 30.4375) * 10) / 10,
        y: valueAtZ(table, k, c.z),
      })),
      borderColor: c.color,
      borderWidth: c.z === 0 ? 2 : 1.2,
      borderDash: c.dash,
      pointRadius: 0,
      fill: false,
      tension: 0.25,
    }));

    overlayIds.forEach((cid, idx) => {
      const child = allChildren.find((c) => c.id === cid);
      if (!child) return;
      const entries = (measurementsByChild[cid] || []).slice().sort((a, b) => a.date.localeCompare(b.date));
      const pts: { x: number; y: number }[] = [];

      for (const e of entries) {
        const days = ageInDays(child.dob, e.date);
        const months = Math.round((days / 30.4375) * 10) / 10;
        const adjH =
          e.heightCm != null ? adjustLengthHeight(e.heightCm, days, e.position).value : null;

        if (indicator === 'BBU' && e.weightKg != null) {
          pts.push({ x: months, y: e.weightKg });
        } else if (indicator === 'PBTBU' && adjH != null) {
          pts.push({ x: months, y: adjH });
        } else if (indicator === 'LKU' && e.headCircCm != null) {
          pts.push({ x: months, y: e.headCircCm });
        } else if (indicator === 'IMTU' && e.weightKg != null && adjH != null) {
          pts.push({ x: months, y: e.weightKg / Math.pow(adjH / 100, 2) });
        } else if (indicator === 'BBPBTB' && e.weightKg != null && adjH != null) {
          pts.push({ x: adjH, y: e.weightKg });
        }
      }

      const color = CHILD_COLORS[idx % CHILD_COLORS.length];
      datasets.push({
        label: child.name,
        data: pts,
        borderColor: color,
        backgroundColor: color,
        borderWidth: 2.5,
        pointRadius: 5,
        pointHoverRadius: 7,
        fill: false,
        tension: 0.1,
      });
    });

    chartRef.current = new Chart(canvas, {
      type: 'line',
      data: { datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'nearest', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: { boxWidth: 14, font: { size: 11 } },
          },
        },
        scales: {
          x: {
            type: 'linear',
            title: {
              display: true,
              text: indicator === 'BBPBTB' ? 'Panjang/Tinggi Badan (cm)' : 'Usia (bulan)',
            },
          },
          y: {
            title: {
              display: true,
              text:
                indicator === 'BBU' || indicator === 'BBPBTB'
                  ? 'Berat Badan (kg)'
                  : indicator === 'IMTU'
                  ? 'IMT (kg/m²)'
                  : 'Sentimeter (cm)',
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
    };
  }, [primaryChild, allChildren, measurementsByChild, indicator, mode, overlayIds]);

  const toggleOverlay = (id: string) => {
    setOverlayIds((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]
    );
  };

  return (
    <div class="card">
      <div class="row wrap gap-sm" style={{ marginBottom: '0.75rem' }}>
        <select
          value={indicator}
          onChange={(e) => setIndicator((e.target as HTMLSelectElement).value as ChartIndicator)}
          aria-label="Pilih indikator grafik"
        >
          <option value="BBU">BB/U (Berat/Usia)</option>
          <option value="PBTBU">PB/U atau TB/U</option>
          <option value="BBPBTB">BB/PB (Berat/Panjang)</option>
          <option value="LKU">LK/U (Lingkar Kepala)</option>
          <option value="IMTU">IMT/U (BMI/Usia)</option>
        </select>

        <button
          type="button"
          class="btn-secondary"
          onClick={() => setMode(mode === 'sd' ? 'pct' : 'sd')}
        >
          {mode === 'sd' ? 'Kurva: SD (-3..+3)' : 'Kurva: Persentil (3..97)'}
        </button>
      </div>

      {allChildren.length > 1 && (
        <div class="row wrap gap-xs" style={{ marginBottom: '0.75rem' }}>
          <span class="muted" style={{ fontSize: '0.8rem' }}>Tampilkan anak:</span>
          {allChildren.map((c) => (
            <label key={c.id} class="chip-check">
              <input
                type="checkbox"
                checked={overlayIds.includes(c.id)}
                onChange={() => toggleOverlay(c.id)}
              />
              {c.name}
            </label>
          ))}
        </div>
      )}

      <div style={{ height: '320px', position: 'relative' }}>
        <canvas ref={canvasRef} />
      </div>
    </div>
  );
}
