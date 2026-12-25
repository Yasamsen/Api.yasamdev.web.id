// Panel admin -> "Tambah endpoint": menaruh kode handler + kode docs ke repo GitHub lewat API GitHub,
// lalu mendaftarkan handler di api/_ext/handler.js (bagian AUTO-EXT). Vercel mendeploy ulang otomatis.
// Filesystem Vercel read-only, jadi perubahan HARUS lewat commit ke repo.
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
const RESERVED = new Set(['core', 'handler', 'remote', 'local', 'more', 'publish', 'alkitab-data', 'asmaulhusna', 'index', 'registry']);
const HANDLER_DIR = 'api/_ext';
const DOCS_DIR = 'src/apis/endpoints';
const REGISTRY = `${HANDLER_DIR}/handler.js`;
export const MARK_ENTRY = '// AUTO-ENTRY';

export const cfg = () => ({
  token: String(process.env.GITHUB_PUBLISH_TOKEN || '').trim(),
  repo: String(process.env.GITHUB_REPO || 'Yasamsen/Api.yasamdev.web.id').trim(),
  base: String(process.env.GITHUB_BASE_BRANCH || 'main').trim(),
});

export function publishStatus() {
  const c = cfg();
  return { siap: !!c.token, repo: c.repo, cabang: c.base };
}

