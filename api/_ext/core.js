// Helper bersama untuk endpoint tambahan (api/_ext/handler.js). Folder berawalan "_" tidak dijadikan fungsi oleh Vercel.

export class ApiError extends Error {
  constructor(status, message) { super(message); this.name = 'ApiError'; this.status = status; }
}

export const UA = 'SamApi/1.0 (+https://api.yasamdev.web.id)';

/** fetch JSON dari layanan sumber dengan timeout & pesan error yang rapi. */
export async function getJson(url, { headers = {}, timeout = 8000, allowError = false } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json', ...headers }, signal: ctrl.signal });
    const text = await r.text();
    let data = null;
    try { data = JSON.parse(text); } catch { /* bukan JSON */ }
    if (allowError && data !== null) return data;
    if (r.status === 404) throw new ApiError(404, 'Data tidak ditemukan.');
    if (r.status === 429) throw new ApiError(429, 'Layanan sumber sedang membatasi permintaan. Coba lagi sebentar.');
    if (!r.ok || data === null) throw new ApiError(502, 'Layanan sumber tidak merespons dengan benar.');
    return data;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (e?.name === 'AbortError') throw new ApiError(504, 'Layanan sumber terlalu lama merespons.');
    throw new ApiError(502, 'Gagal menghubungi layanan sumber.');
  } finally {
    clearTimeout(timer);
  }
}

export const qs = (o) => new URLSearchParams(o).toString();
export const enc = encodeURIComponent;
export const pad2 = (n) => String(n).padStart(2, '0');

/** Tanggal hari ini menurut WIB (UTC+7). */
export function todayWIB() {
  const t = new Date(Date.now() + 7 * 3600 * 1000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

export function stripHtml(s) {
  return String(s || '')
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .trim();
}

/** Ambil parameter teks. */
export function str(q, name, { required = false, max = 200, def = '' } = {}) {
  const v = String(q[name] ?? def).trim();
  if (!v) {
    if (required) throw new ApiError(400, `Parameter "${name}" wajib diisi.`);
    return '';
  }
  if (v.length > max) throw new ApiError(400, `Parameter "${name}" terlalu panjang (maks ${max} karakter).`);
  return v;
}

/** Ambil parameter angka. */
export function num(q, name, { min = -1e15, max = 1e15, def, int = false, required = false } = {}) {
  const raw = q[name];
  if (raw === undefined || String(raw).trim() === '') {
    if (required) throw new ApiError(400, `Parameter "${name}" wajib diisi.`);
    return def;
  }
  const v = Number(String(raw).trim().replace(',', '.'));
  if (!Number.isFinite(v)) throw new ApiError(400, `Parameter "${name}" harus berupa angka.`);
  if (int && !Number.isInteger(v)) throw new ApiError(400, `Parameter "${name}" harus berupa bilangan bulat.`);
  if (v < min || v > max) throw new ApiError(400, `Parameter "${name}" harus antara ${min} dan ${max}.`);
  return v;
}

/** Parameter pilihan terbatas. */
export function oneOf(q, name, allowed, def) {
  const v = String(q[name] ?? def ?? '').trim().toLowerCase();
  if (!allowed.includes(v)) throw new ApiError(400, `Parameter "${name}" harus salah satu dari: ${allowed.join(', ')}.`);
  return v;
}

/** Cari koordinat sebuah kota/lokasi (Open-Meteo Geocoding, tanpa API key). */
export async function geocodeMany(name, count = 1) {
  const d = await getJson(`https://geocoding-api.open-meteo.com/v1/search?${qs({ name, count: String(count), language: 'id', format: 'json' })}`);
  const list = Array.isArray(d.results) ? d.results : [];
  if (!list.length) throw new ApiError(404, `Lokasi "${name}" tidak ditemukan.`);
  return list.map((p) => ({
    nama: p.name, provinsi: p.admin1 || '', negara: p.country || '', kode_negara: p.country_code || '',
    latitude: p.latitude, longitude: p.longitude, zona_waktu: p.timezone || '', populasi: p.population ?? null,
  }));
}

export async function geocode(name) {
  return (await geocodeMany(name, 1))[0];
}
