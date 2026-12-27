// Panel admin -> "Tambah endpoint": menyisipkan fungsi handler + baris `case` langsung ke api/index.js
// (sesuai pola proyek: semua endpoint di SATU fungsi Vercel), dan menaruh file docs di src/apis/endpoints/.
// Filesystem Vercel read-only, jadi perubahan dilakukan lewat commit ke repo GitHub; Vercel deploy ulang otomatis.
//
// Env: GITHUB_PUBLISH_TOKEN (wajib; fine-grained PAT: Contents read/write + Pull requests read/write pada repo),
//      GITHUB_REPO (default Yasamsen/Api.yasamdev.web.id), GITHUB_BASE_BRANCH (default main).
import { execFile } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ApiError } from './core.js';

const API = 'https://api.github.com';
const MAX_CODE = 200_000;
const INDEX_PATH = 'api/index.js';
const DOCS_DIR = 'src/apis/endpoints';
const RESERVED = new Set(['index', 'registry']);
export const M_IMPORT = 'AUTO-IMPORT-INSERT';
export const M_HANDLERS = 'AUTO-HANDLERS-INSERT';
export const M_OVERRIDE = 'AUTO-OVERRIDE-INSERT';
export const M_CASE = 'AUTO-CASE-INSERT';

export const cfg = () => ({
  token: String(process.env.GITHUB_PUBLISH_TOKEN || '').trim(),
  repo: String(process.env.GITHUB_REPO || 'Yasamsen/Api.yasamdev.web.id').trim(),
  base: String(process.env.GITHUB_BASE_BRANCH || 'main').trim(),
});

export function publishStatus() {
  const c = cfg();
  return { siap: !!c.token, repo: c.repo, cabang: c.base };
}

