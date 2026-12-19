# Panduan Uji Beta — TumbuhKu (`v0.1.0-beta`)

> **Penting:** Selama beta, jangan jadikan hasil ini dasar keputusan kesehatan anak. Konsultasikan dengan tenaga kesehatan.

> **Privasi Data Anda:** Data pengukuran yang Anda masukkan tersimpan di akun Telegram Anda sendiri (`Telegram CloudStorage`), bukan di server kami. Saat mengirim screenshot atau laporan feedback, **wajib gunakan nama samaran (pseudonim) dan tanggal lahir yang digeser, atau potong (crop) nama & tanggal lahir**—jangan pernah mengirim data identitas asli anak.

## 1. Cara Membuka Aplikasi
1. Buka Telegram di HP Anda, cari bot **TumbuhKu** lalu kirim `/start`.
2. Ketuk tombol **Buka TumbuhKu** (atau tombol menu di pojok kiri bawah).
3. Pastikan banner **BETA** tampil di bagian atas.

## 2. Skenario yang Perlu Dicoba
1. **Tambah Profil Anak**: masukkan nama (coba juga nama dengan emoji & aksen, misal `👶🏻 Åsa-Élodie`), jenis kelamin, dan tanggal lahir (0–60 bulan). Coba tambah **2 anak atau lebih** dalam satu akun.
2. **Catat Pengukuran & Desimal Koma**: masukkan berat badan (kg), panjang/tinggi badan (cm), dan lingkar kepala (cm) menggunakan **koma** (contoh: `12,5` dan `49,3`). Coba ubah posisi ukur (*Telentang* vs *Berdiri*) dan perhatikan penyesuaian `±0.7 cm` bila berbeda dari standar usia.
3. **Nilai di Luar Rentang**: coba panjang `130 cm` atau usia `> 60 bulan` dan pastikan peringatan tampil.
4. **Grafik & Kecepatan Tumbuh**: buka tab **Grafik WHO** (coba ganti SD ↔ Persentil) dan **Kecepatan Tumbuh**.
5. **Ekspor & Hapus**: coba **Ekspor JSON** / **CSV**, lalu coba hapus profil anak dan pastikan konfirmasi muncul.
6. **Sinkronisasi & Tutup Ulang**: tutup Telegram sepenuhnya lalu buka kembali; buka juga di perangkat kedua atau **Telegram Desktop** untuk memastikan data tersinkronisasi.
7. **Layar Tentang**: ketuk **Tentang** di pojok kanan atas dan catat versi + commit SHA yang tampil.

## 3. Cross-Check Hasil
Pilih 1 pengukuran (atau gunakan [Kartu Kasus Uji](./kartu-kasus-uji.md)), lalu bandingkan z-score dengan **WHO Anthro** / **AnthroCharts**.
- Gunakan **standar WHO** (bukan CDC) dan **posisi ukur yang sama**.
- Perbedaan hingga sekitar **0,05 SD** antar alat merupakan pembulatan normal; laporkan jika selisih **> 0,05 SD** atau kategori status berbeda.
- Jika alat pembanding tidak menampilkan z-score, bandingkan persentil atau kategori statusnya.

## 4. Saluran Feedback (Privat)
Kirim laporan feedback dan screenshot **secara privat ke pemilik proyek melalui chat Telegram**: `[@GANTI_DENGAN_USERNAME_TELEGRAM_ANDA]`.
**Jangan** gunakan GitHub Issues publik untuk mengirim screenshot atau data pengukuran.

---

## Template Laporan Feedback
```text
Perangkat & OS      : (contoh: Samsung A54, Android 14)
Versi Telegram      : (contoh: Telegram Android 11.x)
Versi / SHA App     : (lihat di menu Tentang)
Langkah yang dicoba :
Hasil yang diharapkan:
Hasil yang terjadi  :
Screenshot terlampir: (Ya / Tidak — pastikan nama & tanggal lahir asli sudah disamarkan/di-crop)
```
