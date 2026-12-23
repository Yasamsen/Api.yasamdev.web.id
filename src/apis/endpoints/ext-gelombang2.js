import { ext } from '../ext-meta.js';

export default [
  // ---------- Alkitab ----------
  ext({
    slug: 'alkitab', name: 'Ayat Alkitab', category: 'Alkitab', icon: 'BookOpen',
    description: 'Baca ayat Alkitab berbahasa Indonesia dari SABDA. Isi kitab + pasal (+ ayat atau rentang ayat), atau pakai parameter passage seperti "Yoh 3:16-18". Versi: tb (default), ayt, bis, tl, tsi, vmd.',
    params: [
      ['kitab', 'string', true, 'Nama atau singkatan kitab (boleh diganti parameter passage).', 'Yohanes'],
      ['pasal', 'number', true, 'Nomor pasal.', 3],
      ['ayat', 'string', false, 'Nomor ayat atau rentang. Kosongkan untuk satu pasal penuh.', '16-17'],
      ['versi', 'string', false, 'Kode versi. Default tb (Terjemahan Baru).', 'tb'],
      ['passage', 'string', false, 'Alternatif: referensi bebas, mis. "Mzm 23:1-6". Jika diisi, kitab/pasal/ayat diabaikan.', 'Yoh 3:16'],
    ],
    example: { source: 'SABDA (alkitab.sabda.org)', data: { kitab: 'Yohanes', referensi: 'Yohanes 3:16-17', versi: 'tb', ayat: [{ nomor: 16, teks: 'Karena begitu besar kasih Allah akan dunia ini, ...' }, { nomor: 17, teks: 'Sebab Allah mengutus Anak-Nya ke dalam dunia ...' }], teks: 'Karena begitu besar kasih Allah ... Sebab Allah mengutus ...' } },
    fields: [['data.referensi', 'string', 'Referensi yang dibaca.'], ['data.ayat', 'array', 'Daftar ayat (nomor + teks).'], ['data.teks', 'string', 'Seluruh teks digabung.']],
  }),
  ext({
    slug: 'ayat-harian', name: 'Ayat Harian', category: 'Alkitab', icon: 'Sunrise',
    description: 'Satu ayat pilihan untuk hari ini (berganti tiap hari, sama untuk semua orang). Tambah acak=true untuk ayat acak.',
    params: [
      ['versi', 'string', false, 'Kode versi. Default tb.', 'tb'],
      ['acak', 'boolean', false, 'true untuk ayat acak, bukan ayat hari ini.', 'false'],
    ],
    example: { source: 'SABDA (alkitab.sabda.org)', data: { mode: 'hari ini', kitab: 'Mazmur', referensi: 'Mazmur 37:4', versi: 'tb', ayat: [{ nomor: 4, teks: 'dan bergembiralah karena TUHAN; ...' }], teks: 'dan bergembiralah karena TUHAN; ...' } },
    fields: [['data.mode', 'string', 'hari ini atau acak.'], ['data.teks', 'string', 'Isi ayat.']],
  }),

  // ---------- Islami ----------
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

  // ---------- Anime ----------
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
    slug: 'anime-detail', name: 'Detail Anime', category: 'Anime', icon: 'Film',
    description: 'Detail lengkap sebuah anime: judul (romaji, Inggris, Jepang), skor, genre, studio, durasi, sinopsis, trailer, dan jadwal episode berikutnya.',
    params: [['q', 'string', true, 'Judul anime.', 'Frieren']],
    example: { source: 'AniList', data: { id: 154587, judul: { romaji: 'Sousou no Frieren', inggris: 'Frieren: Beyond Journey\u2019s End', jepang: '\u846c\u9001\u306e\u30d5\u30ea\u30fc\u30ec\u30f3' }, format: 'TV', status: 'FINISHED', episode: 28, durasi_menit: 24, musim: 'FALL 2023', skor: 9, genre: ['Adventure', 'Drama', 'Fantasy'], studio: ['MADHOUSE'], sinopsis: '...', gambar: '', trailer: 'https://www.youtube.com/watch?v=tR8YH0G67Rk', episode_berikutnya: null, url: 'https://anilist.co/anime/154587' } },
    fields: [['data.skor', 'number', 'Skor 0\u201310.'], ['data.episode_berikutnya', 'object | null', 'Episode berikutnya jika masih tayang.']],
  }),
  ext({
    slug: 'manga-info', name: 'Info Manga', category: 'Anime', icon: 'BookOpen',
    description: 'Info sebuah manga/novel ringan: skor, status, jumlah chapter dan volume, genre, tahun, dan sinopsis.',
    params: [['q', 'string', true, 'Judul manga.', 'Berserk']],
    example: { source: 'AniList', data: { id: 30002, judul: { romaji: 'Berserk', inggris: 'Berserk', jepang: '\u30d9\u30eb\u30bb\u30eb\u30af' }, format: 'MANGA', status: 'RELEASING', chapter: null, volume: null, tahun: 1989, skor: 9.2, popularitas: 251721, genre: ['Action', 'Fantasy'], sinopsis: '...', gambar: '', url: 'https://anilist.co/manga/30002' } },
    fields: [['data.chapter', 'number | null', 'Jumlah chapter (null jika belum tamat).']],
  }),
  ext({
    slug: 'karakter-anime', name: 'Karakter Anime', category: 'Anime', icon: 'UserRound',
    description: 'Profil karakter anime/manga: nama, gender, umur, ulang tahun, deskripsi (tanpa spoiler), gambar, dan judul tempat ia muncul.',
    params: [['q', 'string', true, 'Nama karakter.', 'Naruto Uzumaki']],
    example: { source: 'AniList', data: { id: 17, nama: 'Naruto Uzumaki', nama_jepang: '\u3046\u305a\u307e\u304d\u30ca\u30eb\u30c8', gender: 'Male', umur: '12-17 (Naruto), 27- (Boruto)', ulang_tahun: '10-10', deskripsi: '...', gambar: '', muncul_di: [{ judul: 'Naruto', jenis: 'ANIME' }], url: 'https://anilist.co/character/17' } },
    fields: [['data.deskripsi', 'string', 'Deskripsi singkat, spoiler dibuang.'], ['data.muncul_di', 'array', 'Judul tempat karakter muncul.']],
  }),
  ext({
    slug: 'anime-jadwal', name: 'Jadwal Tayang Anime', category: 'Anime', icon: 'CalendarClock',
    description: 'Jadwal episode anime yang tayang pada suatu hari, dalam jam WIB. Default hari ini.',
    params: [['tanggal', 'string', false, 'Tanggal YYYY-MM-DD (WIB). Default hari ini.', '2026-12-23']],
    example: { source: 'AniList', data: { tanggal: '2026-12-23', zona_waktu: 'WIB', jadwal: [{ jam: '20:00', judul: 'Sekai Saikyou no Majo, Hajimemashita', judul_inggris: 'The World\u2019s Strongest Witch', episode: 12, format: 'TV', url: 'https://anilist.co/anime/211778' }] } },
    fields: [['data.jadwal', 'array', 'Episode yang tayang, urut berdasarkan jam.']],
  }),

  // ---------- Foto negara ----------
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
