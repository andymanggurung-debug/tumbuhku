# Panduan Uji Beta — TumbuhKu (`v0.1.0-beta`)

Terima kasih sudah ikut menguji **TumbuhKu** (status: **BETA — hasil belum divalidasi penuh oleh tenaga medis**).

> **Privasi Data Anda:** Data pengukuran yang Anda masukkan tersimpan di akun Telegram Anda sendiri (`Telegram CloudStorage`), bukan di server kami. Saat mengirim screenshot atau laporan feedback, **wajib gunakan nama samaran (pseudonim) dan tanggal lahir yang digeser, atau potong (crop) nama & tanggal lahir**—jangan pernah mengirim data identitas asli anak.

## 1. Cara Membuka Aplikasi
1. Buka Telegram di HP Anda, cari bot **TumbuhKu** lalu kirim `/start`.
2. Ketuk tombol **Buka TumbuhKu** (atau tombol menu di pojok kiri bawah).
3. Pastikan banner **BETA** tampil di bagian atas.

## 2. Skenario yang Perlu Dicoba
1. **Tambah Profil Anak**: masukkan nama, jenis kelamin, dan tanggal lahir (0–60 bulan).
2. **Catat Pengukuran**: masukkan berat badan (kg), panjang/tinggi badan (cm), dan lingkar kepala (cm). Coba ubah posisi ukur (*Telentang* vs *Berdiri*) dan perhatikan penyesuaian `±0.7 cm` bila berbeda dari standar usia.
3. **Grafik & Kecepatan Tumbuh**: buka tab **Grafik WHO** (coba ganti SD ↔ Persentil) dan **Kecepatan Tumbuh**.
4. **Ekspor & Hapus**: coba **Ekspor JSON** / **CSV**, lalu coba hapus profil anak dan pastikan konfirmasi muncul.
5. **Layar Tentang**: ketuk **Tentang** di pojok kanan atas dan catat versi + commit SHA yang tampil.

## 3. Cross-Check Hasil
Pilih 1 pengukuran, lalu bandingkan z-score `BB/U`, `PB/U` atau `TB/U`, `BB/PB` atau `BB/TB`, dan `LK/U` dengan **WHO Anthro** / **AnthroCharts**. Perbedaan wajar maksimal `±0.01 SD`.

## 4. Yang Perlu Di-screenshot
- Halaman hasil pengukuran (terlihat z-score, persentil, dan chip status).
- Tab **Grafik WHO**.
- Modal **Tentang** (terlihat versi & commit SHA).

---

## Template Laporan Feedback
Salin dan isi template berikut saat mengirim laporan:

```text
Perangkat & OS      : (contoh: Samsung A54, Android 14)
Versi Telegram      : (contoh: Telegram Android 11.x)
Versi / SHA App     : (lihat di menu Tentang)
Langkah yang dicoba :
Hasil yang diharapkan:
Hasil yang terjadi  :
Screenshot terlampir: (Ya / Tidak — pastikan nama & tanggal lahir asli sudah disamarkan/di-crop)
```