/** Validasi + analisis input tanpa menyentuh GitHub. */
export function analyze({ nama, kode, docs }) {
  const file = String(nama || '').trim().replace(/\.js$/i, '');
  if (!/^[A-Za-z][A-Za-z0-9_-]{0,40}$/.test(file)) throw new ApiError(400, 'Nama file tidak valid. Pakai huruf/angka/_/-, diawali huruf, tanpa spasi (contoh: TikTok atau TikTok.js).');
  if (RESERVED.has(file.toLowerCase())) throw new ApiError(400, `Nama "${file}" dipakai file inti. Pilih nama lain.`);
  const k = String(kode || '');
  const d = String(docs || '');
  if (!k.trim()) throw new ApiError(400, 'Kode endpoint (input 1) belum diisi.');
  if (!d.trim()) throw new ApiError(400, 'Kode pemanggil/docs (input 2) belum diisi.');
  if (k.length > MAX_CODE || d.length > MAX_CODE) throw new ApiError(400, 'Kode terlalu besar (maksimal 200 KB per input).');

  const named = k.match(/export\s+const\s+([A-Za-z_$][\w$]*)\s*=/);
  const hasDefault = /export\s+default\s/.test(k);
  if (!named && !hasDefault) throw new ApiError(400, 'Kode endpoint harus punya "export const namaExt = { ... }" (atau export default) berisi rute: { "slug": async (q) => ({ source, data }) }.');
  if (!/export\s+default\s/.test(d)) throw new ApiError(400, 'Kode docs (input 2) harus memakai "export default { ... }" atau "export default [ ... ]".');
  const slugs = [...new Set([...d.matchAll(/\bslug\s*:\s*["'`]([a-z0-9][a-z0-9-]{0,60})["'`]/g)].map((m) => m[1]))];
  if (!slugs.length) throw new ApiError(400, 'Kode docs tidak memuat satu pun "slug: \'...\'".');
  return { file, kode: k, docs: d, exportName: named ? named[1] : 'default', slugs };
}

/** Sisipkan entri loader ke handler.js (bagian AUTO-EXT). Idempoten. */
export function registerInHandler(src, file, exportName) {
  const entry = `  ['${file}', () => import('./${file}.js'), '${exportName}'],`;
  if (src.includes(`import('./${file}.js')`)) {
    // Sudah terdaftar: perbarui nama export bila berubah.
    return src.replace(new RegExp(`  \\['${file}', \\(\\) => import\\('\\./${file}\\.js'\\), '[^']*'\\],`), entry);
  }
  if (!src.includes(MARK_ENTRY)) throw new ApiError(500, `Penanda "${MARK_ENTRY}" tidak ada di ${REGISTRY}. Perbarui handler.js ke versi yang mendukung panel admin.`);
  return src.replace(MARK_ENTRY, `${entry}\n  ${MARK_ENTRY}`);
}

async function syntaxCheck(code, label) {
  let dir;
  try {
    dir = await mkdtemp(path.join(tmpdir(), 'ext-'));
    const f = path.join(dir, 'x.mjs');
    await writeFile(f, code);
    await new Promise((resolve, reject) => {
      execFile(process.execPath, ['--check', f], { timeout: 10_000 }, (err, _o, stderr) => {
        if (!err) return resolve();
        if (err.code === 'ENOENT' || err.code === 'EACCES' || err.killed) return reject(Object.assign(new Error('skip'), { skip: true }));
        const msg = String(stderr || err.message).split('\n').filter((l) => l.trim() && !l.includes(dir)).slice(0, 4).join(' | ').slice(0, 300);
        reject(new ApiError(400, `Kode ${label} punya kesalahan sintaks: ${msg}`));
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

async function gh(c, method, url, body) {
  const r = await fetch(`${API}${url}`, {
    method,
    headers: {
      Authorization: `Bearer ${c.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'samapi-admin', ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const d = await r.json().catch(() => ({}));
  return { status: r.status, ok: r.ok, d };
}
const ghFail = (what, r) => new ApiError(r.status === 401 || r.status === 403 ? 502 : 502, `GitHub menolak ${what} (HTTP ${r.status}${r.d?.message ? `: ${String(r.d.message).slice(0, 120)}` : ''}). Periksa GITHUB_PUBLISH_TOKEN dan izinnya.`);
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const enc = (p) => p.split('/').map(encodeURIComponent).join('/');

async function getFile(c, p, ref) {
  const r = await gh(c, 'GET', `/repos/${c.repo}/contents/${enc(p)}?ref=${encodeURIComponent(ref)}`);
  if (r.status === 404) return null;
  if (!r.ok) throw ghFail(`membaca ${p}`, r);
  return { sha: r.d.sha, text: Buffer.from(r.d.content || '', 'base64').toString('utf8') };
}
async function listNames(c, dir, ref) {
  const r = await gh(c, 'GET', `/repos/${c.repo}/contents/${enc(dir)}?ref=${encodeURIComponent(ref)}`);
  if (!r.ok) throw ghFail(`membaca folder ${dir}`, r);
  return (Array.isArray(r.d) ? r.d : []).map((x) => x.name);
}
async function putFile(c, p, text, branch, message, sha) {
  const r = await gh(c, 'PUT', `/repos/${c.repo}/contents/${enc(p)}`, { message, content: b64(text), branch, ...(sha ? { sha } : {}) });
  if (!r.ok) throw ghFail(`menulis ${p}`, r);
  return r.d?.commit?.html_url || '';
}

/**
 * mode: 'pr' (cabang baru + Pull Request, aman) atau 'main' (langsung commit ke cabang utama).
 * timpa: izinkan menimpa file/rute yang sudah ada.
 */
export async function publishEndpoint({ nama, kode, docs, mode = 'pr', timpa = false, conflicts = new Set() }) {
  const c = cfg();
  if (!c.token) throw new ApiError(503, 'GITHUB_PUBLISH_TOKEN belum diatur di environment Vercel.');
  const a = analyze({ nama, kode, docs });
  const direct = mode === 'main';

  const synHandler = await syntaxCheck(a.kode, 'endpoint (input 1)');
  const synDocs = await syntaxCheck(a.docs, 'pemanggil/docs (input 2)');

  const hPath = `${HANDLER_DIR}/${a.file}.js`;
  const dPath = `${DOCS_DIR}/${a.file}.js`;

  // Nama file yang sama persis hanya dengan huruf besar/kecil berbeda = file lain di Linux (dan rute ganda).
  const [hNames, dNames] = await Promise.all([listNames(c, HANDLER_DIR, c.base), listNames(c, DOCS_DIR, c.base)]);
  for (const [names, dir] of [[hNames, HANDLER_DIR], [dNames, DOCS_DIR]]) {
    const clash = names.find((n) => n.toLowerCase() === `${a.file}.js`.toLowerCase() && n !== `${a.file}.js`);
    if (clash) throw new ApiError(409, `Sudah ada ${dir}/${clash}. Pakai nama persis "${clash.replace(/\.js$/, '')}" agar menimpa file itu (centang "Timpa"), atau pilih nama lain.`);
  }
  const hExists = hNames.includes(`${a.file}.js`);
  const dExists = dNames.includes(`${a.file}.js`);
  if ((hExists || dExists) && !timpa) throw new ApiError(409, `File ${a.file}.js sudah ada. Centang "Timpa jika sudah ada" kalau memang ingin menggantinya.`);
  const bentrok = a.slugs.filter((s) => conflicts.has(s));
  if (bentrok.length && !timpa) throw new ApiError(409, `Slug sudah dipakai endpoint lain: ${bentrok.join(', ')}. Ganti slug, atau centang "Timpa" bila memang ingin menggantikannya.`);

  const reg = await getFile(c, REGISTRY, c.base);
  if (!reg) throw new ApiError(500, `${REGISTRY} tidak ditemukan di repo.`);
  const regNew = registerInHandler(reg.text, a.file, a.exportName);

  // Tentukan cabang tujuan.
  let branch = c.base;
  if (!direct) {
    const ref = await gh(c, 'GET', `/repos/${c.repo}/git/ref/heads/${encodeURIComponent(c.base)}`);
    if (!ref.ok) throw ghFail(`membaca cabang ${c.base}`, ref);
    branch = `admin/endpoint-${a.file.toLowerCase()}-${Date.now().toString(36)}`;
    const mk = await gh(c, 'POST', `/repos/${c.repo}/git/refs`, { ref: `refs/heads/${branch}`, sha: ref.d.object.sha });
    if (!mk.ok) throw ghFail('membuat cabang baru', mk);
  }

  const msg = `Admin: ${hExists || dExists ? 'perbarui' : 'tambah'} endpoint ${a.file} (${a.slugs.join(', ')})`;
  const hOld = hExists ? await getFile(c, hPath, branch) : null;
  const dOld = dExists ? await getFile(c, dPath, branch) : null;
  await putFile(c, hPath, a.kode, branch, msg, hOld?.sha);
  await putFile(c, dPath, a.docs, branch, msg, dOld?.sha);
  if (regNew !== reg.text) {
    const regCur = direct ? await getFile(c, REGISTRY, branch) : reg; // ambil sha terbaru
    await putFile(c, REGISTRY, regNew, branch, msg, regCur.sha);
  }

  let pr = null;
  if (!direct) {
    const r = await gh(c, 'POST', `/repos/${c.repo}/pulls`, {
      title: msg, head: branch, base: c.base,
      body: `Dibuat dari panel admin SamApi.\n\n- Handler: \`${hPath}\`\n- Docs: \`${dPath}\`\n- Registrasi: \`${REGISTRY}\` (bagian AUTO-EXT)\n- Slug: ${a.slugs.map((s) => `\`${s}\``).join(', ')}\n\nPeriksa preview Vercel sebelum merge.`,
    });
    if (!r.ok) throw ghFail('membuat Pull Request', r);
    pr = r.d.html_url;
  }
  return {
    mode: direct ? 'main' : 'pr', cabang: branch, pr, slugs: a.slugs, exportName: a.exportName,
    file: { handler: hPath, docs: dPath, registrasi: REGISTRY }, sintaks_dicek: !!(synHandler && synDocs),
  };
}
