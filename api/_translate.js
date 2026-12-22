// Terjemahan otomatis isi respons JSON ke Bahasa Indonesia (saklar di halaman admin).
// Hanya NILAI teks bernada kalimat/deskripsi yang diterjemahkan. Nama field, angka, URL, kode, ID, tanggal,
// serta field bernama (name, title, artist, dst.) tidak disentuh. Bila layanan terjemahan gagal atau lambat,
// teks asli tetap dikirim: respons tidak pernah gagal gara-gara terjemahan.
// Folder/file berawalan "_" tidak menjadi fungsi Vercel.
import crypto from "node:crypto";

const GTX = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=id&dt=t&dj=0";
const MYMEMORY = "https://api.mymemory.translated.net/get";
const MAX_STRINGS = 60;        // jumlah teks unik per respons; sisanya dibiarkan asli
const MAX_TOTAL_CHARS = 6000;  // total karakter per respons
const MAX_ONE = 800;           // satu teks lebih panjang dari ini dibiarkan asli (mis. lirik, artikel)
const MAX_BODY_BYTES = 300_000;
const MEM_MAX = 2000;
const CONCURRENCY = 6;
const mem = new Map();

// Field yang isinya nama/kode/data mentah, bukan kalimat untuk dibaca.
const SKIP_KEY = /^(id|slug|url|uri|link|href|src|image|img|thumbnail|thumb|avatar|icon|email|phone|ip|host|domain|code|kode|hash|token|key|apikey|lang|language|bahasa|currency|symbol|timezone|zona_waktu|date|tanggal|time|jam|name|nama|city|kota|username|login|title|judul|artist|artis|author|singer|album|track|channel|owner|source|sumber|endpoint|route|method|version|format|ext|mime|type|unit|satuan|filename|file|path|status|lyrics|lirik|html|transcript|subtitle|query|keyword|kata_kunci|input|word|kata|lema|term|penulis|pengarang|pembuat|lisensi|license|versi|halaman|beranda|homepage|python|diunggah|upload|uploader|publisher|penerbit|studio|teks|arab|latin|terjemahan|catatan)$/i;
const SKIP_KEY_SNAKE = /(_id|_url|_at|_code|_name)$/i;
const SKIP_KEY_CAMEL = /[a-z](Id|Url|URL|At|Code|Name)$/;

const keySkipped = (k) => !!k && (SKIP_KEY.test(k) || SKIP_KEY_SNAKE.test(k) || SKIP_KEY_CAMEL.test(k));

export function translatable(s) {
  if (typeof s !== "string") return false;
  if (s.length < 3 || s.length > MAX_ONE) return false;
  if (!/[A-Za-z]{3}/.test(s)) return false;
  if (/^(https?:|data:|www\.|mailto:|\/)/i.test(s)) return false;
  if (/^[\w.+-]+@[\w-]+\.[\w.]+$/.test(s)) return false;
  if (/^[0-9a-f-]{16,}$/i.test(s)) return false;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return false;
  if (!/\s/.test(s)) {
    if (/\d/.test(s) || /[_/\\.:@#]/.test(s)) return false;
    if (s === s.toUpperCase()) return false;
    if (/[a-z][A-Z]/.test(s)) return false;
  }
  return true;
}

const sha1 = (t) => crypto.createHash("sha1").update(t).digest("hex");
function memSet(t, v) {
  if (mem.size >= MEM_MAX) mem.delete(mem.keys().next().value);
  mem.set(t, v);
}

async function viaGoogle(text, fetchImpl, signal) {
  const r = await fetchImpl(GTX, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ q: text }).toString(), signal });
  if (!r.ok) throw new Error(`google ${r.status}`);
  const d = await r.json();
  if (!Array.isArray(d) || !Array.isArray(d[0])) throw new Error("format google");
  if (d[2] === "id") return text; // sudah Indonesia
  const out = d[0].map((s) => (Array.isArray(s) && typeof s[0] === "string" ? s[0] : "")).join("");
  if (!out.trim()) throw new Error("hasil kosong");
  return out;
}

