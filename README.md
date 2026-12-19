# TumbuhKu

Aplikasi web progresif (PWA) **offline-first** dan **open-source** untuk memantau pertumbuhan anak usia 0–60 bulan menggunakan **WHO Child Growth Standards** dan klasifikasi **Permenkes RI No. 2 Tahun 2020**.

Seluruh data tersimpan lokal di perangkat (IndexedDB). Tanpa server, tanpa akun, tanpa pelacakan/analitik.

## Cara Instal di Android (Chrome)
1. Buka situs TumbuhKu di **Google Chrome** Android.
2. Ketuk menu titik tiga (`⋮`) di pojok kanan atas.
3. Pilih **Tambahkan ke layar utama** (*Add to Home screen*) → **Instal**.
4. Aplikasi siap digunakan sepenuhnya secara offline.

## Cadangkan & Pulihkan Data
- **Ekspor JSON**: Di halaman utama, ketuk **Ekspor JSON** untuk mengunduh seluruh profil anak dan catatan pengukuran.
- **Impor JSON**: Ketuk **Impor JSON** dan pilih file backup untuk memulihkan data (akan menggantikan data yang ada saat ini).
- **Ekspor CSV & Cetak PDF**: Di halaman detail anak, gunakan tombol **CSV** atau **Cetak/PDF** (*Save as PDF* di dialog cetak browser).

## Sumber Data & Lisensi
Tabel LMS resmi WHO diunduh dan dikonversi oleh `scripts/fetch-who-data.mjs` dari [WHO Child Growth Standards](https://www.who.int/tools/child-growth-standards/standards):
- Weight-for-age (`wfa-boys/girls-zscore-expanded-tables.xlsx`)
- Length/height-for-age (`lhfa-boys/girls-zscore-expanded-tables.xlsx`)
- Head circumference-for-age (`hcfa-boys/girls-zscore-expanded-tables.xlsx`)
- Weight-for-length & Weight-for-height (`wfl/wfh-boys/girls-zscore-expanded-table(s).xlsx`)
- BMI-for-age (`bfa-boys/girls-zscore-expanded-tables.xlsx`)

Klasifikasi status gizi mengacu pada **Peraturan Menteri Kesehatan RI Nomor 2 Tahun 2020** tentang Standar Antropometri Anak (0–60 bulan), kecuali **LK/U** yang menggunakan konvensi WHO (`< -2 SD` mikrosefali, `> +2 SD` makrosefali).

Kode sumber aplikasi berlisensi **MIT** (`LICENSE`). Data standar WHO merupakan hak cipta WHO dan digunakan untuk tujuan edukasi/skrining kesehatan non-komersial.

## Keterbatasan
- Alat bantu skrining, **bukan diagnosis medis**. Konsultasikan hasil dengan dokter anak atau tenaga kesehatan.
- Mendukung rentang usia **0–60 bulan** (0–1856 hari).
- Validasi golden test terhadap paket R `anthro` tersedia di `scripts/validate/generate_golden.R` (jalankan di lingkungan yang memiliki R + paket `anthro`).

## Pengembangan Lokal
```bash
npm install
npm test
npm run build
```

## Tentang & Atribusi
- **Versi**: `0.1.0`
- **Data Referensi**: [WHO Child Growth Standards](https://www.who.int/tools/child-growth-standards/standards) (hak cipta WHO, digunakan untuk skrining kesehatan non-komersial).
- **Validasi**: Paket R resmi WHO `anthro` (`scripts/validate/generate_golden.R`, toleransi `0.01` SD).
- **Klasifikasi Status Gizi**: Peraturan Menteri Kesehatan RI Nomor 2 Tahun 2020 tentang Standar Antropometri Anak (0–60 bulan).
- **Disclaimer**: Alat bantu skrining, bukan diagnosis medis.
