import { ext } from '../ext-meta.js';

export default [
  ext({
    slug: 'ayat-harian', name: 'Ayat Harian', category: 'Referensi', icon: 'Sunrise',
    description: 'Satu ayat Alkitab pilihan untuk hari ini (berganti tiap hari, sama untuk semua orang). Tambah acak=true untuk ayat acak.',
    params: [
      ['versi', 'string', false, 'Kode versi. Default tb.', 'tb'],
      ['acak', 'boolean', false, 'true untuk ayat acak, bukan ayat hari ini.', 'false'],
    ],
    example: { source: 'SABDA (alkitab.sabda.org)', data: { mode: 'hari ini', kitab: 'Mazmur', referensi: 'Mazmur 37:4', versi: 'tb', ayat: [{ nomor: 4, teks: 'dan bergembiralah karena TUHAN; ...' }], teks: 'dan bergembiralah karena TUHAN; ...' } },
    fields: [['data.mode', 'string', 'hari ini atau acak.'], ['data.teks', 'string', 'Isi ayat.']],
  }),
  ext({
    slug: 'doa-harian', name: 'Doa Harian', category: 'Islami', icon: 'HeartHandshake',
    description: 'Kumpulan 200+ doa harian: teks Arab, latin, dan artinya. Tanpa parameter = doa acak. Pakai q untuk mencari, atau id untuk satu doa lengkap dengan keterangan dan dalilnya.',
    params: [
      ['q', 'string', false, 'Kata kunci pencarian, mis. makan, tidur, masjid.', 'makan'],
      ['id', 'number', false, 'ID doa untuk detail lengkap.', 139],
    ],
    example: { source: 'equran.id', data: { id: 139, grup: 'Doa Terkait Makan', nama: 'Doa Setelah Makan', arab: '...', latin: 'Alhamdulillaahil-ladzii ath\u2019amanii ...', arti: 'Segala puji bagi Allah yang telah memberiku makanan ini ...', keterangan: 'HR. Abu Daud no. 4043 ...', tag: ['umum'] } },
    fields: [['data.arab', 'string', 'Teks Arab.'], ['data.latin', 'string', 'Bacaan latin.'], ['data.arti', 'string', 'Terjemahan Indonesia.']],
  }),
  ext({
    slug: 'surat-info', name: 'Info Surat Al-Qur\u2019an', category: 'Islami', icon: 'BookMarked',
    description: 'Info 114 surat: arti nama, jumlah ayat, tempat turun, deskripsi, dan audio bacaan lengkap dari 6 qari. Tanpa nomor = daftar seluruh surat.',
    params: [['nomor', 'number', false, 'Nomor surat (1\u2013114). Kosongkan untuk daftar semua surat.', 112]],
    example: { source: 'equran.id', data: { nomor: 112, nama: 'Al-Ikhlas', nama_arab: '\u0627\u0644\u0627\u062e\u0644\u0627\u0635', arti: 'Ikhlas', jumlah_ayat: 4, tempat_turun: 'Mekah', deskripsi: 'Surat ini terdiri atas 4 ayat ...', audio_full: { '01': 'https://cdn.equran.id/audio-full/Abdullah-Al-Juhany/112.mp3' } } },
    fields: [['data.deskripsi', 'string', 'Penjelasan singkat surat.'], ['data.audio_full', 'object', 'Link audio per qari.']],
  }),
  ext({
    slug: 'anime-gambar', name: 'Gambar Anime', category: 'Anime', icon: 'Image',
    description: 'Gambar anime acak yang aman untuk umum, lengkap dengan nama artis dan sumber. Pilih jenis: neko, waifu, kitsune, atau husbando.',
    params: [
      ['type', 'string', false, 'neko, waifu, kitsune, atau husbando. Default neko.', 'waifu'],
      ['jumlah', 'number', false, 'Jumlah gambar (1\u20135). Default 1.', 2],
    ],
    example: { source: 'nekos.best', data: { tipe: 'waifu', hasil: [{ url: 'https://nekos.best/api/v2/waifu/xxx.png', artis: 'Nama Artis', link_artis: 'https://www.pixiv.net/en/users/1', sumber: 'https://www.pixiv.net/artworks/1', lebar: 1194, tinggi: 2007 }] } },
    fields: [['data.hasil[].url', 'string', 'URL gambar.'], ['data.hasil[].artis', 'string', 'Nama artis (beri kredit saat memakai).']],
  }),
  ext({
    slug: 'anime-gif', name: 'GIF Reaksi Anime', category: 'Anime', icon: 'Clapperboard',
    description: 'GIF reaksi anime acak (hug, pat, wave, dance, dll) beserta judul animenya. Tambah daftar=true untuk melihat semua aksi yang tersedia.',
    params: [
      ['aksi', 'string', false, 'Nama aksi, mis. hug, pat, wave, dance. Default hug.', 'pat'],
      ['daftar', 'boolean', false, 'true untuk daftar semua aksi.', 'false'],
    ],
    example: { source: 'nekos.best', data: { aksi: 'pat', url: 'https://nekos.best/api/v2/pat/xxx.gif', anime: 'Chuunibyou demo Koi ga Shitai', lebar: 800, tinggi: 450 } },
    fields: [['data.url', 'string', 'URL GIF.'], ['data.anime', 'string', 'Judul anime sumber GIF.']],
  }),
  ext({
    slug: 'anime-trending', name: 'Anime Trending', category: 'Anime', icon: 'Flame',
    description: 'Daftar anime yang sedang paling banyak dibicarakan saat ini, lengkap dengan skor, genre, dan poster.',
    params: [['limit', 'number', false, 'Jumlah anime (1\u201320). Default 10.', 5]],
    example: { source: 'AniList', data: [{ peringkat: 1, id: 154587, judul: 'Sousou no Frieren', judul_inggris: 'Frieren: Beyond Journey\u2019s End', format: 'TV', status: 'FINISHED', episode: 28, skor: 9, genre: ['Adventure', 'Drama', 'Fantasy'], gambar: '', url: 'https://anilist.co/anime/154587' }] },
    fields: [['data', 'array', 'Daftar anime trending, urut dari yang teratas.']],
  }),
  ext({
    slug: 'foto-negara', name: 'Foto Lanskap Negara', category: 'Alam & Lokasi', icon: 'Mountain',
    description: 'Foto pemandangan/lanskap dari sebuah negara, bebas lisensi dari Wikimedia Commons, lengkap dengan nama fotografer dan lisensi. Setiap panggilan mengembalikan pilihan acak.',
    params: [
      ['negara', 'string', true, 'Nama negara dalam bahasa Inggris.', 'Indonesia'],
      ['limit', 'number', false, 'Jumlah foto (1\u201310). Default 3.', 3],
    ],
    example: { source: 'Wikimedia Commons', data: { negara: 'Indonesia', foto: [{ judul: 'Mount Bromo at sunrise', url: 'https://upload.wikimedia.org/...', url_asli: 'https://upload.wikimedia.org/...', fotografer: 'Nama Fotografer', lisensi: 'CC BY-SA 4.0', halaman: 'https://commons.wikimedia.org/wiki/File:...' }], catatan: 'Foto lanskap bebas lisensi dari Wikimedia Commons. Jika dipakai ulang, cantumkan fotografer dan lisensi sesuai halaman foto.' } },
    fields: [['data.foto[].url', 'string', 'URL foto (lebar 1000px).'], ['data.foto[].lisensi', 'string', 'Lisensi foto.'], ['data.foto[].fotografer', 'string', 'Pembuat foto, wajib dikreditkan.']],
  }),
];