const normImport = (l) => l.replace(/\s+/g, ' ').replace(/'/g, '"').replace(/;\s*$/, '').trim();

/** Validasi + pecah input 1 (handler, import, case) dan input 2 (docs). Tidak menyentuh GitHub. */
export function analyze({ nama, kode, docs }) {
  const file = String(nama || '').trim().replace(/\.js$/i, '');
  if (!/^[A-Za-z][A-Za-z0-9_-]{0,40}$/.test(file)) throw new ApiError(400, 'Nama file tidak valid. Pakai huruf/angka/_/-, diawali huruf, tanpa spasi (contoh: TikTok atau TikTok.js).');
  if (RESERVED.has(file.toLowerCase())) throw new ApiError(400, `Nama "${file}" tidak boleh dipakai. Pilih nama lain.`);
  let code = String(kode || '');
  const d = String(docs || '');
  if (!code.trim()) throw new ApiError(400, 'Kode endpoint (input 1) belum diisi.');
  if (!d.trim()) throw new ApiError(400, 'Kode pemanggil/docs (input 2) belum diisi.');
  if (code.length > MAX_CODE || d.length > MAX_CODE) throw new ApiError(400, 'Kode terlalu besar (maksimal 200 KB per input).');
  if (/^\s*export\s/m.test(code)) throw new ApiError(400, 'Input 1 tidak boleh memakai "export". Tulis fungsi biasa: async function handleNamaEndpoint(req, res) { ... }');
  if (/\brequire\s*\(|\bmodule\.exports\b/.test(code)) throw new ApiError(400, 'Input 1 harus ESM: pakai "import", bukan require().');
  if (!/^\s*export\s+default\s/m.test(d)) throw new ApiError(400, 'Kode docs (input 2) harus memakai "export default { ... }".');

  // baris import (satu baris) dipisahkan dari badan kode
  const imports = [];
  code = code.replace(/^[ \t]*import\s[^\n]*?from\s+["'][^"']+["'];?[ \t]*$/gm, (m) => { imports.push(m.trim()); return ''; });
  // baris case ... return handleX(req, res); dipisahkan juga
  const cases = [];
  code = code.replace(/^[ \t]*case\s+(["'])([a-z0-9][a-z0-9\/_-]{0,60})\1\s*:\s*(?:\r?\n\s*)?return\s+([A-Za-z_$][\w$]*)\(\s*req\s*,\s*res\s*\)\s*;?[ \t]*$/gm, (m, _q, slug, fn) => { cases.push({ slug, fn }); return ''; });
  code = code.replace(/\n{3,}/g, '\n\n').trim();

  const fnNames = [...code.matchAll(/^[ \t]*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/gm)].map((m) => m[1]);
  const handlers = fnNames.filter((n) => /^handle/.test(n));
  if (!handlers.length) throw new ApiError(400, 'Input 1 harus memuat fungsi bernama handle..., contoh: async function handleNamaEndpoint(req, res) { ... }');

  const slugs = [...new Set([...d.matchAll(/\bslug\s*:\s*["'`]([a-z0-9][a-z0-9\/_-]{0,60})["'`]/g)].map((m) => m[1]))];
  if (!slugs.length) throw new ApiError(400, 'Kode docs tidak memuat satu pun slug: "...".');
  if (!cases.length) {
    if (slugs.length === 1 && handlers.length === 1) cases.push({ slug: slugs[0], fn: handlers[0] });
    else throw new ApiError(400, 'Tambahkan baris case di input 1, mis.: case "nama-endpoint": return handleNamaEndpoint(req, res);');
  }
  const missing = slugs.filter((s) => !cases.some((c) => c.slug === s));
  if (missing.length) throw new ApiError(400, `Slug di docs belum punya baris case: ${missing.join(', ')}.`);
  for (const c of cases) if (!fnNames.includes(c.fn) && !/^[A-Za-z_$][\w$]*$/.test(c.fn)) throw new ApiError(400, `Fungsi ${c.fn} tidak valid.`);
  return { file, code, imports, cases, slugs, fnNames };
}


// ---------- pemindai kode JS kecil (string, template, komentar, regex diperhatikan) ----------
const ID_CH = /[A-Za-z0-9_$]/;
const KW_BEFORE_REGEX = new Set(['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do', 'yield', 'await']);
function skipStr(t, i, q) { for (i++; i < t.length; i++) { if (t[i] === '\\') i++; else if (t[i] === q) return i + 1; else if (t[i] === '\n') return i + 1; } return t.length; }
function skipRegex(t, i) {
  let cls = false;
  for (i++; i < t.length; i++) {
    const c = t[i];
    if (c === '\\') i++;
    else if (c === '\n') return i;
    else if (cls) { if (c === ']') cls = false; }
    else if (c === '[') cls = true;
    else if (c === '/') { i++; while (i < t.length && /[a-z]/i.test(t[i])) i++; return i; }
  }
  return t.length;
}
function skipTpl(t, i) {
  for (i++; i < t.length; i++) {
    const c = t[i];
    if (c === '\\') i++;
    else if (c === '`') return i + 1;
    else if (c === '$' && t[i + 1] === '{') { i = scanCode(t, i + 2, '{', '}', true); if (i < 0) return t.length; }
  }
  return t.length;
}
/** Maju dari i; kembalikan indeks penutup yang menyeimbangkan pembuka (depth 0), atau -1. */
function scanCode(t, i, open, close, untilClose, stopAt = Infinity) {
  let depth = 0, prev = '', word = '';
  while (i < t.length) {
    if (i >= stopAt) { scanCode.depth = depth; return -2; }
    const ch = t[i], nx = t[i + 1];
    if (ch === '/' && nx === '/') { const e = t.indexOf('\n', i); i = e < 0 ? t.length : e; continue; }
    if (ch === '/' && nx === '*') { const e = t.indexOf('*/', i + 2); if (e < 0) return -1; i = e + 2; continue; }
    if (ch === '"' || ch === "'") { i = skipStr(t, i, ch); prev = 'v'; word = ''; continue; }
    if (ch === '`') { i = skipTpl(t, i); prev = 'v'; word = ''; continue; }
    if (ch === '/') {
      const regexOk = prev === '' || '(,=:[!&|?{};+-*%<>~^'.includes(prev) || (prev === 'w' && KW_BEFORE_REGEX.has(word));
      if (regexOk) { i = skipRegex(t, i); prev = 'v'; word = ''; continue; }
    }
    if (ID_CH.test(ch)) {
      let j = i; while (j < t.length && ID_CH.test(t[j])) j++;
      word = t.slice(i, j); prev = 'w'; i = j; continue;
    }
    if (ch === open) depth++;
    else if (ch === close) { if (depth === 0 && untilClose) return i; depth--; }
    if (!/\s/.test(ch)) { prev = ch; word = ''; }
    i++;
  }
  return -1;
}
/** Kedalaman kurung kurawal pada posisi `at` (mulai dari 0 di awal teks). */
const depthAt = (t, at) => { scanCode.depth = 0; const r = scanCode(t, 0, '{', '}', false, at); return r === -2 ? scanCode.depth : 0; };
const esc = (n) => n.replace(/[$]/g, '\\$&');
/** Cari deklarasi `function nama(` di kolom 0 dan kembalikan rentangnya yang sudah DIVERIFIKASI, atau null. */
export function findFunctionSpan(text, name) {
  const re = new RegExp(`^(?:export\\s+)?(?:async\\s+)?function\\s*\\*?\\s*${esc(name)}\\s*\\(`, 'm');
  const all = [...text.matchAll(new RegExp(re.source, 'gm'))];
  if (!all.length) return null;
  if (all.length > 1) throw new ApiError(409, `Fungsi "${name}" dideklarasikan ${all.length}x di ${INDEX_PATH}; rapikan dulu secara manual.`);
  const m = all[0];
  const start = m.index;
  const parenOpen = start + m[0].length - 1;
  const parenClose = scanCode(text, parenOpen + 1, '(', ')', true);
  const body = parenClose < 0 ? -1 : text.indexOf('{', parenClose);
  const close = body < 0 ? -1 : scanCode(text, body + 1, '{', '}', true);
  // verifikasi ganda: penutup fungsi tingkat atas harus berupa "}" di kolom 0, dan sama dengan "\n}" pertama setelah awal fungsi
  const restLine = (() => { const e = text.indexOf('\n', close); return text.slice(close + 1, e < 0 ? text.length : e); })();
  const blankAfter = /^\s*;?\s*$/.test(restLine);
  const oneLine = close > 0 && !text.slice(start, close).includes('\n');
  const firstCol0 = text.indexOf('\n}', start);
  const ok = close > 0 && blankAfter && (oneLine || (text[close - 1] === '\n' && firstCol0 >= 0 && firstCol0 + 1 === close));
  if (!ok) throw new ApiError(500, `Batas fungsi "${name}" di ${INDEX_PATH} tidak bisa dipastikan dengan aman, jadi tidak ditimpa. Ganti nama fungsi baru atau timpa manual.`);
  const nl = text[close + 1] === '\r' ? close + 3 : close + 2;
  return { start, end: Math.min(nl, text.length), openBrace: body, closeBrace: close };
}

const blockRe = (kind, label) => new RegExp(`[ \\t]*// >>> ${kind}:${label}\\n[\\s\\S]*?// <<< ${kind}:${label}\\n?`, 'g');

/** Sisipkan hasil analisis ke teks api/index.js. Fungsi murni (mudah diuji).
 *  timpa: fungsi bernama sama dan case ber-slug sama yang lama DIGANTI oleh yang baru.
 *  report: objek opsional, diisi { ditimpa:[], peringatan:[] }. */
export function applyToIndex(src, a, { timpa = false, extraSlugs = new Set(), extSlugs = new Set(), report = {} } = {}) {
  report.ditimpa = report.ditimpa || []; report.peringatan = report.peringatan || [];
  const lineOf = (text, token) => {
    const i = text.indexOf(token);
    if (i < 0) throw new ApiError(500, `Penanda "${token}" tidak ada di ${INDEX_PATH}. Perbarui index.js ke versi yang mendukung panel admin.`);
    return { start: text.lastIndexOf('\n', i) + 1, end: text.indexOf('\n', i) + 1 };
  };
  const cleanEmpty = (t) => t
    .replace(/[ \t]*\/\/ >>> (AUTO-ENDPOINT|AUTO-CASE):([\w-]+)\n\s*\/\/ <<< \1:\2\n?/g, '');
  const had = blockRe('AUTO-ENDPOINT', a.file).test(src) || blockRe('AUTO-CASE', a.file).test(src);
  if (had && !timpa) throw new ApiError(409, `Endpoint "${a.file}" sudah pernah ditambahkan lewat panel. Centang "Timpa jika sudah ada" untuk menggantinya.`);
  let out = src.replace(blockRe('AUTO-ENDPOINT', a.file), '').replace(blockRe('AUTO-CASE', a.file), '');
  if (had) report.ditimpa.push({ jenis: 'blok-panel', nama: a.file });

  // ---- fungsi bernama sama: yang lama dibuang (rentangnya diverifikasi dua kali) ----
  const routerZone = () => {
    const mi = out.indexOf(M_CASE);
    if (mi < 0) throw new ApiError(500, `Penanda "${M_CASE}" tidak ada di ${INDEX_PATH}.`);
    const sw = out.lastIndexOf('switch (routeKey) {', mi);
    if (sw < 0) throw new ApiError(500, 'switch (routeKey) tidak ditemukan sebelum penanda case.');
    const open = sw + 'switch (routeKey) '.length;
    const close = scanCode(out, open + 1, '{', '}', true);
    if (close < 0) throw new ApiError(500, 'Akhir switch (routeKey) tidak bisa ditentukan.');
    return { from: mi, to: close };
  };
  for (const n of a.fnNames) {
    const exists = new RegExp(`(?:^|[^\\w$.])function\\s*\\*?\\s*${esc(n)}\\s*\\(`, 'm').test(out);
    if (!exists) continue;
    if (!timpa) throw new ApiError(409, `Nama fungsi "${n}" sudah dipakai di ${INDEX_PATH}. Centang "Timpa" untuk menggantinya dengan yang baru, atau beri prefix unik (mis. ${a.file.toLowerCase()}${n[0].toUpperCase()}${n.slice(1)}).`);
    const span = findFunctionSpan(out, n);
    if (!span) throw new ApiError(409, `"${n}" ada di ${INDEX_PATH} tetapi bukan deklarasi fungsi tingkat atas, jadi tidak bisa ditimpa dengan aman. Ganti nama fungsi baru.`);
    const sisa = out.slice(0, span.start) + out.slice(span.end);
    const rujukan = [...sisa.matchAll(new RegExp(`(?<![\\w$.])${esc(n)}\\s*\\(`, 'g'))].length;
    const baris = out.slice(0, span.start).split('\n').length;
    out = sisa;
    report.ditimpa.push({ jenis: 'fungsi', nama: n, baris_lama: baris, dipanggil_di_tempat_lain: rujukan });
  }

  // ---- slug: case lama dibuang bila bentuknya sederhana; yang baru diletakkan paling atas ----
  for (const c of a.cases) {
    const slug = c.slug;
    const z = routerZone();
    const zone = out.slice(z.from, z.to);
    const reSimple = new RegExp(`^([ \\t]*)case "${esc(slug)}":[ \\t]*(?:\\r?\\n[ \\t]*)?return ([\\w$]+)\\(req, res\\);?[ \\t]*\\r?\\n`, 'gm');
    const reLabel = new RegExp(`^[ \\t]*case "${esc(slug)}"\\s*:`, 'gm');
    // hanya case yang langsung di bawah switch router (kedalaman 0), bukan switch bersarang
    const topOnly = (re, text) => [...text.matchAll(re)].filter((m) => depthAt(text, m.index) === 0);
    const inZone = topOnly(reLabel, zone).length > 0;
    const isExt = extSlugs.has(slug);
    if (!inZone && !isExt && !extraSlugs.has(slug)) continue;
    if (!timpa) throw new ApiError(409, `Slug "${slug}" sudah dipakai endpoint lain. Ganti slug, atau centang "Timpa" untuk menggantikannya.`);
    if (inZone) {
      const m = topOnly(reSimple, zone)[0] || null;
      const idxAbs = m ? z.from + m.index : -1;
      const before = m ? out.slice(0, idxAbs).split('\n').slice(-2, -1)[0] || '' : '';
      const grouped = /^\s*(case\s.+|default)\s*:\s*$/.test(before);
      if (m && !grouped) {
        out = out.slice(0, idxAbs) + out.slice(idxAbs + m[0].length);
        const lama = m[2];
        report.ditimpa.push({ jenis: 'case', nama: slug, fungsi_lama: lama });
        if (lama !== c.fn && !new RegExp(`(?<![\\w$.])${esc(lama)}\\s*\\(`, 'g').test(out.replace(new RegExp(`function\\s+${esc(lama)}\\s*\\(`), ''))) {
          report.peringatan.push(`Fungsi lama ${lama}() tidak dipakai lagi oleh case mana pun (tidak dihapus otomatis).`);
        }
      } else {
        report.peringatan.push(`Case lama "${slug}" berbentuk khusus/berkelompok sehingga tidak dihapus; case baru ada di paling atas dan yang pertama cocok yang dipakai.`);
      }
    }
    if (isExt) {
      const { start } = lineOf(out, M_OVERRIDE);
      if (!out.includes(`"${slug}",`)) out = out.slice(0, start) + `  "${slug}",\n` + out.slice(start);
      report.ditimpa.push({ jenis: 'modul-ext', nama: slug });
      report.peringatan.push(`Slug "${slug}" tadinya dilayani modul api/_ext; sekarang dialihkan ke case baru di index.js (modul lama tetap ada tetapi dilewati).`);
    } else if (!inZone) {
      report.peringatan.push(`Slug "${slug}" dikenal di daftar endpoint tetapi tidak ditemukan di switch router; mungkin dilayani di tempat lain. Cek setelah deploy.`);
    }
  }
  out = cleanEmpty(out);

  // fungsi yang dipanggil `case` harus ada
  for (const c of a.cases) {
    if (!a.fnNames.includes(c.fn) && !new RegExp(`function\\s+${esc(c.fn)}\\s*\\(`).test(out)) throw new ApiError(400, `case "${c.slug}" memanggil ${c.fn}(), tetapi fungsi itu tidak ditemukan.`);
  }

  // import baru (lewati yang sudah ada persis)
  const have = new Set([...out.matchAll(/^import\s[^\n]*$/gm)].map((m) => normImport(m[0])));
  const newImports = [...new Set(a.imports.filter((l) => !have.has(normImport(l))))];
  if (newImports.length) { const { start } = lineOf(out, M_IMPORT); out = out.slice(0, start) + newImports.join('\n') + '\n' + out.slice(start); }
  { const { start } = lineOf(out, M_HANDLERS); out = out.slice(0, start) + `// >>> AUTO-ENDPOINT:${a.file}\n${a.code}\n// <<< AUTO-ENDPOINT:${a.file}\n\n` + out.slice(start); }
  { const { end } = lineOf(out, M_CASE); out = out.slice(0, end) + `    // >>> AUTO-CASE:${a.file}\n${a.cases.map((c) => `    case "${c.slug}":\n      return ${c.fn}(req, res);`).join('\n')}\n    // <<< AUTO-CASE:${a.file}\n` + out.slice(end); }

  // ---- pemeriksaan akhir: tiap fungsi baru tepat 1x, tiap case baru ada ----
  for (const n of a.fnNames) {
    const k = [...out.matchAll(new RegExp(`^(?:async\\s+)?function\\s*\\*?\\s*${esc(n)}\\s*\\(`, 'gm'))].length;
    if (k !== 1) throw new ApiError(500, `Pemeriksaan akhir gagal: fungsi "${n}" muncul ${k}x setelah penggabungan. Tidak ada yang ditulis.`);
  }
  const zEnd = routerZone();
  const zoneEnd = out.slice(zEnd.from, zEnd.to);
  for (const c of a.cases) if (!new RegExp(`^[ \\t]*case "${esc(c.slug)}":`, 'm').test(zoneEnd)) throw new ApiError(500, `Pemeriksaan akhir gagal: case "${c.slug}" tidak ada di router.`);
  return out;
}

async function syntaxCheck(code, label) {
  let dir;
  try {
    dir = await mkdtemp(path.join(tmpdir(), 'ext-'));
    const f = path.join(dir, 'x.mjs');
    await writeFile(f, code);
    await new Promise((resolve, reject) => {
      execFile(process.execPath, ['--check', f], { timeout: 20_000, maxBuffer: 1 << 20 }, (err, _o, stderr) => {
        if (!err) return resolve();
        if (err.code === 'ENOENT' || err.code === 'EACCES' || err.killed) return reject(Object.assign(new Error('skip'), { skip: true }));
        const msg = String(stderr || err.message).split('\n').filter((l) => l.trim() && !l.includes(dir)).slice(0, 4).join(' | ').slice(0, 300);
        reject(new ApiError(400, `${label} punya kesalahan sintaks: ${msg}`));
      });
    });
    return true;
  } catch (e) {
    if (e?.skip) return false;
    throw e;
  } finally {
    if (dir) rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

async function gh(c, method, url, body, accept) {
  const r = await fetch(`${API}${url}`, {
    method,
    headers: {
      Authorization: `Bearer ${c.token}`, Accept: accept || 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'samapi-admin', ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const raw = await r.text();
  let d = {};
  try { d = JSON.parse(raw); } catch { d = { _raw: raw }; }
  return { status: r.status, ok: r.ok, d };
}
const ghFail = (what, r) => new ApiError(r.status === 409 ? 409 : 502, r.status === 409
  ? `${what}: file di GitHub baru saja berubah (konflik). Coba kirim lagi.`
  : `GitHub menolak ${what} (HTTP ${r.status}${r.d?.message ? `: ${String(r.d.message).slice(0, 120)}` : ''}). Periksa GITHUB_PUBLISH_TOKEN dan izinnya.`);
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const enc = (p) => p.split('/').map(encodeURIComponent).join('/');

async function getFile(c, p, ref) {
  const r = await gh(c, 'GET', `/repos/${c.repo}/contents/${enc(p)}?ref=${encodeURIComponent(ref)}`);
  if (r.status === 404) return null;
  if (!r.ok) throw ghFail(`membaca ${p}`, r);
  let text = Buffer.from(r.d.content || '', 'base64').toString('utf8');
  if (!text && r.d.size > 0) { // berkas > 1 MB: ambil lewat media type raw
    const raw = await fetch(`${API}/repos/${c.repo}/contents/${enc(p)}?ref=${encodeURIComponent(ref)}`, { headers: { Authorization: `Bearer ${c.token}`, Accept: 'application/vnd.github.raw+json', 'User-Agent': 'samapi-admin' } });
    if (!raw.ok) throw ghFail(`membaca ${p}`, { status: raw.status, d: {} });
    text = await raw.text();
  }
  return { sha: r.d.sha, text };
}
async function listNames(c, dir, ref) {
  const r = await gh(c, 'GET', `/repos/${c.repo}/contents/${enc(dir)}?ref=${encodeURIComponent(ref)}`);
  if (!r.ok) throw ghFail(`membaca folder ${dir}`, r);
  return (Array.isArray(r.d) ? r.d : []).map((x) => x.name);
}
async function putFile(c, p, text, branch, message, sha) {
  const r = await gh(c, 'PUT', `/repos/${c.repo}/contents/${enc(p)}`, { message, content: b64(text), branch, ...(sha ? { sha } : {}) });
  if (!r.ok) throw ghFail(`menulis ${p}`, r);
}

/**
 * mode: 'pr' (cabang baru + Pull Request, aman) atau 'main' (langsung commit ke cabang utama).
 * timpa: izinkan menimpa blok/docs/slug yang sudah ada.
 */
export async function publishEndpoint({ nama, kode, docs, mode = 'pr', timpa = false, conflicts = new Set(), extSlugs = new Set() }) {
  const c = cfg();
  if (!c.token) throw new ApiError(503, 'GITHUB_PUBLISH_TOKEN belum diatur di environment Vercel.');
  const a = analyze({ nama, kode, docs });
  const direct = mode === 'main';

  const synDocs = await syntaxCheck(docs, 'Kode pemanggil/docs (input 2)');

  const dPath = `${DOCS_DIR}/${a.file}.js`;
  const dNames = await listNames(c, DOCS_DIR, c.base);
  const clash = dNames.find((n) => n.toLowerCase() === `${a.file}.js`.toLowerCase() && n !== `${a.file}.js`);
  if (clash) throw new ApiError(409, `Sudah ada ${DOCS_DIR}/${clash}. Pakai nama persis "${clash.replace(/\.js$/, '')}" agar menimpa file itu (centang "Timpa"), atau pilih nama lain.`);
  const dExists = dNames.includes(`${a.file}.js`);
  if (dExists && !timpa) throw new ApiError(409, `File docs ${a.file}.js sudah ada. Centang "Timpa jika sudah ada" kalau memang ingin menggantinya.`);

  const idx = await getFile(c, INDEX_PATH, c.base);
  if (!idx) throw new ApiError(500, `${INDEX_PATH} tidak ditemukan di repo.`);
  const report = { ditimpa: [], peringatan: [] };
  const merged = applyToIndex(idx.text, a, { timpa, extraSlugs: conflicts, extSlugs, report });
  const synIndex = await syntaxCheck(merged, `${INDEX_PATH} hasil gabungan`);
  if (direct && !synIndex) throw new ApiError(400, 'Server tidak bisa memeriksa sintaks, jadi mode "Langsung ke cabang utama" ditolak. Pakai mode Pull Request.');

  let branch = c.base;
  if (!direct) {
    const ref = await gh(c, 'GET', `/repos/${c.repo}/git/ref/heads/${encodeURIComponent(c.base)}`);
    if (!ref.ok) throw ghFail(`membaca cabang ${c.base}`, ref);
    branch = `admin/endpoint-${a.file.toLowerCase()}-${Date.now().toString(36)}`;
    const mk = await gh(c, 'POST', `/repos/${c.repo}/git/refs`, { ref: `refs/heads/${branch}`, sha: ref.d.object.sha });
    if (!mk.ok) throw ghFail('membuat cabang baru', mk);
  }

  const msg = `Admin: ${dExists || idx.text.includes(`AUTO-ENDPOINT:${a.file}\n`) ? 'perbarui' : 'tambah'} endpoint ${a.file} (${a.slugs.join(', ')})`;
  const dOld = dExists ? await getFile(c, dPath, branch) : null;
  await putFile(c, INDEX_PATH, merged, branch, msg, idx.sha);
  await putFile(c, dPath, docs, branch, msg, dOld?.sha);

  let pr = null;
  if (!direct) {
    const r = await gh(c, 'POST', `/repos/${c.repo}/pulls`, {
      title: msg, head: branch, base: c.base,
      body: `Dibuat dari panel admin SamApi.\n\n- Handler + case disisipkan ke \`${INDEX_PATH}\` (blok \`AUTO-ENDPOINT:${a.file}\` dan \`AUTO-CASE:${a.file}\`)\n- Docs: \`${dPath}\`\n- Slug: ${a.slugs.map((s) => `\`${s}\``).join(', ')}\n${a.imports.length ? `- Import: ${a.imports.map((i) => `\`${i}\``).join(', ')}\n` : ''}${report.ditimpa.length ? `- Ditimpa: ${report.ditimpa.map((d) => `${d.jenis} \`${d.nama}\``).join(', ')}\n` : ''}${report.peringatan.map((w) => `- Peringatan: ${w}\n`).join('')}\nSintaks index.js hasil gabungan ${synIndex ? 'sudah diperiksa' : 'belum sempat diperiksa'}. Periksa preview Vercel sebelum merge.`,
    });
    if (!r.ok) throw ghFail('membuat Pull Request', r);
    pr = r.d.html_url;
  }
  return {
    mode: direct ? 'main' : 'pr', cabang: branch, pr, slugs: a.slugs, fungsi: a.cases.map((x) => x.fn), import_baru: a.imports.length,
    file: { index: INDEX_PATH, docs: dPath }, ditimpa: report.ditimpa, peringatan: report.peringatan, sintaks_dicek: !!(synIndex && synDocs),
  };
}
