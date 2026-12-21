import { ext } from '../ext-meta.js';

export default [
  ext({
    slug: 'negara', name: 'Info Negara', category: 'Referensi', icon: 'Globe',
    description: 'Data lengkap sebuah negara: ibu kota, populasi, luas, bahasa, mata uang, kode telepon, negara tetangga, dan bendera.',
    params: [['name', 'string', true, 'Nama negara (bahasa Inggris) atau kode 2/3 huruf.', 'Indonesia']],
    example: { source: 'mledoze/countries, World Bank (populasi), flagcdn.com (bendera)', data: { nama: 'Indonesia', nama_resmi: 'Republic of Indonesia', kode: 'ID', kode3: 'IDN', ibu_kota: ['Jakarta'], wilayah: 'Asia', subwilayah: 'South-Eastern Asia', populasi: 285721236, luas_km2: 1904569, bahasa: ['Indonesian'], mata_uang: [{ kode: 'IDR', nama: 'Indonesian rupiah', simbol: 'Rp' }], kode_telepon: '+62', domain: ['.id'], perbatasan: ['MYS', 'PNG', 'TLS'], koordinat: { lat: -5, lng: 120 }, bendera_emoji: '\ud83c\uddee\ud83c\udde9', bendera: 'https://flagcdn.com/w320/id.png' } },
    fields: [['data.ibu_kota', 'array', 'Daftar ibu kota.'], ['data.populasi', 'number', 'Populasi terbaru (World Bank), bisa null.'], ['data.mata_uang', 'array', 'Mata uang resmi.'], ['data.bendera', 'string', 'URL gambar bendera.']],
  }),
  ext({
    slug: 'kamus', name: 'Kamus Inggris', category: 'Referensi', icon: 'BookA',
    description: 'Arti, contoh kalimat, sinonim, fonetik, dan audio pengucapan sebuah kata bahasa Inggris.',
    params: [['word', 'string', true, 'Satu kata bahasa Inggris.', 'serendipity']],
    example: { source: 'Free Dictionary API', data: { kata: 'serendipity', fonetik: '/\u02ccs\u025b\u027e\u0259n\u02c8d\u026ap\u026ati/', audio: '', arti: [{ jenis: 'noun', definisi: [{ definisi: 'The faculty of making fortunate discoveries by accident.', contoh: '' }], sinonim: [] }] } },
    fields: [['data.arti', 'array', 'Arti per jenis kata (noun, verb, dst).']],
  }),
  ext({
    slug: 'buku', name: 'Cari Buku', category: 'Referensi', icon: 'Library',
    description: 'Cari buku berdasarkan judul, penulis, atau kata kunci dari katalog Open Library.',
    params: [
      ['q', 'string', true, 'Kata kunci pencarian.', 'laskar pelangi'],
      ['limit', 'number', false, 'Jumlah hasil (1\u201320). Default 10.', 5],
    ],
    example: { source: 'Open Library', data: { total: 42, hasil: [{ judul: 'Laskar Pelangi', penulis: ['Andrea Hirata'], tahun_terbit_pertama: 2005, halaman: 529, subjek: [], sampul: '', url: 'https://openlibrary.org/works/OL1W' }] } },
    fields: [['data.hasil', 'array', 'Daftar buku.']],
  }),
  ext({
    slug: 'tv-series', name: 'Cari Serial TV', category: 'Referensi', icon: 'Tv',
    description: 'Cari serial TV: genre, rating, status tayang, poster, dan sinopsis.',
    params: [['q', 'string', true, 'Judul serial.', 'breaking bad']],
    example: { source: 'TVmaze', data: [{ id: 169, judul: 'Breaking Bad', genre: ['Drama', 'Crime'], status: 'Ended', rating: 9.2, poster: '', sinopsis: '...' }] },
    fields: [['data', 'array', 'Hasil pencarian, maksimal 8.']],
  }),
  ext({
    slug: 'on-this-day', name: 'Peristiwa Hari Ini', category: 'Referensi', icon: 'History',
    description: 'Peristiwa bersejarah yang terjadi pada tanggal tertentu, dari Wikipedia.',
    params: [
      ['date', 'string', false, 'Tanggal MM-DD. Default hari ini.', '08-17'],
      ['limit', 'number', false, 'Jumlah peristiwa (1\u201330). Default 10.', 5],
    ],
    example: { source: 'Wikipedia (English)', data: { tanggal: '08-17', peristiwa: [{ tahun: 1945, teks: 'Indonesia declares independence from the Netherlands.', link: '' }] } },
    fields: [['data.peristiwa', 'array', 'Peristiwa, diurutkan dari yang terbaru.']],
  }),
  ext({
    slug: 'hari-libur', name: 'Hari Libur Nasional', category: 'Referensi', icon: 'CalendarCheck',
    description: 'Daftar hari libur nasional per tahun untuk Indonesia atau negara lain. Data bersumber dari Nager.Date dan belum tentu mencakup cuti bersama atau semua hari besar keagamaan; cek SKB 3 Menteri untuk daftar resmi.',
    params: [
      ['year', 'number', false, 'Tahun. Default tahun ini.', 2026],
      ['country', 'string', false, 'Kode negara 2 huruf. Default ID.', 'ID'],
    ],
    example: { source: 'Nager.Date', data: [{ tanggal: '2026-08-17', nama_lokal: 'Hari Ulang Tahun Kemerdekaan Republik Indonesia', nama: 'Independence Day', nasional: true }] },
    fields: [['data', 'array', 'Daftar hari libur.']],
  }),
];
