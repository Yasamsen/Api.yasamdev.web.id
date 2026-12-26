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

const blockRe = (kind, label) => new RegExp(`[ \\t]*// >>> ${kind}:${label}\\n[\\s\\S]*?// <<< ${kind}:${label}\\n?`, 'g');

/** Sisipkan hasil analisis ke teks api/index.js. Fungsi murni (mudah diuji). */
export function applyToIndex(src, a, { timpa = false, extraSlugs = new Set() } = {}) {
  const lineOf = (text, token) => {
    const i = text.indexOf(token);
    if (i < 0) throw new ApiError(500, `Penanda "${token}" tidak ada di ${INDEX_PATH}. Perbarui index.js ke versi yang mendukung panel admin.`);
    return { start: text.lastIndexOf('\n', i) + 1, end: text.indexOf('\n', i) + 1 };
  };
  // bersihkan blok lama milik file yang sama (hanya bila boleh menimpa)
  const had = blockRe('AUTO-ENDPOINT', a.file).test(src) || blockRe('AUTO-CASE', a.file).test(src);
  if (had && !timpa) throw new ApiError(409, `Endpoint "${a.file}" sudah pernah ditambahkan lewat panel. Centang "Timpa jika sudah ada" untuk menggantinya.`);
  let out = src.replace(blockRe('AUTO-ENDPOINT', a.file), '').replace(blockRe('AUTO-CASE', a.file), '');

  // bentrok nama fungsi
  for (const n of a.fnNames) {
    if (new RegExp(`(?:^|[^\\w$.])function\\s+${n.replace(/\$/g, '\\$')}\\s*\\(`, 'm').test(out)) {
      throw new ApiError(409, `Nama fungsi "${n}" sudah dipakai di ${INDEX_PATH}. Beri prefix unik (mis. ${a.file.toLowerCase()}${n[0].toUpperCase()}${n.slice(1)}).`);
    }
  }
  // bentrok slug (case di router utama = semua `case` setelah penanda case)
  const caseZone = out.slice(out.indexOf(M_CASE) >= 0 ? out.indexOf(M_CASE) : 0);
  const existing = new Set([...caseZone.matchAll(/^\s*case\s+["']([^"']+)["']\s*:/gm)].map((m) => m[1]));
  const bentrok = a.cases.map((c) => c.slug).filter((s) => existing.has(s) || extraSlugs.has(s));
  if (bentrok.length && !timpa) throw new ApiError(409, `Slug sudah dipakai endpoint lain: ${[...new Set(bentrok)].join(', ')}. Ganti slug, atau centang "Timpa" bila memang ingin menggantikannya (baris case baru diletakkan paling atas sehingga menang).`);
  // fungsi yang dipanggil `case` harus ada
  for (const c of a.cases) {
    if (!a.fnNames.includes(c.fn) && !new RegExp(`function\\s+${c.fn.replace(/\$/g, '\\$')}\\s*\\(`).test(out)) throw new ApiError(400, `case "${c.slug}" memanggil ${c.fn}(), tetapi fungsi itu tidak ditemukan.`);
  }

  // import baru (lewati yang sudah ada persis)
  const have = new Set([...out.matchAll(/^import\s[^\n]*$/gm)].map((m) => normImport(m[0])));
  const newImports = [...new Set(a.imports.filter((l) => !have.has(normImport(l))))];
  if (newImports.length) { const { start } = lineOf(out, M_IMPORT); out = out.slice(0, start) + newImports.join('\n') + '\n' + out.slice(start); }
  // handler
  { const { start } = lineOf(out, M_HANDLERS); out = out.slice(0, start) + `// >>> AUTO-ENDPOINT:${a.file}\n${a.code}\n// <<< AUTO-ENDPOINT:${a.file}\n\n` + out.slice(start); }
  // case (tepat di bawah penanda; switch memakai kecocokan pertama, jadi baris baru menang)
  { const { end } = lineOf(out, M_CASE); out = out.slice(0, end) + `    // >>> AUTO-CASE:${a.file}\n${a.cases.map((c) => `    case "${c.slug}":\n      return ${c.fn}(req, res);`).join('\n')}\n    // <<< AUTO-CASE:${a.file}\n` + out.slice(end); }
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
export async function publishEndpoint({ nama, kode, docs, mode = 'pr', timpa = false, conflicts = new Set() }) {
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
  const merged = applyToIndex(idx.text, a, { timpa, extraSlugs: conflicts });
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
      body: `Dibuat dari panel admin SamApi.\n\n- Handler + case disisipkan ke \`${INDEX_PATH}\` (blok \`AUTO-ENDPOINT:${a.file}\` dan \`AUTO-CASE:${a.file}\`)\n- Docs: \`${dPath}\`\n- Slug: ${a.slugs.map((s) => `\`${s}\``).join(', ')}\n${a.imports.length ? `- Import: ${a.imports.map((i) => `\`${i}\``).join(', ')}\n` : ''}\nSintaks index.js hasil gabungan ${synIndex ? 'sudah diperiksa' : 'belum sempat diperiksa'}. Periksa preview Vercel sebelum merge.`,
    });
    if (!r.ok) throw ghFail('membuat Pull Request', r);
    pr = r.d.html_url;
  }
  return {
    mode: direct ? 'main' : 'pr', cabang: branch, pr, slugs: a.slugs, fungsi: a.cases.map((x) => x.fn), import_baru: a.imports.length,
    file: { index: INDEX_PATH, docs: dPath }, sintaks_dicek: !!(synIndex && synDocs),
  };
}
