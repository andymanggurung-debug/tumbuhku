import { Bot, InlineKeyboard } from 'grammy';

const token = process.env.BOT_TOKEN;
const miniAppUrl = process.env.MINI_APP_URL;

if (!token) {
  console.error('Error: BOT_TOKEN environment variable is required.');
  process.exit(1);
}
if (!miniAppUrl) {
  console.error('Error: MINI_APP_URL environment variable is required.');
  process.exit(1);
}

const bot = new Bot(token);

bot.command('start', async (ctx) => {
  const kb = new InlineKeyboard().webApp('Buka TumbuhKu', miniAppUrl);
  await ctx.reply(
    'BETA - hasil belum divalidasi penuh\n\n' +
      'Selamat datang di TumbuhKu — pemantau pertumbuhan anak (0–60 bulan) berdasarkan standar WHO & Permenkes RI No. 2 Tahun 2020.\n\n' +
      'Ketuk tombol di bawah untuk membuka aplikasi:',
    { reply_markup: kb }
  );
});

bot.command('privasi', async (ctx) => {
  await ctx.reply(
    'Privasi & Data TumbuhKu:\n' +
      '• Data pengukuran anak disimpan di server Telegram dalam akun Telegram Anda (Telegram CloudStorage), BUKAN di server kami.\n' +
      '• Mini App TumbuhKu bersifat statis dan di-host di GitHub Pages (GitHub dapat mencatat alamat IP pengunjung sesuai kebijakan privasi GitHub).\n' +
      '• Bot hanya menerima update standar Telegram (seperti /start, /privasi, /bantuan) dan TIDAK menyimpan maupun mencatat isi pesan, ID pengguna, username, atau nomor telepon.\n' +
      '• Aplikasi ini adalah alat bantu skrining, bukan diagnosis medis. Konsultasikan hasil dengan tenaga kesehatan.\n' +
      '• Ekspor & Hapus: Gunakan tombol "Ekspor JSON" / "CSV" di dalam Mini App untuk mencadangkan data, atau tombol "Hapus" pada profil anak untuk menghapus data dari CloudStorage.'
  );
});

bot.command('bantuan', async (ctx) => {
  await ctx.reply(
    'Panduan Pengukuran:\n' +
      '• Usia < 24 bulan: ukur panjang badan dalam posisi telentang.\n' +
      '• Usia ≥ 24 bulan: ukur tinggi badan dalam posisi berdiri.\n' +
      '  (Jika posisi berbeda dari standar usia, aplikasi otomatis menyesuaikan ±0.7 cm.)\n\n' +
      'Arti Indikator:\n' +
      '• BB/U: Berat Badan menurut Umur\n' +
      '• PB/U atau TB/U: Panjang/Tinggi Badan menurut Umur\n' +
      '• BB/PB atau BB/TB: Berat Badan menurut Panjang/Tinggi Badan\n' +
      '• LK/U: Lingkar Kepala menurut Umur (konvensi WHO, bukan Permenkes 2020)\n' +
      '• IMT/U: Indeks Massa Tubuh menurut Umur (opsional)'
  );
});

bot.catch((err) => {
  console.error('Bot error:', err.message);
});

const shutdown = () => {
  bot.stop();
  process.exit(0);
};
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

bot.start();
console.log('TumbuhKu bot started (long polling).');
