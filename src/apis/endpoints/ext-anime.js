import { ext } from '../ext-meta.js';

const ANIME_EX = { id: 5114, judul: 'Fullmetal Alchemist: Brotherhood', judul_inggris: 'Fullmetal Alchemist: Brotherhood', jenis: 'TV', episode: 64, status: 'Finished Airing', skor: 9.1, peringkat: 1, tahun: 2009, musim: 'spring', studio: ['Bones'], genre: ['Action', 'Adventure', 'Drama', 'Fantasy'], sinopsis: '...', gambar: 'https://cdn.myanimelist.net/images/anime/1208/94745.jpg', url: 'https://myanimelist.net/anime/5114/Fullmetal_Alchemist__Brotherhood' };
const LIMIT = (def, max) => ['limit', 'number', false, `Jumlah hasil (1\u2013${max}). Default ${def}.`, def];
const FIELD = [['data[].skor', 'number', 'Skor MyAnimeList (skala 10).'], ['data[].genre', 'array', 'Daftar genre.'], ['data[].sinopsis', 'string', 'Sinopsis.']];

export default [
  ext({
    slug: 'anime-cari', name: 'Cari Anime (MAL)', category: 'Anime', icon: 'Search',
    description: 'Cari anime dari database MyAnimeList: skor, peringkat, studio, genre, sinopsis, dan poster. Tanpa penyaringan konten 18+.',
    params: [['q', 'string', true, 'Judul anime.', 'fullmetal alchemist'], ['jenis', 'string', false, 'tv, movie, ova, ona, special, atau music.', 'tv'], LIMIT(8, 15)],
    example: { source: 'Jikan (MyAnimeList)', data: [ANIME_EX] },
    fields: FIELD,
  }),
  ext({
    slug: 'anime-detail', name: 'Detail Anime (MAL)', category: 'Anime', icon: 'Film',
    description: 'Detail lengkap satu anime berdasarkan ID MyAnimeList: durasi, rating usia, jadwal tayang, trailer, lagu pembuka/penutup, dan tema.',
    params: [['id', 'number', true, 'ID MyAnimeList (lihat field "id" di anime-cari).', 5114]],
    example: { source: 'Jikan (MyAnimeList)', data: { ...ANIME_EX, judul_jepang: '\u92fc\u306e\u932c\u91d1\u8853\u5e2b FULLMETAL ALCHEMIST', durasi: '24 min per ep', rating_usia: 'R - 17+ (violence & profanity)', tayang: 'Apr 5, 2009 to Jul 4, 2010', trailer: 'https://www.youtube.com/watch?v=...', lagu_pembuka: ['...'], lagu_penutup: ['...'], tema: ['Military'] } },
    fields: [['data.durasi', 'string', 'Durasi per episode.'], ['data.trailer', 'string', 'URL trailer.'], ['data.lagu_pembuka', 'array', 'Lagu pembuka.']],
  }),
  ext({
    slug: 'anime-top', name: 'Top Anime', category: 'Anime', icon: 'Trophy',
    description: 'Peringkat anime teratas MyAnimeList. Filter: sedang tayang, akan tayang, terpopuler, atau terfavorit.',
    params: [['filter', 'string', false, 'airing, upcoming, bypopularity, atau favorite. Kosong = peringkat skor tertinggi.', 'airing'], LIMIT(10, 25)],
    example: { source: 'Jikan (MyAnimeList)', data: [ANIME_EX] },
    fields: FIELD,
  }),
  ext({
    slug: 'anime-musim', name: 'Anime Musiman', category: 'Anime', icon: 'CalendarDays',
    description: 'Daftar anime yang tayang pada satu musim. Kosongkan tahun dan musim untuk musim berjalan.',
    params: [['tahun', 'number', false, 'Tahun, harus bersama "musim".', 2026], ['musim', 'string', false, 'winter, spring, summer, atau fall.', 'fall'], LIMIT(15, 25)],
    example: { source: 'Jikan (MyAnimeList)', data: [ANIME_EX] },
    fields: FIELD,
  }),
  ext({
    slug: 'anime-jadwal', name: 'Jadwal Tayang Anime', category: 'Anime', icon: 'Calendar',
    description: 'Anime yang tayang pada hari tertentu dalam seminggu (jadwal Jepang). Default hari ini (WIB).',
    params: [['hari', 'string', false, 'monday sampai sunday. Default hari ini.', 'saturday'], LIMIT(15, 25)],
    example: { source: 'Jikan (MyAnimeList)', data: { hari: 'saturday', anime: [ANIME_EX] } },
    fields: [['data.hari', 'string', 'Hari yang diminta.'], ['data.anime', 'array', 'Daftar anime yang tayang.']],
  }),
];
