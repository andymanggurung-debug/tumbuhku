# Changelog

## v0.1.0-beta (2026-12-19)
- Telegram Mini App (Preact + Vite) dengan penyimpanan `Telegram.WebApp.CloudStorage` (UTF-8 chunking + checksum manifest) dan fallback `localStorage`.
- Kalkulator z-score WHO Child Growth Standards (BB/U, PB/U-TB/U, BB/PB-BB/TB, LK/U, IMT/U) + klasifikasi Permenkes RI No. 2 Tahun 2020.
- Grafik pertumbuhan WHO interaktif (`-3..+3 SD` & persentil), kecepatan tumbuh, ekspor JSON/CSV, dan layar **Tentang**.
- Bot `grammY` (`/start`, `/privasi`, `/bantuan`, menu button Mini App) di `server-rama` dengan systemd hardening.
- Validasi 56 kasus golden test WHO `anthro` (toleransi `0.01` SD), 80 unit tests, dan 14 E2E UI tests (`Asia/Makassar` & `America/Los_Angeles`).
