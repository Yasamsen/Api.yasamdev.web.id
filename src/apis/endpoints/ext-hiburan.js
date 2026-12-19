import { ext } from '../ext-meta.js';

export default [
  ext({
    slug: 'trivia', name: 'Kuis Trivia', category: 'Hiburan', icon: 'CircleHelp',
    description: 'Soal kuis pilihan ganda acak (bahasa Inggris) lengkap dengan opsi dan jawaban benar. Sumber membatasi sekitar 1 permintaan per 5 detik.',
    params: [
      ['amount', 'number', false, 'Jumlah soal (1\u201310). Default 5.', 3],
      ['difficulty', 'string', false, 'easy, medium, atau hard.', 'easy'],
      ['category', 'number', false, 'ID kategori Open Trivia DB (9\u201332). 9 = Pengetahuan Umum, 17 = Sains.', 9],
    ],
    example: { source: 'Open Trivia DB', data: [{ kategori: 'General Knowledge', tingkat: 'easy', pertanyaan: 'What is the capital of France?', opsi: ['Paris', 'Rome', 'Madrid', 'Berlin'], jawaban_benar: 'Paris' }] },
    fields: [['data[].opsi', 'array', 'Pilihan jawaban yang sudah diacak.'], ['data[].jawaban_benar', 'string', 'Jawaban yang benar.']],
  }),
  ext({
    slug: 'quote', name: 'Kutipan Bijak', category: 'Hiburan', icon: 'Quote',
    description: 'Kutipan inspiratif acak (bahasa Inggris) beserta penulisnya.',
    example: { source: 'ZenQuotes (zenquotes.io)', data: { kutipan: 'The best way out is always through.', penulis: 'Robert Frost' } },
    fields: [['data.kutipan', 'string', 'Isi kutipan.'], ['data.penulis', 'string', 'Penulis.']],
  }),
  ext({
    slug: 'fakta', name: 'Fakta Acak', category: 'Hiburan', icon: 'Lightbulb',
    description: 'Fakta unik acak (bahasa Inggris). Cocok untuk bot "tahukah kamu".',
    example: { source: 'Useless Facts', data: { fakta: 'Honey never spoils.', sumber: '' } },
    fields: [['data.fakta', 'string', 'Isi fakta.']],
  }),
  ext({
    slug: 'saran', name: 'Saran Acak', category: 'Hiburan', icon: 'MessageSquareQuote',
    description: 'Saran/nasihat singkat acak (bahasa Inggris).',
    example: { source: 'Advice Slip', data: { id: 42, saran: 'Do not sweat the small stuff.' } },
    fields: [['data.saran', 'string', 'Isi saran.']],
  }),
  ext({
    slug: 'tebak-nama', name: 'Tebak dari Nama', category: 'Hiburan', icon: 'UserSearch',
    description: 'Perkiraan umur, gender, dan negara asal dari sebuah nama depan berdasarkan statistik. Hanya hiburan.',
    params: [['name', 'string', true, 'Nama depan.', 'Budi']],
    example: { source: 'agify.io, genderize.io, nationalize.io', data: { nama: 'Budi', perkiraan_umur: 45, perkiraan_gender: 'male', peluang_gender: 0.98, perkiraan_negara: [{ kode: 'ID', peluang: 0.8 }], catatan: 'Hanya tebakan statistik berdasarkan nama, bukan fakta.' } },
    fields: [['data.perkiraan_umur', 'number', 'Perkiraan umur.'], ['data.perkiraan_negara', 'array', 'Tiga negara paling mungkin.']],
  }),
  ext({
    slug: 'random-animal', name: 'Gambar Hewan Acak', category: 'Hiburan', icon: 'PawPrint',
    description: 'Gambar acak anjing, kucing, rubah, atau bebek.',
    params: [['type', 'string', false, 'dog, cat, fox, atau duck. Default dog.', 'cat']],
    example: { source: 'TheCatAPI', data: { tipe: 'cat', url: 'https://cdn2.thecatapi.com/images/abc.jpg' } },
    fields: [['data.url', 'string', 'URL gambar.']],
  }),
  ext({
    slug: 'pokemon', name: 'Info Pok\u00e9mon', category: 'Hiburan', icon: 'Gamepad2',
    description: 'Data Pok\u00e9mon: tipe, kemampuan, statistik dasar, tinggi, berat, dan gambar resmi.',
    params: [['name', 'string', true, 'Nama (huruf kecil) atau nomor Pok\u00e9dex.', 'pikachu']],
    example: { source: 'PokeAPI', data: { id: 25, nama: 'pikachu', tinggi_m: 0.4, berat_kg: 6, pengalaman_dasar: 112, tipe: ['electric'], kemampuan: [{ nama: 'static', tersembunyi: false }], statistik: { hp: 35, attack: 55, defense: 40 }, gambar: '' } },
    fields: [['data.statistik', 'object', 'Statistik dasar.'], ['data.gambar', 'string', 'URL artwork resmi.']],
  }),
  ext({
    slug: 'zodiak', name: 'Zodiak & Shio', category: 'Hiburan', icon: 'Sparkles',
    description: 'Cari zodiak, unsur, dan shio dari tanggal lahir.',
    params: [['lahir', 'string', true, 'Tanggal lahir YYYY-MM-DD.', '2000-08-17']],
    example: { source: 'lokal', data: { lahir: '2000-08-17', zodiak: 'Leo', unsur: 'Api', shio: 'Naga', catatan: 'Shio dihitung berdasarkan tahun Masehi, belum memperhitungkan pergantian Tahun Baru Imlek.' } },
    fields: [['data.zodiak', 'string', 'Nama zodiak.'], ['data.shio', 'string', 'Nama shio.']],
  }),
  ext({
    slug: 'anime-info', name: 'Info Anime', category: 'Anime', icon: 'Film',
    description: 'Cari anime: skor, jumlah episode, status, genre, sinopsis, dan poster dari MyAnimeList. Hasil disaring aman (SFW).',
    params: [
      ['q', 'string', true, 'Judul anime.', 'one piece'],
      ['limit', 'number', false, 'Jumlah hasil (1\u201310). Default 5.', 3],
    ],
    example: { source: 'Jikan (MyAnimeList)', data: [{ id: 21, judul: 'One Piece', judul_inggris: 'One Piece', jenis: 'TV', episode: null, status: 'Currently Airing', skor: 8.7, tahun: 1999, genre: ['Action', 'Adventure'], sinopsis: '...', gambar: '', url: 'https://myanimelist.net/anime/21' }] },
    fields: [['data', 'array', 'Daftar anime yang cocok.']],
  }),
];
