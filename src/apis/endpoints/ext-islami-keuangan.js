import { ext } from '../ext-meta.js';

export default [
  ext({
    slug: 'jadwal-sholat', name: 'Jadwal Sholat', category: 'Islami', icon: 'Moon',
    description: 'Jadwal sholat harian (imsak, subuh, terbit, dzuhur, ashar, maghrib, isya) untuk kota mana pun, memakai metode Kemenag RI.',
    params: [
      ['kota', 'string', true, 'Nama kota.', 'Mataram'],
      ['negara', 'string', false, 'Nama negara. Default Indonesia.', 'Indonesia'],
      ['tanggal', 'string', false, 'Tanggal DD-MM-YYYY. Default hari ini.', '19-12-2026'],
    ],
    example: { source: 'Aladhan (metode Kemenag RI)', data: { kota: 'Mataram', negara: 'Indonesia', tanggal: '19 Dec 2026', zona_waktu: 'Asia/Makassar', jadwal: { imsak: '04:20', subuh: '04:30', terbit: '05:40', dzuhur: '11:55', ashar: '15:15', maghrib: '18:05', isya: '19:15' } } },
    fields: [['data.jadwal', 'object', 'Waktu sholat dalam zona waktu kota tersebut.'], ['data.zona_waktu', 'string', 'Zona waktu kota.']],
  }),
  ext({
    slug: 'quran', name: 'Al-Qur\u2019an', category: 'Islami', icon: 'BookOpen',
    description: 'Teks Arab dan terjemahan Indonesia. Isi nomor surah saja untuk satu surah penuh, atau tambah nomor ayat untuk satu ayat.',
    params: [
      ['surah', 'number', true, 'Nomor surah (1\u2013114).', 1],
      ['ayat', 'number', false, 'Nomor ayat. Kosongkan untuk seluruh surah.', 1],
    ],
    example: { source: 'Al Quran Cloud', data: { surah: { nomor: 1, nama: 'Al-Faatiha', nama_arab: '\u0633\u0648\u0631\u0629 \u0671\u0644\u0652\u0641\u064e\u0627\u062a\u0650\u062d\u064e\u0629\u0650', arti: 'The Opening', jumlah_ayat: 7, tempat_turun: 'Meccan' }, ayat: { nomor: 1, arab: '...', terjemahan: '...' } } },
    fields: [['data.surah', 'object', 'Info surah.'], ['data.ayat', 'object | array', 'Satu ayat, atau daftar ayat jika "ayat" tidak diisi.']],
  }),
  ext({
    slug: 'hijriah', name: 'Kalender Hijriah', category: 'Islami', icon: 'CalendarDays',
    description: 'Konversi tanggal Masehi ke tanggal Hijriah. Perhitungan, bisa berbeda 1 hari dari penetapan resmi Kemenag.',
    params: [['tanggal', 'string', false, 'Tanggal Masehi DD-MM-YYYY. Default hari ini.', '17-08-2026']],
    example: { source: 'Aladhan', data: { masehi: '17-08-2026', hijriah: { tanggal: '03-02-1448', hari: 3, bulan: 'Safar', bulan_arab: '\u0635\u064e\u0641\u064e\u0631', bulan_nomor: 2, tahun: 1448 } } },
    fields: [['data.hijriah', 'object', 'Tanggal Hijriah.']],
  }),
  ext({
    slug: 'kurs', name: 'Kurs Mata Uang', category: 'Keuangan', icon: 'Banknote',
    description: 'Konversi mata uang dunia dengan kurs terbaru (161+ mata uang).',
    params: [
      ['from', 'string', true, 'Kode mata uang asal (3 huruf).', 'USD'],
      ['to', 'string', true, 'Kode mata uang tujuan.', 'IDR'],
      ['amount', 'number', false, 'Jumlah yang dikonversi. Default 1.', 100],
    ],
    example: { source: 'ExchangeRate-API (open.er-api.com)', data: { dari: 'USD', ke: 'IDR', jumlah: 100, kurs: 16300, hasil: 1630000, diperbarui: 'Sat, 19 Dec 2026 00:02:31 +0000' } },
    fields: [['data.kurs', 'number', 'Kurs 1 satuan mata uang asal.'], ['data.hasil', 'number', 'Hasil konversi.']],
  }),
  ext({
    slug: 'crypto', name: 'Harga Crypto', category: 'Keuangan', icon: 'Bitcoin',
    description: 'Harga koin kripto terkini beserta perubahan 24 jam dan market cap, dalam mata uang pilihanmu.',
    params: [
      ['coin', 'string', true, 'ID koin di CoinGecko (huruf kecil).', 'bitcoin'],
      ['currency', 'string', false, 'Mata uang, pisahkan dengan koma. Default usd,idr.', 'usd,idr'],
    ],
    example: { source: 'CoinGecko', data: { coin: 'bitcoin', harga: { usd: 100000, usd_market_cap: 1980000000000, usd_24h_change: 1.2, idr: 1630000000 } } },
    fields: [['data.harga', 'object', 'Harga per mata uang, market cap dan perubahan 24 jam.']],
  }),
];
