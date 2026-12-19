import { ext } from '../ext-meta.js';

export default [
  ext({
    slug: 'geocode', name: 'Geocoding Lokasi', category: 'Alam & Lokasi', icon: 'MapPin',
    description: 'Cari koordinat (lintang/bujur), provinsi, negara, dan zona waktu dari nama tempat.',
    params: [
      ['q', 'string', true, 'Nama kota atau tempat.', 'Mataram'],
      ['limit', 'number', false, 'Jumlah hasil (1\u201310). Default 5.', 3],
    ],
    example: { source: 'Open-Meteo Geocoding', data: [{ nama: 'Mataram', provinsi: 'West Nusa Tenggara', negara: 'Indonesia', kode_negara: 'ID', latitude: -8.58, longitude: 116.12, zona_waktu: 'Asia/Makassar', populasi: 400000 }] },
    fields: [['data', 'array', 'Daftar lokasi yang cocok.']],
  }),
  ext({
    slug: 'prakiraan-cuaca', name: 'Prakiraan Cuaca', category: 'Alam & Lokasi', icon: 'CloudSun',
    description: 'Cuaca saat ini dan prakiraan harian hingga 14 hari: suhu, peluang hujan, dan kondisi cuaca (bahasa Indonesia).',
    params: [
      ['kota', 'string', true, 'Nama kota.', 'Mataram'],
      ['hari', 'number', false, 'Jumlah hari prakiraan (1\u201314). Default 7.', 3],
    ],
    example: { source: 'Open-Meteo', data: { lokasi: 'Mataram, West Nusa Tenggara, Indonesia', zona_waktu: 'Asia/Makassar', saat_ini: { suhu_c: 29, terasa_c: 33, kelembapan_persen: 78, angin_kmh: 10, cuaca: 'Berawan sebagian' }, harian: [{ tanggal: '2026-12-19', cuaca: 'Hujan ringan', suhu_min_c: 25, suhu_maks_c: 31, peluang_hujan_persen: 70, curah_hujan_mm: 4.2 }] } },
    fields: [['data.saat_ini', 'object', 'Kondisi cuaca sekarang.'], ['data.harian', 'array', 'Prakiraan per hari.']],
  }),
  ext({
    slug: 'kualitas-udara', name: 'Kualitas Udara', category: 'Alam & Lokasi', icon: 'Wind',
    description: 'Indeks kualitas udara (AQI) dan kadar polutan PM2.5, PM10, ozon, dll untuk sebuah kota.',
    params: [['kota', 'string', true, 'Nama kota.', 'Jakarta']],
    example: { source: 'Open-Meteo Air Quality', data: { lokasi: 'Jakarta, Jakarta, Indonesia', waktu: '2026-12-19T08:00', aqi_us: 85, kategori: 'Sedang', polutan: { pm2_5: 28, pm10: 40, karbon_monoksida: 300, nitrogen_dioksida: 20, sulfur_dioksida: 8, ozon: 55 }, satuan: '\u03bcg/m\u00b3' } },
    fields: [['data.aqi_us', 'number', 'US AQI.'], ['data.kategori', 'string', 'Kategori kualitas udara.']],
  }),
  ext({
    slug: 'matahari', name: 'Matahari Terbit & Terbenam', category: 'Alam & Lokasi', icon: 'Sunrise',
    description: 'Jam matahari terbit, terbenam, dan lama siang hari untuk sebuah kota (waktu lokal).',
    params: [['kota', 'string', true, 'Nama kota.', 'Mataram']],
    example: { source: 'Open-Meteo', data: { lokasi: 'Mataram, Indonesia', zona_waktu: 'Asia/Makassar', tanggal: '2026-12-19', terbit: '2026-12-19T05:35', terbenam: '2026-12-19T18:05', lama_siang: '12 jam 30 menit' } },
    fields: [['data.terbit', 'string', 'Waktu terbit (lokal).'], ['data.terbenam', 'string', 'Waktu terbenam (lokal).']],
  }),
  ext({
    slug: 'iss', name: 'Posisi ISS', category: 'Alam & Lokasi', icon: 'Satellite',
    description: 'Posisi Stasiun Luar Angkasa Internasional (ISS) saat ini beserta ketinggian dan kecepatannya.',
    example: { source: 'wheretheiss.at', data: { latitude: -10.2, longitude: 112.5, ketinggian_km: 420, kecepatan_kmh: 27600, visibilitas: 'daylight', waktu_unix: 1797670000 } },
    fields: [['data.latitude', 'number', 'Lintang.'], ['data.longitude', 'number', 'Bujur.']],
  }),
  ext({
    slug: 'gempa-list', name: 'Daftar Gempa BMKG', category: 'Alam & Lokasi', icon: 'Activity',
    description: 'Daftar 15 gempa terakhir dari BMKG: gempa M 5.0+ atau gempa yang dirasakan.',
    params: [['type', 'string', false, 'm5 (magnitudo 5+) atau dirasakan. Default m5.', 'dirasakan']],
    example: { source: 'BMKG', data: [{ tanggal: '19 Des 2026', jam: '04:01:35 WIB', magnitude: '5.1', kedalaman: '10 km', lokasi: 'Pusat gempa di laut ...', koordinat: '-8.5,116.1', potensi: '', dirasakan: 'III Mataram', shakemap: '' }] },
    fields: [['data', 'array', 'Daftar gempa terbaru.']],
  }),
  ext({
    slug: 'jam-dunia', name: 'Jam Dunia', category: 'Alam & Lokasi', icon: 'Clock',
    description: 'Waktu sekarang di zona waktu mana pun (format IANA). Tambah list=true untuk melihat semua zona.',
    params: [
      ['tz', 'string', false, 'Zona waktu IANA. Default Asia/Jakarta.', 'Asia/Makassar'],
      ['list', 'boolean', false, 'true untuk daftar semua zona waktu.', 'false'],
    ],
    example: { source: 'Intl', data: { zona: 'Asia/Makassar', tanggal: '2026-12-19', jam: '16:30:00', hari: 'Sabtu', offset_utc: '+08:00' } },
    fields: [['data.jam', 'string', 'Jam lokal HH:mm:ss.'], ['data.offset_utc', 'string', 'Selisih dari UTC.']],
  }),
  ext({
    slug: 'nasa-apod', name: 'NASA Foto Astronomi Harian', category: 'Alam & Lokasi', icon: 'Rocket',
    description: 'Foto atau video astronomi pilihan NASA (Astronomy Picture of the Day) beserta penjelasannya.',
    params: [['date', 'string', false, 'Tanggal YYYY-MM-DD. Default hari ini.', '2026-12-01']],
    example: { source: 'NASA APOD', data: { tanggal: '2026-12-01', judul: 'The Pillars of Creation', penjelasan: '...', jenis: 'image', url: 'https://apod.nasa.gov/...', url_hd: '', hak_cipta: '' } },
    fields: [['data.url', 'string', 'URL gambar/video.'], ['data.penjelasan', 'string', 'Penjelasan (Inggris).']],
  }),
];
