import { ext } from '../ext-meta.js';

const LIMIT = (def, max) => ['limit', 'number', false, `Jumlah hasil (1\u2013${max}). Default ${def}.`, def];

export default [
  ext({
    slug: 'manga-cari', name: 'Cari Manga', category: 'Anime', icon: 'BookOpen',
    description: 'Cari manga, manhwa, dan novel ringan dari MyAnimeList: skor, jumlah bab dan volume, penulis, genre, serta sinopsis.',
    params: [['q', 'string', true, 'Judul manga.', 'one piece'], LIMIT(8, 15)],
    example: { source: 'Jikan (MyAnimeList)', data: [{ id: 13, judul: 'One Piece', judul_inggris: 'One Piece', jenis: 'Manga', bab: null, volume: null, status: 'Publishing', skor: 9.2, peringkat: 3, penulis: ['Oda, Eiichiro'], genre: ['Action', 'Adventure'], sinopsis: '...', gambar: '', url: 'https://myanimelist.net/manga/13/One_Piece' }] },
    fields: [['data[].bab', 'number | null', 'Jumlah bab (null jika masih berjalan).'], ['data[].penulis', 'array', 'Daftar penulis/ilustrator.']],
  }),
  ext({
    slug: 'karakter-anime', name: 'Karakter Anime', category: 'Anime', icon: 'User',
    description: 'Cari karakter anime/manga beserta nama Jepang, julukan, jumlah favorit, dan profil singkat. Diurutkan dari yang paling difavoritkan.',
    params: [['q', 'string', true, 'Nama karakter.', 'luffy'], LIMIT(8, 15)],
    example: { source: 'Jikan (MyAnimeList)', data: [{ id: 40, nama: 'Monkey D. Luffy', nama_jepang: '', julukan: ['Straw Hat'], favorit: 100000, tentang: '...', gambar: '', url: 'https://myanimelist.net/character/40/Monkey_D_Luffy' }] },
    fields: [['data[].julukan', 'array', 'Nama panggilan.'], ['data[].favorit', 'number', 'Jumlah pengguna yang memfavoritkan.']],
  }),
  ext({
    slug: 'anime-rekomendasi', name: 'Rekomendasi Anime', category: 'Anime', icon: 'ThumbsUp',
    description: 'Anime lain yang direkomendasikan pengguna MyAnimeList berdasarkan satu anime, diurutkan menurut jumlah suara.',
    params: [['id', 'number', true, 'ID MyAnimeList (lihat field "id" di anime-cari).', 5114], LIMIT(10, 25)],
    example: { source: 'Jikan (MyAnimeList)', data: [{ id: 9253, judul: 'Steins;Gate', suara: 120, gambar: '', url: 'https://myanimelist.net/anime/9253/Steins_Gate' }] },
    fields: [['data[].suara', 'number', 'Jumlah suara rekomendasi.']],
  }),
  ext({
    slug: 'ghibli', name: 'Film Studio Ghibli', category: 'Anime', icon: 'Clapperboard',
    description: 'Daftar film Studio Ghibli: sutradara, produser, tahun, durasi, skor Rotten Tomatoes, dan sinopsis. Isi "q" untuk menyaring judul.',
    params: [['q', 'string', false, 'Kata kunci judul (Inggris, Jepang, atau romaji).', 'totoro']],
    example: { source: 'Studio Ghibli API', data: [{ id: 'x', judul: 'My Neighbor Totoro', judul_jepang: '\u3068\u306a\u308a\u306e\u30c8\u30c8\u30ed', judul_romaji: 'Tonari no Totoro', sutradara: 'Hayao Miyazaki', produser: 'Hayao Miyazaki', tahun: 1988, durasi_menit: 86, skor_rt: 93, sinopsis: '...', poster: '' }] },
    fields: [['data[].skor_rt', 'number', 'Skor Rotten Tomatoes (0\u2013100).']],
  }),
  ext({
    slug: 'koktail', name: 'Resep Koktail', category: 'Informasi', icon: 'GlassWater',
    description: 'Cari resep koktail beserta bahan, takaran, jenis gelas, dan cara membuat.',
    params: [['q', 'string', true, 'Nama koktail.', 'margarita']],
    example: { source: 'TheCocktailDB', data: [{ id: '11007', nama: 'Margarita', kategori: 'Ordinary Drink', beralkohol: 'Alcoholic', gelas: 'Cocktail glass', bahan: [{ bahan: 'Tequila', takaran: '1 1/2 oz' }], cara: '...', gambar: '' }] },
    fields: [['data[].bahan', 'array', 'Bahan dan takarannya.'], ['data[].cara', 'string', 'Cara membuat.']],
  }),
  ext({
    slug: 'itunes-cari', name: 'Cari Musik iTunes', category: 'Musik', icon: 'Music',
    description: 'Cari lagu, album, podcast, film, atau aplikasi di katalog Apple iTunes lengkap dengan cuplikan audio 30 detik dan sampul.',
    params: [
      ['q', 'string', true, 'Kata kunci pencarian.', 'tulus'],
      ['jenis', 'string', false, 'song, album, musicVideo, podcast, movie, ebook, atau software. Default song.', 'song'],
      ['negara', 'string', false, 'Kode toko negara 2 huruf. Default ID.', 'ID'],
      LIMIT(10, 25),
    ],
    example: { source: 'iTunes Search API', data: [{ judul: 'Hati-Hati di Jalan', artis: 'Tulus', album: 'Manusia', genre: 'Pop', rilis: '2022-01-01', harga: 1, mata_uang: 'IDR', cuplikan: 'https://audio-ssl.itunes.apple.com/...', gambar: '', url: 'https://music.apple.com/...' }] },
    fields: [['data[].cuplikan', 'string', 'URL audio cuplikan.'], ['data[].gambar', 'string', 'Sampul resolusi 600px.']],
  }),
  ext({
    slug: 'docker-hub', name: 'Docker Hub', category: 'Tools', icon: 'Container',
    description: 'Info image Docker Hub: deskripsi, jumlah bintang, jumlah unduhan, dan waktu pembaruan terakhir.',
    params: [['name', 'string', true, 'Nama image, mis. nginx atau bitnami/redis.', 'nginx']],
    example: { source: 'Docker Hub', data: { nama: 'library/nginx', deskripsi: 'Official build of Nginx.', bintang: 20000, diunduh: 1000000000, diperbarui: '2026-12-01T00:00:00Z', dibuat: '2014-06-05T00:00:00Z', pribadi: false, url: 'https://hub.docker.com/_/nginx' } },
    fields: [['data.diunduh', 'number', 'Total pull.'], ['data.diperbarui', 'string', 'Waktu pembaruan terakhir (ISO).']],
  }),
  ext({
    slug: 'buah', name: 'Nutrisi Buah', category: 'Informasi', icon: 'Apple',
    description: 'Kandungan gizi per 100 gram untuk berbagai buah (kalori, lemak, gula, karbohidrat, protein) beserta klasifikasi biologinya.',
    params: [['name', 'string', true, 'Nama buah dalam bahasa Inggris.', 'banana']],
    example: { source: 'Fruityvice', data: { nama: 'Banana', famili: 'Musaceae', genus: 'Musa', ordo: 'Zingiberales', per_100g: { kalori: 96, lemak: 0.2, gula: 17.2, karbohidrat: 22, protein: 1 } } },
    fields: [['data.per_100g', 'object', 'Gizi per 100 gram.']],
  }),
];
