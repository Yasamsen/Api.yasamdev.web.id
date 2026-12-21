// Endpoint tambahan SamApi: semua rute di ./_ext/remote.js dan ./_ext/local.js.
// vercel.json mengarahkan /api/<nama> ke fungsi ini. Semua endpoint di sini publik (tanpa login),
// dibatasi 60 request/menit per IP (best-effort, per instance) dan di-cache di CDN bila aman.
import { ApiError } from './_ext/core.js';
import { remote } from './_ext/remote.js';
import { local } from './_ext/local.js';
import { extra } from './_ext/extra.js';

const HANDLERS = { ...remote, ...local };

// Lama cache CDN (detik). Endpoint acak sengaja tidak di-cache.
const TTL = {
  negara: 86400, kurs: 600, crypto: 60, 'jadwal-sholat': 3600, quran: 86400, hijriah: 3600, 'hari-libur': 86400,
  geocode: 86400, 'kualitas-udara': 600, matahari: 3600, 'prakiraan-cuaca': 600, 'gempa-list': 60, 'on-this-day': 3600,
  buku: 3600, 'tv-series': 3600, 'anime-info': 3600, kamus: 86400, translate: 3600, pypi: 300, pokemon: 86400,
  'dns-lookup': 60, iss: 5,
};

const LIMIT = 60;
const WINDOW_MS = 60_000;
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
  let h = hits.get(ip);
  if (!h || h.reset <= now) { h = { n: 0, reset: now + WINDOW_MS }; hits.set(ip, h); }
  h.n += 1;
  return h.n > LIMIT ? Math.ceil((h.reset - now) / 1000) : 0;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD, OPTIONS');
    return res.status(405).json({ status: false, message: 'Gunakan metode GET.' });
  }

  const url = new URL(req.url || '/', 'http://x');
  let route = url.pathname.replace(/^\/api\//, '').replace(/\/+$/, '');
  if (!Object.prototype.hasOwnProperty.call(HANDLERS, route)) route = url.searchParams.get('route') || route;
  if (!Object.prototype.hasOwnProperty.call(HANDLERS, route)) {
    return res.status(404).json({ status: false, message: 'Endpoint tidak ditemukan.' });
  }

  const q = {};
  for (const [k, v] of url.searchParams) if (k !== 'route' && !(k in q)) q[k] = v;

  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  const wait = rateLimited(`${ip}|${route}`);
  if (wait) {
    res.setHeader('Retry-After', String(wait));
    return res.status(429).json({ status: false, message: `Terlalu banyak permintaan. Coba lagi ${wait} detik lagi.` });
  }

  try {
    const out = (await extra[route]?.(q)) ?? await HANDLERS[route](q);
    const ttl = TTL[route];
    res.setHeader('Cache-Control', ttl && !q.debug ? `public, s-maxage=${ttl}, stale-while-revalidate=${ttl * 2}` : 'no-store');
    return res.status(200).json({ status: true, ...out });
  } catch (e) {
    const isApi = e instanceof ApiError;
    if (!isApi) console.error(`ext/${route}:`, e?.message || e);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(isApi ? e.status : 500).json({ status: false, message: isApi ? e.message : 'Terjadi kesalahan pada server.' });
  }
}
