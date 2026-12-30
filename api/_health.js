// Pemeriksaan kesehatan endpoint (bukan Serverless Function: berawalan "_").
// Dipakai api/index.js untuk: panel admin (tab Kesehatan), cron harian, dan label di halaman docs.
//
// Prinsip: sebuah endpoint dianggap HIDUP bila dipanggil dengan contoh request-nya lalu menjawab sukses
// dan isinya wajar. MATI hanya bila memang gagal di sisi server/sumber (timeout, 5xx, status:false, rute hilang).
// Jawaban 400/401/403/422 berarti CONTOH-nya yang kurang (bukan endpoint-nya mati), jadi dilaporkan terpisah
// agar tidak ada alarm palsu.
import crypto from "node:crypto";

export const HEALTH_HEADER = "x-health-check";
export const HEALTH_STATES = ["hidup", "mati", "perlu-contoh", "dimatikan", "dilewati"];
export const HISTORY_MAX = 30;
const SLUG_RE = /^[a-z0-9][a-z0-9/_-]{0,60}$/;
const SLOW_MS = 8000;

export const healthToken = (secret) => crypto.createHmac("sha256", String(secret)).update("samapi-health-v1").digest("hex");

export function healthTokenOk(secret, supplied) {
  if (!secret || !supplied) return false;
  const a = Buffer.from(healthToken(secret));
  const b = Buffer.from(String(supplied));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function validSlug(slug) { return typeof slug === "string" && SLUG_RE.test(slug) && !slug.includes("//") && !slug.includes(".."); }

/** Query hanya boleh berupa "a=b&c=d" tanpa karakter kontrol; apikey/token tidak pernah dikirim. */
export function cleanQuery(query) {
  let q = String(query || "").trim().replace(/^\?/, "");
  if (q.length > 1500 || /[\r\n\0]/.test(q)) return null;
  const sp = new URLSearchParams(q);
  for (const k of ["apikey", "api_key", "token", "x-api-key"]) sp.delete(k);
  return sp.toString();
}

const short = (s, n = 160) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const msgOf = (j) => short(j && typeof j === "object" ? (j.message || j.error || j.msg || (typeof j.data === "string" ? j.data : "")) : "");

/** Ubah hasil panggilan menjadi { state, code, message, slow }. Fungsi murni. */
export function classify({ status = 0, ctype = "", json, text = "", error = "", timedOut = false, ms = 0, bytes = 0 }) {
  const slow = ms > SLOW_MS;
  if (timedOut) return { state: "mati", code: 0, message: "Timeout: tidak menjawab dalam batas waktu.", slow: true };
  if (error) return { state: "mati", code: 0, message: short(`Gagal tersambung: ${error}`), slow };
  const m = msgOf(json) || short(text, 120);
  if (json && json.error_by_admin) return { state: "dimatikan", code: status, message: m || "Dimatikan oleh admin.", slow };
  if (status === 404 && json && json.message === "Endpoint tidak ditemukan") return { state: "mati", code: 404, message: "Rute tidak ada di router (404).", slow };
  if (status >= 500) return { state: "mati", code: status, message: m || `HTTP ${status}`, slow };
  if (status === 429) return { state: "mati", code: 429, message: m || "Sumber membatasi permintaan (429).", slow };
  if (status === 401 || status === 403) return { state: "perlu-contoh", code: status, message: m || `HTTP ${status}: butuh kunci/izin.`, slow };
  if (status >= 400) return { state: "perlu-contoh", code: status, message: m || `HTTP ${status}: contoh request kurang tepat.`, slow };
  if (status < 200 || status >= 300) return { state: "mati", code: status, message: m || `HTTP ${status}`, slow };
  // 2xx
  if (/json/i.test(ctype) || (json && typeof json === "object")) {
    if (!json || typeof json !== "object") return { state: "mati", code: status, message: "Respons bukan JSON yang valid.", slow };
    if (json.status === false || json.success === false || json.ok === false) return { state: "mati", code: status, message: m || "Handler menjawab status:false.", slow };
    if (!Array.isArray(json) && Object.keys(json).length === 0) return { state: "mati", code: status, message: "Respons kosong.", slow };
    return { state: "hidup", code: status, message: "", slow };
  }
  if (/^(image|video|audio)\//i.test(ctype) || /pdf|zip|octet-stream|font/i.test(ctype)) {
    return bytes === 0 && !/octet-stream/i.test(ctype)
      ? { state: "mati", code: status, message: "Respons media kosong.", slow }
      : { state: "hidup", code: status, message: "", slow };
  }
  if (text || bytes) return { state: "hidup", code: status, message: "", slow };
  return { state: "mati", code: status, message: "Respons kosong.", slow };
}

/** Panggil satu endpoint lewat HTTP ke dirinya sendiri dengan header internal. */
export async function probeEndpoint({ origin, slug, query = "", token, fetchFn = globalThis.fetch, timeoutMs = 25000 }) {
  if (!validSlug(slug)) throw Object.assign(new Error("Slug tidak valid."), { status: 400 });
  const q = cleanQuery(query);
  if (q === null) throw Object.assign(new Error("Query tidak valid."), { status: 400 });
  const url = `${String(origin).replace(/\/+$/, "")}/api/${slug}${q ? `?${q}` : ""}`;
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  const t0 = Date.now();
  let r = { status: 0, ctype: "", json: undefined, text: "", error: "", timedOut: false, bytes: 0 };
  try {
    const res = await fetchFn(url, {
      method: "GET", redirect: "follow", signal: ac.signal,
      headers: { [HEALTH_HEADER]: token, Accept: "application/json, */*;q=0.5", "User-Agent": "SamApi-Health/1" },
    });
    r.status = res.status;
    r.ctype = String(res.headers?.get?.("content-type") || "");
    if (/json|text\//i.test(r.ctype)) {
      const body = await res.text();
      r.bytes = body.length;
      if (/json/i.test(r.ctype)) { try { r.json = JSON.parse(body); } catch { r.text = body.slice(0, 200); } } else r.text = body.slice(0, 200);
    } else {
      // media/biner: cukup baca sedikit lalu batalkan, supaya tidak mengunduh file besar
      const reader = res.body?.getReader?.();
      if (reader) { const first = await reader.read(); r.bytes = first?.value?.length || 0; try { await reader.cancel(); } catch { /* abaikan */ } }
      else r.bytes = Number(res.headers?.get?.("content-length") || 0);
    }
  } catch (e) {
    if (e?.name === "AbortError") r.timedOut = true; else r.error = short(e?.cause?.code || e?.message || e, 100);
  } finally { clearTimeout(timer); }
  const ms = Date.now() - t0;
  return { ...classify({ ...r, ms }), ms };
}

/** Gabungkan hasil baru ke catatan lama (riwayat, runtun gagal, terakhir hidup). Murni. */
export function mergeHealth(prev, res, req = {}, now = Date.now()) {
  const p = prev || {};
  const hist = [...(p.history || []), { t: now, s: res.state, ms: res.ms ?? 0 }].slice(-HISTORY_MAX);
  const counts = res.state !== "dimatikan" && res.state !== "dilewati";
  return {
    state: res.state, code: res.code ?? 0, ms: res.ms ?? 0, message: res.message || "", slow: !!res.slow,
    checkedAt: now,
    lastOkAt: res.state === "hidup" ? now : p.lastOkAt || 0,
    fails: res.state === "mati" ? (p.fails || 0) + 1 : counts ? 0 : p.fails || 0,
    history: hist,
    req: { method: req.method || p.req?.method || "GET", query: req.query ?? p.req?.query ?? "" },
  };
}

/** Ringkasan kecil untuk publik (tanpa riwayat, tanpa contoh request). */
export const publicView = (h) => ({ s: h.state, ms: h.ms, at: h.checkedAt, up: h.lastOkAt || 0, slow: !!h.slow });