async function viaMyMemory(text, fetchImpl, signal) {
  const r = await fetchImpl(`${MYMEMORY}?${new URLSearchParams({ q: text, langpair: "Autodetect|id" })}`, { signal });
  if (!r.ok) throw new Error(`mymemory ${r.status}`);
  const d = await r.json();
  const out = String(d?.responseData?.translatedText || "");
  if (Number(d?.responseStatus) !== 200 || !out.trim() || /MYMEMORY WARNING|INVALID/i.test(out)) throw new Error("mymemory ditolak");
  return out;
}

async function translateOne(text, fetchImpl, signal) {
  try { return await viaGoogle(text, fetchImpl, signal); } catch (e) {
    if (signal?.aborted) throw e;
    return viaMyMemory(text, fetchImpl, signal);
  }
}

// store (opsional): { get(ids) -> Map(id -> teks), set([[id, teks], ...]) } untuk cache lintas instance (MongoDB).
async function translateTexts(texts, { fetchImpl, store, timeoutMs }) {
  const result = new Map();
  const ids = new Map(texts.map((t) => [t, sha1(t)]));
  for (const t of texts) { const m = mem.get(t); if (m !== undefined) result.set(t, m); }

  const missing = texts.filter((t) => !result.has(t));
  if (missing.length && store) {
    try {
      const got = await store.get(missing.map((t) => ids.get(t)));
      for (const t of missing) { const v = got.get(ids.get(t)); if (typeof v === "string") { result.set(t, v); memSet(t, v); } }
    } catch { /* cache gagal: lanjut tanpa cache */ }
  }

  const todo = texts.filter((t) => !result.has(t));
  if (todo.length) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const fresh = [];
    let i = 0;
    const worker = async () => {
      while (i < todo.length) {
        const t = todo[i++];
        try { const v = await translateOne(t, fetchImpl, ctrl.signal); result.set(t, v); memSet(t, v); fresh.push([ids.get(t), v]); } catch { /* biarkan asli */ }
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, todo.length) }, worker));
    clearTimeout(timer);
    if (store && fresh.length) { try { await store.set(fresh); } catch { /* abaikan */ } }
  }
  return result;
}

/** Terjemahkan teks data di dalam body. Mengembalikan salinan baru; body asli tidak diubah. */
export async function translateBody(body, { fetchImpl = globalThis.fetch, store = null, timeoutMs = 3000 } = {}) {
  const raw = JSON.stringify(body);
  if (!raw || raw.length > MAX_BODY_BYTES || typeof fetchImpl !== "function") return { body, count: 0 };
  const copy = JSON.parse(raw); // salinan dalam: objek asli (mis. cache endpoint) tidak boleh berubah

  const refs = [];
  const walk = (node, key, depth) => {
    if (depth > 10 || node === null || typeof node !== "object") return;
    for (const k of Array.isArray(node) ? node.keys() : Object.keys(node)) {
      const v = node[k];
      const effKey = Array.isArray(node) ? key : k; // elemen array mengikuti nama field induknya
      if (typeof v === "string") { if (!keySkipped(effKey) && translatable(v)) refs.push([node, k, v]); }
      else walk(v, effKey, depth + 1);
    }
  };
  walk(copy, "", 0);

  const unique = [];
  let chars = 0;
  for (const [, , t] of refs) {
    if (unique.includes(t)) continue;
    if (unique.length >= MAX_STRINGS || chars + t.length > MAX_TOTAL_CHARS) continue;
    unique.push(t); chars += t.length;
  }
  if (!unique.length) return { body: copy, count: 0 };

  const map = await translateTexts(unique, { fetchImpl, store, timeoutMs });
  let count = 0;
  for (const [node, k, t] of refs) {
    const v = map.get(t);
    if (typeof v === "string" && v !== t) { node[k] = v; count++; }
  }
  return { body: copy, count };
}

/** Pasang di res: respons res.json(...) yang sukses diterjemahkan dulu; error (HTTP >= 400 / status:false) dibiarkan. */
export function installTranslate(res, opts = {}) {
  const orig = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 400 || !body || typeof body !== "object" || body.status === false) return orig(body);
    translateBody(body, opts).then((r) => r, () => null).then((r) => {
      if (r && r.count) res.setHeader("X-Translated", "id");
      orig(r ? r.body : body);
    });
    return res;
  };
}

export const _test = { keySkipped, mem };
