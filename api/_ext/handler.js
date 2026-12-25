// Endpoint tambahan SamApi: semua rute di ./remote.js, ./local.js, ./more.js, dan ./tiktok.js.
// File ini TIDAK menjadi fungsi Vercel sendiri (folder berawalan "_"). Semua request masuk lewat api/index.js,
// sehingga melewati gerbang yang sama dengan endpoint lain: login / API key, kuota harian per user (userGate),
// kunci / status error / batas request dari panel admin (adminGate), dan statistik halaman /status.
import { ApiError } from './core.js';
import { remote } from './remote.js';
import { local } from './local.js';
import { more } from './more.js';
import { tiktokExt } from './tiktok.js';

// --- AUTO-EXT: modul yang ditambahkan lewat panel admin ("Tambah endpoint") ---
// Format entri: [nama file, () => import('./nama.js'), nama export atau 'default'].
// Dimuat satu per satu dengan try/catch, jadi modul yang rusak tidak menjatuhkan endpoint lain.
// Jangan hapus baris "AUTO-ENTRY": panel admin menyisipkan entri baru tepat di atasnya.
const AUTO_LOADERS = [
  // AUTO-ENTRY
];
const AUTO = {};
for (const [file, load, exp] of AUTO_LOADERS) {
  try {
    const m = await load();
    const routes = exp === 'default' ? m.default : m[exp];
    if (routes && typeof routes === 'object') Object.assign(AUTO, routes);
    else console.error(`ext ${file}: export "${exp}" tidak ditemukan`);
  } catch (e) {
    console.error(`ext ${file} gagal dimuat:`, e?.message);
  }
}
// AUTO dipasang paling akhir: rute dengan slug sama menggantikan rute bawaan.
const HANDLERS = { ...remote, ...local, ...more, ...tiktokExt, ...AUTO };
export const EXT_ROUTES = new Set(Object.keys(HANDLERS));

// Lama cache hasil (detik). Endpoint acak sengaja tidak di-cache.
// Cache ada di memori fungsi (best-effort) dan dipakai SETELAH gerbang kuota, bukan di CDN: respons CDN
// akan dilayani tanpa memeriksa login, sehingga kuota bisa dilewati.
const TTL = {
  negara: 86400, kurs: 600, crypto: 60, 'jadwal-sholat': 3600, quran: 86400, hijriah: 3600, 'hari-libur': 86400,
  geocode: 86400, 'kualitas-udara': 600, matahari: 3600, 'prakiraan-cuaca': 600, 'gempa-list': 60, 'on-this-day': 3600,
  buku: 3600, 'tv-series': 3600, 'anime-info': 3600, kamus: 86400, pypi: 300, pokemon: 86400,
  'dns-lookup': 60, iss: 5, alkitab: 86400, 'manga-cari': 3600, 'karakter-anime': 3600, 'anime-rekomendasi': 86400, ghibli: 86400, koktail: 86400, 'itunes-cari': 3600, 'docker-hub': 600, buah: 86400, 'anime-cari': 3600, 'anime-detail': 86400, 'anime-top': 3600, 'anime-musim': 3600, 'anime-jadwal': 3600, hadits: 86400, 'asmaul-husna': 86400,
  'surat-info': 86400, 'anime-trending': 600,
};
const CACHE_MAX = 300;
const cache = new Map();
function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (hit.exp <= Date.now()) { cache.delete(key); return null; }
  return hit.out;
}
function cacheSet(key, out, ttlSec) {
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(key, { exp: Date.now() + ttlSec * 1000, out });
}

export async function handleExt(req, res, route) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, x-user-token, x-api-key');
  res.setHeader('Cache-Control', 'private, no-store'); // jangan pernah disimpan CDN/proxy bersama
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD, OPTIONS');
    return res.status(405).json({ status: false, message: 'Gunakan metode GET.' });
  }

  const url = new URL(req.url || '/', 'http://x');
  const q = {};
  for (const [k, v] of url.searchParams) {
    if (k === 'apikey') continue; // kunci akun, bukan parameter endpoint
    if (!(k in q)) q[k] = v;
  }

  try {
    const ttl = TTL[route];
    const key = ttl ? `${route}?${Object.keys(q).sort().map((k) => `${k}=${q[k]}`).join('&')}` : '';
    let out = key ? cacheGet(key) : null;
    if (!out) {
      out = await HANDLERS[route](q);
      if (key) cacheSet(key, out, ttl);
    }
    return res.status(200).json({ status: true, ...out });
  } catch (e) {
    const isApi = e instanceof ApiError;
    if (!isApi) console.error(`ext/${route}:`, e?.message || e);
    return res.status(isApi ? e.status : 500).json({ status: false, message: isApi ? e.message : 'Terjadi kesalahan pada server.' });
  }
}
