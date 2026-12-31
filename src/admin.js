import './index.css';
import { apiDefinitions } from './apis/registry.js';
import { toggleTheme, getTheme } from './theme.js';
import { esc, icon, refreshIcons } from './utils.js';
import { resetSnippetCache } from './snippet.js';

const $app = document.getElementById('app');
const $toast = document.getElementById('toast');
const LIST = apiDefinitions.map((a) => ({ key: a.endpoint.replace(/^\/api\//, ''), name: a.name, category: a.category, path: a.endpoint, ic: a.icon }));

let token = sessionStorage.getItem('admin_token') || '';
let S = null; let tab = 'endpoint'; let q = ''; let cat = ''; let newKey = '';

function toast(t) {
  $toast.textContent = t;
  $toast.classList.remove('opacity-0', 'translate-y-4');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => $toast.classList.add('opacity-0', 'translate-y-4'), 1800);
}

async function call(path, body) {
  const r = await fetch('/api/admin/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: body ? JSON.stringify(body) : undefined
  });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && token) logout();
  if (!r.ok) throw new Error(d.message || 'Permintaan gagal (' + r.status + ')');
  return d;
}
function logout() { token = ''; sessionStorage.removeItem('admin_token'); S = null; SN = null; UL = null; H.items = null; H.stop = true; AE.info = null; editing = null; render(); }

const UNITS = { second: 'detik', minute: 'menit', hour: 'jam', day: 'hari' };
const tile = (c, fg = '#14102b') => `style="--tile:rgb(var(--${c}));--tile-fg:${fg}"`;
const logo = `<span class="flex items-center gap-2.5"><span class="logo-mark"><img src="/favicon.png?v=2" alt="SamApi" /></span><span class="font-display text-[21px] leading-none">Sam<span class="text-gold">Api</span> <span class="text-dim">Admin</span></span></span>`;
const themeBtn = () => `<button id="th" class="chip !flex items-center justify-center !px-0 w-9" aria-label="Ganti tema">${icon(getTheme() === 'dark' ? 'Sun' : 'Moon', 'h-4 w-4')}</button>`;

function renderLogin(msg = '') {
  $app.innerHTML = `<main class="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
    <div class="mb-5 flex items-center justify-between">${logo}${themeBtn()}</div>
    <form id="f" class="card page-enter p-6">
      <div class="flex items-center gap-3"><span class="iconbox h-11 w-11" ${tile('yellow')}>${icon('Lock', 'h-5 w-5')}</span>
        <div><h1 class="font-display text-2xl leading-tight">Masuk admin</h1><p class="text-xs text-muted">Hanya untuk pengelola API.</p></div></div>
      <label class="mt-5 block text-xs font-extrabold" for="pw">Password</label>
      <input class="input mt-1.5" type="password" id="pw" autocomplete="current-password" required autofocus>
      <p id="m" class="mt-2 min-h-[1.25rem] text-xs font-bold text-red" role="alert">${esc(msg)}</p>
      <button class="btn btn-gold mt-2 w-full">Masuk</button>
    </form></main>`;
  bindTheme(); refreshIcons();
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault();
    const m = document.getElementById('m'); m.textContent = '';
    try {
      const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: document.getElementById('pw').value }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message || 'Gagal masuk');
      token = d.token; sessionStorage.setItem('admin_token', token);
      await load();
    } catch (err) { m.textContent = err.message; }
  };
}

async function load() { try { S = await call('state'); render(); } catch (err) { renderLogin(err.message); } }

function rowHtml(e) {
  const r = S.endpoints[e.key] || { status: 'ok', message: '', locked: false };
  const err = r.status === 'error';
  const lim = r.limit;
  const tr = r.translate || '';
  return `<div class="grid items-center gap-3 border-b-2 hair px-4 py-3 last:border-0 md:grid-cols-[minmax(0,1.3fr)_9rem_minmax(0,1.5fr)_auto]" data-k="${esc(e.key)}">
    <div class="flex min-w-0 items-center gap-3"><span class="iconbox h-9 w-9 shrink-0" ${tile(err ? 'red' : r.locked ? 'yellow' : 'lilac')}>${icon(e.ic, 'h-4 w-4')}</span>
      <div class="min-w-0"><div class="flex flex-wrap items-center gap-1.5"><b class="truncate text-sm">${esc(e.name)}</b>${err ? '<span class="badge" style="background:rgb(var(--red))">Error</span>' : ''}${r.locked ? '<span class="badge" style="background:rgb(var(--yellow))">Dikunci</span>' : ''}${lim ? `<span class="badge" style="background:rgb(var(--lilac))">${lim.max}/${UNITS[lim.per]}</span>` : ''}${tr === 'on' ? '<span class="badge" style="background:rgb(var(--green))">ID</span>' : tr === 'off' ? '<span class="badge" style="background:rgb(var(--lilac))">EN</span>' : ''}</div>
      <span class="block truncate font-mono text-[11px] text-dim">${esc(e.path)}</span></div></div>
    <select class="input !h-10 !text-xs" data-f="status" aria-label="Status ${esc(e.name)}"><option value="ok" ${err ? '' : 'selected'}>Normal</option><option value="error" ${err ? 'selected' : ''}>Error</option></select>
    <input class="input !h-10 !text-xs" type="text" data-f="message" maxlength="300" placeholder="${err ? 'Pesan untuk pengguna' : 'Pesan jika error (opsional)'}" value="${esc(r.message)}" aria-label="Pesan ${esc(e.name)}">
    <button class="chip ${r.locked ? 'is-active' : ''}" data-f="locked" aria-pressed="${r.locked}">${icon(r.locked ? 'Lock' : 'LockOpen', 'h-3.5 w-3.5')}${r.locked ? 'Dikunci' : 'Kunci'}</button>
    <div class="flex flex-wrap items-center gap-2 md:col-span-full md:pl-12"><span class="text-[11px] font-extrabold text-dim">${icon('Gauge', 'mr-1 inline h-3.5 w-3.5')}Batas per pengguna</span>
      <input class="input !h-9 !w-24 !text-xs" type="number" min="1" max="1000000" inputmode="numeric" data-f="limit-max" placeholder="Tanpa" value="${lim ? lim.max : ''}" aria-label="Batas permintaan ${esc(e.name)}">
      <span class="text-xs text-muted">permintaan per</span>
      <select class="input !h-9 !w-28 !text-xs" data-f="limit-per" aria-label="Satuan waktu ${esc(e.name)}">${Object.entries(UNITS).map(([v, l]) => `<option value="${v}" ${(lim?.per || 'minute') === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <span class="ml-2 text-[11px] font-extrabold text-dim">${icon('Languages', 'mr-1 inline h-3.5 w-3.5')}Bahasa respons</span>
      <select class="input !h-9 !w-48 !text-xs" data-f="translate" aria-label="Bahasa respons ${esc(e.name)}"><option value="" ${tr ? '' : 'selected'}>Ikuti pengaturan global</option><option value="on" ${tr === 'on' ? 'selected' : ''}>Selalu Indonesia</option><option value="off" ${tr === 'off' ? 'selected' : ''}>Asli (tanpa terjemah)</option></select></div></div>`;
}

function statCard(label, n, ic, c) {
  return `<article class="card flex items-center gap-3 p-4"><span class="iconbox h-11 w-11 shrink-0" ${tile(c)}>${icon(ic, 'h-5 w-5')}</span><div><div class="font-display text-3xl leading-none">${n}</div><div class="mt-1 text-xs font-bold text-muted">${label}</div></div></article>`;
}

function render() {
  if (!token || !S) return renderLogin();
  const cats = [...new Set(LIST.map((e) => e.category))];
  const nErr = Object.values(S.endpoints).filter((r) => r.status === 'error').length;
  const nLck = Object.values(S.endpoints).filter((r) => r.locked).length;
  const shown = LIST.filter((e) => (!cat || e.category === cat) && (!q || (e.name + e.path).toLowerCase().includes(q.toLowerCase())));
  const lockedList = LIST.filter((e) => S.endpoints[e.key]?.locked);
  $app.innerHTML = `<main class="mx-auto max-w-5xl px-4 pb-20 pt-5 sm:px-6">
  <header class="mb-6 flex flex-wrap items-center justify-between gap-3">${logo}
    <div class="flex items-center gap-2">${themeBtn()}<a class="chip !inline-flex items-center" href="/">${icon('ExternalLink', 'h-3.5 w-3.5')}Lihat situs</a><button class="chip" id="out">${icon('LogOut', 'h-3.5 w-3.5')}Keluar</button></div></header>
  ${S.persistent ? '' : `<div class="card page-enter mb-5 flex items-start gap-3 p-4" style="background:rgb(var(--yellow));color:rgb(var(--on-light))">${icon('TriangleAlert', 'mt-0.5 h-5 w-5 shrink-0')}<p class="text-sm font-bold">URLDATABASE belum diatur, jadi pengaturan hanya tersimpan di memori dan bisa hilang saat server restart. Isi URLDATABASE (MongoDB) di Vercel agar permanen.</p></div>`}
  <nav class="tabnav mb-4" id="tabnav" aria-label="Bagian admin"><button class="chip ${tab === 'endpoint' ? 'is-active' : ''}" data-tab="endpoint">Endpoint</button><button class="chip ${tab === 'health' ? 'is-active' : ''}" data-tab="health">Kesehatan</button><button class="chip ${tab === 'keys' ? 'is-active' : ''}" data-tab="keys">API key</button><button class="chip ${tab === 'snippet' ? 'is-active' : ''}" data-tab="snippet">Snippet</button><button class="chip ${tab === 'users' ? 'is-active' : ''}" data-tab="users">Pengguna</button><button class="chip ${tab === 'add' ? 'is-active' : ''}" data-tab="add">Tambah endpoint</button></nav>
  ${tab === 'health' ? '' : `<section class="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">${statCard('Total endpoint', LIST.length, 'Layers', 'gold2')}${statCard('Sedang error', nErr, 'ShieldAlert', 'red')}${statCard('Dikunci', nLck, 'Lock', 'yellow')}${statCard('API key', S.keys.length, 'KeyRound', 'green')}</section>`}
  ${tab === 'endpoint' ? `
  <section class="card mb-4 flex flex-wrap items-center justify-between gap-3 p-4"><div class="flex min-w-0 items-center gap-3"><span class="iconbox h-10 w-10 shrink-0" ${tile(S.settings?.translate ? 'green' : 'lilac')}>${icon('Languages', 'h-5 w-5')}</span>
    <div class="min-w-0"><b class="text-sm">Terjemahkan respons ke Bahasa Indonesia</b><p class="text-xs leading-5 text-muted">Teks deskriptif dari sumber (mis. kondisi cuaca, ringkasan) diterjemahkan otomatis. Nama, URL, angka, dan kode tidak diubah. Bila layanan terjemahan gagal, teks asli tetap dikirim. Pengguna bisa menambah <code class="font-mono">?bahasa=en</code> untuk teks asli.</p></div></div>
    <button class="chip ${S.settings?.translate ? 'is-active' : ''}" id="trg" aria-pressed="${!!S.settings?.translate}">${icon('Languages', 'h-3.5 w-3.5')}${S.settings?.translate ? 'Aktif untuk semua' : 'Nonaktif'}</button></section>
  <div class="mb-4 grid gap-3 sm:grid-cols-[1fr_14rem]"><input class="input" type="search" id="q" placeholder="Cari endpoint" value="${esc(q)}" aria-label="Cari endpoint"><select class="input" id="cat" aria-label="Kategori"><option value="">Semua kategori</option>${cats.map((c) => `<option ${c === cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
  <section class="card" id="list">${shown.map(rowHtml).join('') || '<p class="p-6 text-sm text-muted">Tidak ada endpoint yang cocok. Ubah kata kunci atau kategori.</p>'}</section>
  <p class="mt-3 text-xs leading-5 text-muted">Perubahan tersimpan otomatis. Endpoint berstatus Error menjawab pengguna dengan HTTP 503 dan pesan di atas. Endpoint yang dikunci butuh API key. Batas permintaan dihitung per alamat IP, atau per API key kalau pengguna memakai key; lewat batas, pengguna mendapat HTTP 429. Admin yang login tetap bisa mengakses semuanya. Bahasa respons per endpoint mengalahkan pengaturan global: pilih "Asli" untuk endpoint yang hasil terjemahannya kurang pas atau yang memang sudah berbahasa Indonesia.</p>` : tab === 'health' ? healthTab() : tab === 'snippet' ? snippetTab() : tab === 'users' ? usersTab() : tab === 'add' ? addTab() : `
  <section class="card mb-5 p-5"><div class="flex items-center justify-between gap-2"><h2 class="font-display text-lg">Permintaan key</h2>${RQ ? `<span class="chip">${RQ.filter((r) => r.status === 'pending').length} menunggu</span>` : ''}</div>
    ${rqErr ? `<p class="mt-3 text-sm text-red">${esc(rqErr)}</p>` : RQ === null ? '<p class="mt-3 text-sm text-muted">Memuat…</p>' : RQ.filter((r) => r.status === 'pending').map((r) => `<div class="mt-3 rounded-2xl border-[2.5px] border-ink p-3"><div class="flex flex-wrap items-start justify-between gap-2"><div class="min-w-0"><b class="text-sm">${esc(r.name || '(tanpa nama)')}</b> <span class="text-xs text-muted">${esc(r.email)}</span><p class="mt-1 text-xs leading-5">${esc(r.reason)}</p><p class="mt-1 text-[11px] text-muted">${ago(r.createdAt)}</p></div><div class="flex gap-2"><button class="chip" data-rq-ok="${esc(r.id)}">${icon('Check', 'h-3.5 w-3.5')}Setujui</button><button class="chip" style="background:rgb(var(--red));color:#fff" data-rq-no="${esc(r.id)}">${icon('X', 'h-3.5 w-3.5')}Tolak</button></div></div></div>`).join('') || '<p class="mt-3 text-sm text-muted">Tidak ada permintaan yang menunggu.</p>'}
    <p class="mt-3 text-xs leading-5 text-muted">Menyetujui membuat key khusus (cakupan semua endpoint) yang langsung tampil di profil pengguna. Key itu juga muncul di daftar di bawah dan bisa dinonaktifkan atau dihapus kapan saja.</p></section>
  <section class="card mb-5 p-5"><h2 class="font-display text-lg">Buat API key</h2>
    <div class="mt-3 grid gap-3 sm:grid-cols-[1fr_16rem_auto]"><input class="input" type="text" id="kn" maxlength="60" placeholder="Nama key, mis. Aplikasi Budi" aria-label="Nama key"><select class="input" id="ks" aria-label="Cakupan"><option value="*">Semua endpoint terkunci</option><option value="pick">Pilih endpoint tertentu</option></select><button class="btn btn-gold" id="kc">${icon('Plus', 'h-4 w-4')}Buat key</button></div>
    <div id="pick" hidden class="mt-3 max-h-48 overflow-auto rounded-2xl border-[2.5px] border-ink p-3">${lockedList.length ? lockedList.map((e) => `<label class="flex items-center gap-2 py-1 text-sm font-bold"><input type="checkbox" class="h-4 w-4 accent-[rgb(var(--gold2))]" value="${esc(e.key)}">${esc(e.name)}</label>`).join('') : '<p class="text-sm text-muted">Belum ada endpoint yang dikunci. Kunci dulu di tab Endpoint.</p>'}</div>
    ${newKey ? `<div class="mt-4 rounded-2xl border-[2.5px] border-ink p-3" style="background:rgb(var(--lilac));color:rgb(var(--on-light))"><p class="text-xs font-extrabold">Salin key ini sekarang. Tidak akan ditampilkan lagi.</p><div class="mt-2 flex items-center gap-2"><code class="min-w-0 flex-1 break-all rounded-xl border-2 border-ink bg-white px-3 py-2 font-mono text-xs">${esc(newKey)}</code><button class="btn btn-gold btn-sm" id="cp">${icon('Copy', 'h-4 w-4')}Salin</button></div></div>` : ''}</section>
  <section class="card">${S.keys.map((k) => `<div class="flex flex-wrap items-center justify-between gap-3 border-b-2 hair px-4 py-3 last:border-0"><div class="flex min-w-0 items-center gap-3"><span class="iconbox h-9 w-9 shrink-0" ${tile(k.active ? 'green' : 'lilac')}>${icon('KeyRound', 'h-4 w-4')}</span><div class="min-w-0"><div class="flex items-center gap-1.5"><b class="truncate text-sm">${esc(k.name)}</b>${k.active ? '' : '<span class="badge" style="background:rgb(var(--red))">Nonaktif</span>'}</div><span class="block truncate font-mono text-[11px] text-dim">${esc(k.prefix)}… · ${k.scopes.includes('*') ? 'semua endpoint terkunci' : esc(k.scopes.join(', '))}</span></div></div>
    <div class="flex gap-2"><button class="chip" data-kt="${k.id}">${k.active ? 'Nonaktifkan' : 'Aktifkan'}</button><button class="chip" style="background:rgb(var(--red));color:#fff" data-kd="${k.id}" aria-label="Hapus ${esc(k.name)}">${icon('Trash2', 'h-3.5 w-3.5')}Hapus</button></div></div>`).join('') || '<p class="p-6 text-sm text-muted">Belum ada API key. Buat key di atas untuk mengizinkan aplikasi memakai endpoint yang dikunci.</p>'}</section>
  <p class="mt-3 text-xs text-muted">Pengguna memakai key lewat <code class="font-mono">?apikey=KEY</code> atau header <code class="font-mono">x-api-key</code>.</p>`}
  </main>`;
  bind(); bindTheme(); refreshIcons();
  const tn = document.getElementById('tabnav'); const ta = tn?.querySelector('.is-active');
  if (tn && ta) tn.scrollLeft = Math.max(0, ta.offsetLeft - (tn.clientWidth - ta.offsetWidth) / 2);
  if (tab === 'snippet' && SN === null && !snBusy) loadSnippets();
  if (tab === 'users' && UL === null && !ulBusy) loadUsers();
  if (tab === 'keys' && RQ === null && !rqBusy) loadRequests();
  if (tab === 'add' && AE.info === null && !AE.loadingInfo) loadAddInfo();
  if (tab === 'health' && H.items === null && !H.busy) loadHealth();
}

function bindTheme() { document.getElementById('th').onclick = () => { toggleTheme(); S && token ? render() : renderLogin(); }; }

async function act(path, body, ok) {
  try { S = await call(path, body); if (S.new_key) newKey = S.new_key; render(); if (ok) toast(ok); } catch (err) { toast(err.message); }
}

function bind() {
  document.getElementById('out').onclick = logout;
  document.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; newKey = ''; render(); }));
  if (tab === 'endpoint') {
    const qi = document.getElementById('q');
    qi.oninput = () => { q = qi.value; const pos = qi.selectionStart; render(); const n = document.getElementById('q'); n.focus(); n.setSelectionRange(pos, pos); };
    document.getElementById('cat').onchange = (e) => { cat = e.target.value; render(); };
    document.querySelectorAll('#list [data-k]').forEach((row) => {
      const save = (lockToggle) => {
        const status = row.querySelector('[data-f=status]').value;
        const message = row.querySelector('[data-f=message]').value.trim();
        const lockBtn = row.querySelector('[data-f=locked]');
        const locked = lockToggle ? lockBtn.getAttribute('aria-pressed') !== 'true' : lockBtn.getAttribute('aria-pressed') === 'true';
        if (status === 'error' && !message) { toast('Isi pesan untuk pengguna dulu.'); row.querySelector('[data-f=message]').focus(); return; }
        const lm = row.querySelector('[data-f=limit-max]').value.trim();
        const limit = lm ? { max: Number(lm), per: row.querySelector('[data-f=limit-per]').value } : null;
        const translate = row.querySelector('[data-f=translate]').value;
        act('endpoint', { slug: row.dataset.k, status, message, locked, limit, translate }, 'Tersimpan');
      };
      row.querySelector('[data-f=status]').onchange = () => save(false);
      row.querySelector('[data-f=message]').onchange = () => save(false);
      row.querySelector('[data-f=limit-max]').onchange = () => save(false);
      row.querySelector('[data-f=limit-per]').onchange = () => save(false);
      row.querySelector('[data-f=translate]').onchange = () => save(false);
      row.querySelector('[data-f=locked]').onclick = () => save(true);
    });
    document.getElementById('trg').onclick = () => act('settings', { translate: !S.settings?.translate }, S.settings?.translate ? 'Terjemahan dimatikan' : 'Terjemahan diaktifkan');
  } else if (tab === 'snippet') {
    bindSnippet();
  } else if (tab === 'users') {
    bindUsers();
  } else if (tab === 'health') {
    bindHealth();
  } else if (tab === 'add') {
    bindAdd();
  } else {
    document.getElementById('ks').onchange = (e) => { document.getElementById('pick').hidden = e.target.value !== 'pick'; };
    document.getElementById('kc').onclick = () => {
      const name = document.getElementById('kn').value.trim();
      if (!name) return toast('Isi nama key dulu.');
      const pickMode = document.getElementById('ks').value === 'pick';
      const scopes = pickMode ? [...document.querySelectorAll('#pick input:checked')].map((i) => i.value) : ['*'];
      if (pickMode && !scopes.length) return toast('Pilih minimal satu endpoint.');
      act('key/create', { name, scopes }, 'Key dibuat');
    };
    document.querySelectorAll('[data-rq-ok]').forEach((b) => (b.onclick = () => { const note = prompt('Catatan untuk pengguna (opsional):', '') ; if (note === null) return; decideRequest(b.dataset.rqOk, 'approve', note); }));
    document.querySelectorAll('[data-rq-no]').forEach((b) => (b.onclick = () => { const note = prompt('Alasan penolakan (opsional):', ''); if (note === null) return; decideRequest(b.dataset.rqNo, 'reject', note); }));
    document.getElementById('cp')?.addEventListener('click', () => navigator.clipboard?.writeText(newKey).then(() => toast('Tersalin')));
    document.querySelectorAll('[data-kt]').forEach((b) => (b.onclick = () => act('key/toggle', { id: b.dataset.kt }, 'Diperbarui')));
    document.querySelectorAll('[data-kd]').forEach((b) => (b.onclick = () => { if (confirm('Hapus key ini? Aplikasi yang memakainya akan ditolak.')) act('key/delete', { id: b.dataset.kd }, 'Key dihapus'); }));
  }
}


/* =========================================================
   TAB SNIPPET — tambah / ubah / hapus (token admin yang sama)
   ========================================================= */
let SN = null; let snBusy = false; let snErr = ''; let snQ = ''; let editing = null; let snSaving = false;
const SN_CATS = ['Downloader', 'Scraper', 'Bot WhatsApp', 'AI & ML', 'Canvas', 'REST API', 'Utility', 'Tools'];
const SN_LANGS = ['javascript', 'typescript', 'python', 'bash', 'html', 'css', 'json', 'php'];

async function snCall(path, { method = 'GET', body } = {}) {
  const r = await fetch('/api/snippet/' + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: body ? JSON.stringify(body) : undefined
  });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && token) logout();
  if (!r.ok || d.status === false) throw new Error(d.message || 'Permintaan gagal (' + r.status + ')');
  return d;
}

async function loadSnippets() {
  snBusy = true; snErr = '';
  try { SN = (await snCall('list')).data || []; } catch (e) { SN = []; snErr = e.message; }
  snBusy = false;
  if (tab === 'snippet' && S) render();
}

const snDate = (v) => (v ? new Date(v).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

function snippetTab() {
  const list = (SN || []).filter((c) => !snQ || `${c.title} ${c.category} ${c.language}`.toLowerCase().includes(snQ.toLowerCase()));
  const rows = list.map((c) => `<div class="grid items-center gap-3 border-b-2 hair px-4 py-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_auto]" data-sid="${esc(c.id)}">
      <div class="flex min-w-0 items-center gap-3"><span class="iconbox h-9 w-9 shrink-0" ${tile('lilac')}>${icon('Code', 'h-4 w-4')}</span>
        <div class="min-w-0"><b class="block truncate text-sm">${esc(c.title)}</b>
        <span class="block truncate text-[11px] text-dim">${esc(c.category || 'Lainnya')} · ${esc(c.language || 'text')} · ${c.views || 0} dilihat · ${c.copies || 0} disalin${c.updatedAt ? ' · ' + snDate(c.updatedAt) : ''}</span></div></div>
      <div class="flex gap-2"><a class="chip !inline-flex items-center" href="/#/snippet/${encodeURIComponent(c.slug || c.id)}" target="_blank" rel="noopener" aria-label="Buka ${esc(c.title)}">${icon('ExternalLink', 'h-3.5 w-3.5')}</a><button class="chip" data-sedit="${esc(c.id)}">${icon('Pencil', 'h-3.5 w-3.5')}Edit</button><button class="chip" style="background:rgb(var(--red));color:#fff" data-sdel="${esc(c.id)}" aria-label="Hapus ${esc(c.title)}">${icon('Trash2', 'h-3.5 w-3.5')}</button></div></div>`).join('');
  const empty = SN === null || snBusy ? '<p class="p-6 text-sm text-muted">Memuat snippet…</p>'
    : snErr ? `<p class="p-6 text-sm font-bold text-red">${esc(snErr)}</p>`
    : `<p class="p-6 text-sm text-muted">${SN.length ? 'Tidak ada snippet yang cocok.' : 'Belum ada snippet. Klik “Snippet baru” untuk menambahkan yang pertama.'}</p>`;
  return `<div class="mb-4 grid gap-3 sm:grid-cols-[1fr_auto]"><input class="input" type="search" id="sq" placeholder="Cari judul, kategori, bahasa" value="${esc(snQ)}" aria-label="Cari snippet"><button class="btn btn-gold" id="snew">${icon('Plus', 'h-4 w-4')}Snippet baru</button></div>
  <section class="card" id="slist">${rows || empty}</section>
  <p class="mt-3 text-xs leading-5 text-muted">Snippet tampil di halaman publik <a class="font-bold text-gold underline" href="/#/snippet" target="_blank" rel="noopener">/#/snippet</a>. Ambil kode mentah lewat <code class="font-mono">curl -sL ${esc(location.origin)}/raw/&lt;slug&gt;</code>.</p>
  ${editing ? snippetForm() : ''}`;
}

function snippetForm() {
  const e = editing; const isNew = !e.id;
  const f = (id, label, val, attrs = '', list = '') => `<div><label class="block text-xs font-extrabold" for="${id}">${label}</label><input class="input mt-1.5" id="${id}" value="${esc(val)}" ${attrs} ${list ? `list="${list}"` : ''}></div>`;
  return `<div class="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="sft">
    <div class="absolute inset-0 bg-ink/60" data-sclose></div>
    <form id="sform" class="card page-enter relative flex max-h-[94vh] w-full max-w-2xl flex-col !rounded-b-none sm:!rounded-3xl">
      <div class="flex items-center justify-between gap-3 border-b-2 hair px-5 py-4"><h2 id="sft" class="font-display text-xl">${isNew ? 'Snippet baru' : 'Edit snippet'}</h2><button type="button" class="iconbtn" data-sclose aria-label="Tutup">${icon('X', 'h-4 w-4')}</button></div>
      <div class="grid flex-1 gap-3.5 overflow-y-auto px-5 py-4">
        ${f('s-title', 'Judul', e.title, 'maxlength="120" required placeholder="Contoh: YouTube Music Downloader"')}
        <div class="grid gap-3.5 sm:grid-cols-2">${f('s-category', 'Kategori', e.category, 'maxlength="40" placeholder="Scraper"', 'dc')}${f('s-language', 'Bahasa', e.language, 'maxlength="40" placeholder="javascript"', 'dl')}</div>
        <datalist id="dc">${SN_CATS.map((c) => `<option value="${c}">`).join('')}</datalist><datalist id="dl">${SN_LANGS.map((c) => `<option value="${c}">`).join('')}</datalist>
        ${f('s-install', 'Perintah install (opsional)', e.install, 'maxlength="200" placeholder="npm i axios cheerio"')}
        ${f('s-description', 'Deskripsi (opsional)', e.description, 'maxlength="500" placeholder="Satu atau dua kalimat tentang fungsinya"')}
        <div><label class="block text-xs font-extrabold" for="s-code">Isi kode</label><textarea id="s-code" required spellcheck="false" placeholder="Tempel source code di sini…" class="input mt-1.5 !h-56 !rounded-2xl !py-3 font-mono !text-xs" style="resize:vertical;line-height:1.6;white-space:pre;overflow:auto">${esc(e.code)}</textarea><span class="mt-1 block text-[11px] text-dim" id="s-cnt"></span></div>
      </div>
      <div class="flex flex-col-reverse gap-2.5 border-t-2 hair px-5 py-4 sm:flex-row sm:justify-end"><button type="button" class="btn btn-ghost btn-sm" data-sclose>Batal</button><button class="btn btn-gold btn-sm" id="s-save" ${snSaving ? 'disabled' : ''}>${snSaving ? 'Menyimpan…' : isNew ? 'Simpan' : 'Simpan perubahan'}</button></div>
    </form></div>`;
}

function bindSnippet() {
  const $ = (id) => document.getElementById(id);
  const qi = $('sq');
  if (qi) qi.oninput = () => { snQ = qi.value; const pos = qi.selectionStart; render(); const n = $('sq'); n.focus(); n.setSelectionRange(pos, pos); };
  const blank = { id: '', title: '', category: '', language: '', install: '', description: '', code: '' };
  $('snew')?.addEventListener('click', () => { editing = { ...blank }; render(); $('s-title')?.focus(); });

  document.querySelectorAll('[data-sedit]').forEach((b) => (b.onclick = async () => {
    b.disabled = true;
    try {
      const { data } = await snCall('item?id=' + encodeURIComponent(b.dataset.sedit));
      editing = { id: data.id, title: data.title || '', category: data.category || '', language: data.language || '', install: data.install || '', description: data.description || '', code: data.code || '' };
      render();
    } catch (err) { toast(err.message); b.disabled = false; }
  }));

  document.querySelectorAll('[data-sdel]').forEach((b) => (b.onclick = async () => {
    const c = SN.find((x) => x.id === b.dataset.sdel);
    if (!confirm(`Hapus “${c?.title || 'snippet'}”? Tindakan ini tidak bisa dibatalkan.`)) return;
    try { await snCall('delete', { method: 'POST', body: { id: b.dataset.sdel } }); SN = SN.filter((x) => x.id !== b.dataset.sdel); resetSnippetCache(); render(); toast('Snippet dihapus'); }
    catch (err) { toast(err.message); }
  }));

  if (!editing) return;
  const map = { 's-title': 'title', 's-category': 'category', 's-language': 'language', 's-install': 'install', 's-description': 'description', 's-code': 'code' };
  const count = () => { const v = $('s-code').value; $('s-cnt').textContent = `${v ? v.split('\n').length : 0} baris · ${v.length.toLocaleString('id-ID')} karakter`; };
  for (const [id, key] of Object.entries(map)) $(id).oninput = () => { editing[key] = $(id).value; if (id === 's-code') count(); };
  count();
  const close = () => { if (snSaving) return; editing = null; render(); };
  document.querySelectorAll('[data-sclose]').forEach((el) => (el.onclick = close));
  $('sform').onkeydown = (ev) => { if (ev.key === 'Escape') close(); if ((ev.ctrlKey || ev.metaKey) && ev.key === 's') { ev.preventDefault(); $('sform').requestSubmit(); } };
  $('sform').onsubmit = async (ev) => {
    ev.preventDefault();
    const e = editing; snSaving = true; $('s-save').disabled = true; $('s-save').textContent = 'Menyimpan…';
    try {
      await snCall('save', { method: 'POST', body: { id: e.id || undefined, title: e.title, category: e.category, language: e.language, install: e.install, description: e.description, code: e.code } });
      toast(e.id ? 'Perubahan disimpan' : 'Snippet ditambahkan');
      editing = null; snSaving = false; resetSnippetCache(); SN = null; await loadSnippets();
    } catch (err) { snSaving = false; toast(err.message); render(); }
  };
}


/* =========================================================
   TAB PENGGUNA — daftar akun Google, limit harian, blokir
   ========================================================= */
let RQ = null; let rqBusy = false; let rqErr = '';
let UL = null; let ulBusy = false; let ulErr = ''; let ulQ = ''; let ulDefault = 100;

async function ulCall(path, { method = 'GET', body } = {}) {
  const r = await fetch('/api/auth/' + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && token) logout();
  if (!r.ok || d.status === false) throw new Error(d.message || 'Permintaan gagal (' + r.status + ')');
  return d;
}
async function loadRequests() {
  rqBusy = true; rqErr = '';
  try { RQ = (await ulCall('admin-requests')).data || []; } catch (e) { RQ = []; rqErr = e.message; }
  rqBusy = false;
  if (tab === 'keys' && S) render();
}
async function decideRequest(id, action, note) {
  try { await ulCall('admin-request', { method: 'POST', body: { id, action, note } }); toast(action === 'approve' ? 'Disetujui, key khusus dibuat' : 'Ditolak'); }
  catch (e) { toast(e.message); }
  await loadRequests();
  try { S = await call('state'); } catch { /* biarkan */ }
  if (tab === 'keys') render();
}
async function loadUsers() {
  ulBusy = true; ulErr = '';
  try { const d = await ulCall('admin-users'); UL = d.data || []; ulDefault = d.defaultLimit || 100; } catch (e) { UL = []; ulErr = e.message; }
  ulBusy = false;
  if (tab === 'users' && S) render();
}

/* =========================================================
   TAB TAMBAH ENDPOINT — kode masuk ke repo GitHub, Vercel deploy otomatis
   ========================================================= */
const AE = { nama: '', kode: '', docs: '', timpa: true, mode: 'pr', busy: false, info: null, loadingInfo: false, res: null, err: '' };
const AE_TPL_HANDLER = [
  '// Input 1: fungsi handler + baris case. Tanpa export. Beri prefix unik pada fungsi bantu.',
  'async function handleContoh(req, res) {',
  '  try {',
  '    const kata = String(req.query?.q || "").trim();',
  '    if (!kata) {',
  '      return res.status(400).json({',
  '        status: false,',
  '        message: "Parameter q wajib diisi.",',
  '        error: \'example: "/api/contoh?q=halo"\'',
  '      });',
  '    }',
  '    return res.status(200).json({ status: true, source: "Nama sumber", data: { hasil: kata } });',
  '  } catch (error) {',
  '    return res.status(500).json({ status: false, message: "Gagal memproses permintaan.", error: error.message });',
  '  }',
  '}',
  '',
  'case "contoh": return handleContoh(req, res);',
].join('\n');
const AE_TPL_DOCS = [
  'export default {',
  '  slug: "contoh",',
  '  name: "Contoh Endpoint",',
  '  description: "Deskripsi singkat endpoint.",',
  '  category: "Tools",',
  '  method: "GET",',
  '  endpoint: "/api/contoh",',
  '  icon: "Zap",',
  '  parameters: [{ name: "q", type: "string", required: true, description: "Kata kunci", example: "halo" }],',
  '  responseExample: { status: true, source: "Nama sumber", data: { hasil: "halo" } },',
  '  responseFields: [{ name: "data.hasil", type: "string", description: "Hasil" }],',
  '  exampleRequest: "https://api.yasamdev.web.id/api/contoh?q=halo"',
  '};',
].join('\n');

async function loadAddInfo() {
  AE.loadingInfo = true;
  try { AE.info = await call('tambah-endpoint/status'); } catch (e) { AE.info = { siap: false, error: e.message }; }
  AE.loadingInfo = false;
  if (tab === 'add' && S) render();
}

function addTab() {
  const i = AE.info;
  const status = i === null ? '<span class="badge">Memeriksa…</span>'
    : i.siap ? `<span class="badge" style="background:rgb(var(--green))">Siap · ${esc(i.repo)} · ${esc(i.cabang)}</span>`
      : `<span class="badge" style="background:rgb(var(--red));color:#fff">Belum siap</span>`;
  const warn = i && !i.siap ? `<div class="card mb-4 flex items-start gap-3 p-4" style="background:rgb(var(--yellow));color:rgb(var(--on-light))">${icon('TriangleAlert', 'mt-0.5 h-5 w-5 shrink-0')}<p class="text-sm font-bold">${i.error ? esc(i.error) : 'Env <code class="font-mono">GITHUB_PUBLISH_TOKEN</code> belum diatur di Vercel. Buat fine-grained token GitHub untuk repo ini (Contents: read &amp; write, Pull requests: read &amp; write), isi sebagai env, lalu deploy ulang.'}</p></div>` : '';
  const r = AE.res;
  const result = r ? `<div class="card mt-4 p-4" style="background:rgb(var(--green));color:rgb(var(--on-light))"><b class="text-sm">${r.mode === 'pr' ? 'Pull Request dibuat' : 'Commit masuk ke cabang utama'}</b>
    <p class="mt-1 text-xs leading-5">Slug: <code class="font-mono">${esc(r.slugs.join(', '))}</code>${r.sintaks_dicek ? ' · sintaks lolos pemeriksaan' : ' · sintaks tidak sempat diperiksa di server'}<br>${esc(r.file.index)} · ${esc(r.file.docs)}${r.import_baru ? ` · ${r.import_baru} import baru` : ''}</p>
    ${(r.ditimpa || []).length ? `<p class="mt-2 text-xs leading-5"><b>Ditimpa:</b> ${(r.ditimpa || []).map((d) => `${esc(d.jenis)} <code class="font-mono">${esc(d.nama)}</code>`).join(', ')}</p>` : ''}
    ${(r.peringatan || []).map((w) => `<p class="mt-1 text-xs leading-5 text-amber-700">⚠ ${esc(w)}</p>`).join('')}
    ${r.pr ? `<a class="btn btn-gold btn-sm mt-3 !inline-flex" href="${esc(r.pr)}" target="_blank" rel="noopener">${icon('ExternalLink', 'h-4 w-4')}Buka Pull Request</a><p class="mt-2 text-xs">Merge PR itu agar endpoint aktif. Vercel membuat preview-nya otomatis.</p>` : '<p class="mt-2 text-xs">Vercel sedang deploy otomatis (sekitar 1–2 menit). Setelah itu endpoint aktif dan docs-nya muncul.</p>'}</div>` : '';
  return `${warn}<section class="card p-5"><div class="flex flex-wrap items-center justify-between gap-2"><h2 class="font-display text-lg">Tambah endpoint</h2>${status}</div>
    <p class="mt-1 text-xs leading-5 text-muted">Isi nama file dan dua kode. <b>Input 1</b> (fungsi <code class="font-mono">async function handleNamaEndpoint(req, res)</code> + baris <code class="font-mono">case "slug": return handleNamaEndpoint(req, res);</code>) disisipkan otomatis ke <code class="font-mono">api/index.js</code>: fungsi di bagian handler, baris case di dalam <code class="font-mono">switch (routeKey)</code>, dan baris <code class="font-mono">import ...</code> bila ada. <b>Input 2</b> (<code class="font-mono">export default { slug, name, ... }</code>) disimpan di <code class="font-mono">src/apis/endpoints/NAMA.js</code>. Baris case boleh dikosongkan bila hanya ada satu fungsi dan satu slug.</p>
    <div class="mt-4 grid gap-3">
      <label class="block text-xs font-extrabold">Nama file<input class="input mt-1" id="ae-n" maxlength="42" placeholder="mis. TikTok atau TikTok.js" value="${esc(AE.nama)}" autocomplete="off" spellcheck="false"></label>
      <label class="block text-xs font-extrabold">Input 1 — kode endpoint (fungsi handler + baris case)<textarea class="input mt-1 font-mono text-xs" id="ae-k" rows="14" spellcheck="false" placeholder="async function handleNamaEndpoint(req, res) { ... }&#10;case &quot;nama-endpoint&quot;: return handleNamaEndpoint(req, res);">${esc(AE.kode)}</textarea></label>
      <label class="block text-xs font-extrabold">Input 2 — kode pemanggil / dokumentasi (TikTok.js)<textarea class="input mt-1 font-mono text-xs" id="ae-d" rows="14" spellcheck="false" placeholder="export default { slug, name, description, category, method, endpoint, parameters, ... };">${esc(AE.docs)}</textarea></label>
      <div class="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <label class="block text-xs font-extrabold">Cara menerbitkan<select class="input mt-1" id="ae-m"><option value="pr" ${AE.mode === 'pr' ? 'selected' : ''}>Buat Pull Request dulu (aman, ada preview Vercel)</option><option value="main" ${AE.mode === 'main' ? 'selected' : ''}>Langsung ke cabang utama (otomatis deploy)</option></select></label>
        <label class="flex items-center gap-2 pb-2 text-sm font-bold"><input type="checkbox" id="ae-o" class="h-4 w-4 accent-[rgb(var(--gold2))]" ${AE.timpa ? 'checked' : ''}>Timpa jika sudah ada <span class="font-normal opacity-70">(fungsi, case &amp; docs bernama sama diganti yang baru)</span></label></div>
      <div class="flex flex-wrap gap-2"><button class="btn btn-gold" id="ae-go" ${AE.busy ? 'disabled' : ''}>${icon('Rocket', 'h-4 w-4')}${AE.busy ? 'Mengirim…' : 'Tambahkan endpoint'}</button><button class="btn btn-ghost" id="ae-ex" type="button">${icon('FileCode', 'h-4 w-4')}Isi contoh</button></div>
      ${AE.err ? `<p class="text-sm font-bold text-red">${esc(AE.err)}</p>` : ''}
    </div>${result}</section>
    <p class="mt-3 text-xs leading-5 text-muted">Kode ini berjalan di server produksi dengan akses ke environment dan database, jadi hanya tempel kode yang Anda percaya. Sintaks index.js hasil gabungan diperiksa sebelum dikirim, tetapi kesalahan saat dijalankan (mis. variabel tak terdefinisi) tidak terdeteksi: pakai Pull Request dan cek preview Vercel dulu. Nama fungsi atau slug yang sudah dipakai ditolak kecuali "Timpa" dicentang. Paket npm baru tidak dipasang otomatis; tambahkan sendiri ke package.json.</p>`;
}

function bindAdd() {
  const $ = (id) => document.getElementById(id);
  $('ae-n').oninput = (e) => { AE.nama = e.target.value; };
  $('ae-k').oninput = (e) => { AE.kode = e.target.value; };
  $('ae-d').oninput = (e) => { AE.docs = e.target.value; };
  $('ae-m').onchange = (e) => { AE.mode = e.target.value; };
  $('ae-o').onchange = (e) => { AE.timpa = e.target.checked; };
  $('ae-ex').onclick = () => {
    if ((AE.kode.trim() || AE.docs.trim()) && !confirm('Ganti isi kedua kotak dengan contoh?')) return;
    AE.kode = AE_TPL_HANDLER; AE.docs = AE_TPL_DOCS; if (!AE.nama) AE.nama = 'Contoh'; render();
  };
  $('ae-go').onclick = async () => {
    if (!AE.nama.trim() || !AE.kode.trim() || !AE.docs.trim()) { AE.err = 'Nama file, input 1, dan input 2 wajib diisi.'; AE.res = null; render(); return; }
    if (AE.mode === 'main' && !confirm('Kode akan langsung masuk ke cabang utama dan dideploy ke produksi tanpa tinjauan. Lanjutkan?')) return;
    AE.busy = true; AE.err = ''; AE.res = null; render();
    try {
      AE.res = await call('tambah-endpoint', { nama: AE.nama, kode: AE.kode, docs: AE.docs, mode: AE.mode, timpa: AE.timpa, existing: LIST.map((e) => e.key) });
    } catch (e) { AE.err = e.message; }
    AE.busy = false; render();
  };
}

function usersTab() {
  const list = (UL || []).filter((u) => !ulQ || `${u.name} ${u.email}`.toLowerCase().includes(ulQ.toLowerCase()));
  const rows = list.map((u) => {
    const pct = Math.min(100, Math.round((u.used / u.limit) * 100));
    return `<div class="grid items-center gap-3 border-b-2 hair px-4 py-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div class="flex min-w-0 items-center gap-3">${u.picture ? `<img src="${esc(u.picture)}" alt="" referrerpolicy="no-referrer" class="h-10 w-10 shrink-0 rounded-full border-2 border-ink object-cover">` : `<span class="iconbox h-10 w-10 shrink-0" ${tile('lilac')}>${icon('User', 'h-4 w-4')}</span>`}
        <div class="min-w-0"><b class="block truncate text-sm">${esc(u.name)}${u.banned ? ' <span class="badge" style="background:rgb(var(--red));color:#fff">diblokir</span>' : ''}</b>
        <span class="block truncate text-[11px] text-dim">${esc(u.email)}</span>
        <span class="mt-1 block text-[11px] text-muted">${u.used} / ${u.limit} hari ini (${pct}%) · total ${u.total}${u.customLimit ? ' · limit khusus' : ''}</span>
        <span class="mt-0.5 block text-[11px] text-muted">Req key: ${u.keyReqMax ? `diizinkan ${u.keyReqUsed} / ${u.keyReqMax} kali` : 'belum diizinkan'}</span></div></div>
      <div class="flex gap-2"><button class="chip" data-ulimit="${esc(u.id)}" data-cur="${u.customLimit || 0}">${icon('Gauge', 'h-3.5 w-3.5')}Limit</button><button class="chip" data-ureq="${esc(u.id)}" data-max="${u.keyReqMax || 0}" data-used="${u.keyReqUsed || 0}">${icon('KeyRound', 'h-3.5 w-3.5')}Req key</button><button class="chip" data-uban="${esc(u.id)}" data-banned="${u.banned ? 1 : 0}" ${u.banned ? '' : 'style="background:rgb(var(--red));color:#fff"'}>${u.banned ? 'Buka blokir' : 'Blokir'}</button></div></div>`;
  }).join('');
  const empty = UL === null || ulBusy ? '<p class="p-6 text-sm text-muted">Memuat pengguna…</p>'
    : ulErr ? `<p class="p-6 text-sm font-bold text-red">${esc(ulErr)}</p>`
    : `<p class="p-6 text-sm text-muted">${UL.length ? 'Tidak ada pengguna yang cocok.' : 'Belum ada yang login.'}</p>`;
  return `<div class="mb-4 grid gap-3 sm:grid-cols-[1fr_auto]"><input class="input" type="search" id="uq" placeholder="Cari nama atau email" value="${esc(ulQ)}" aria-label="Cari pengguna"><button class="btn btn-ghost" id="urefresh">${icon('RefreshCw', 'h-4 w-4')}Muat ulang</button></div>
  <section class="card" id="ulist">${rows || empty}</section>
  <p class="mt-3 text-xs leading-5 text-muted">${UL ? UL.length : 0} pengguna · limit bawaan <b>${ulDefault}</b> request/hari (env <code class="font-mono">USER_DAILY_LIMIT</code>). “Limit” mengatur batas khusus per user; isi 0 untuk kembali ke bawaan. “Req key” memberi hak mengajukan key khusus dan membatasi berapa kali (0 = tidak boleh); tiap pengajuan, termasuk yang ditolak, memakai satu jatah.</p>`;
}

function bindUsers() {
  const $ = (id) => document.getElementById(id);
  const qi = $('uq');
  if (qi) qi.oninput = () => { ulQ = qi.value; const pos = qi.selectionStart; render(); const n = $('uq'); n.focus(); n.setSelectionRange(pos, pos); };
  $('urefresh')?.addEventListener('click', () => { UL = null; render(); });
  document.querySelectorAll('[data-ulimit]').forEach((b) => (b.onclick = async () => {
    const v = prompt('Limit request per hari untuk user ini (0 = pakai bawaan ' + ulDefault + '):', b.dataset.cur);
    if (v === null) return;
    try { await ulCall('admin-user', { method: 'POST', body: { id: b.dataset.ulimit, limit: Number(v) } }); toast('Limit diperbarui'); UL = null; render(); }
    catch (err) { toast(err.message); }
  }));
  document.querySelectorAll('[data-ureq]').forEach((b) => (b.onclick = async () => {
    const used = Number(b.dataset.used) || 0;
    const v = prompt('Berapa kali user ini boleh mengajukan key khusus? (0 = tidak diizinkan, maksimal 100). Sudah terpakai: ' + used, b.dataset.max);
    if (v === null) return;
    const body = { id: b.dataset.ureq, keyReqMax: Number(v) };
    if (used > 0 && Number(v) > 0 && confirm('Reset hitungan terpakai (' + used + ') ke 0 juga?')) body.resetKeyReq = true;
    try { await ulCall('admin-user', { method: 'POST', body }); toast(Number(v) ? 'Jatah req key diperbarui' : 'Izin req key dicabut'); UL = null; render(); }
    catch (err) { toast(err.message); }
  }));
  document.querySelectorAll('[data-uban]').forEach((b) => (b.onclick = async () => {
    const ban = b.dataset.banned !== '1';
    if (ban && !confirm('Blokir user ini? Dia tidak bisa memakai endpoint sampai dibuka kembali.')) return;
    try { await ulCall('admin-user', { method: 'POST', body: { id: b.dataset.uban, banned: ban } }); toast(ban ? 'User diblokir' : 'Blokir dibuka'); UL = null; render(); }
    catch (err) { toast(err.message); }
  }));
}

/* =========================================================
   KESEHATAN ENDPOINT
   Admin menekan "Cek semua": tiap endpoint dipanggil server dengan contoh request dari docs-nya.
   Hidup = menjawab sukses & isinya wajar. Mati = gagal di server/sumber. Perlu contoh = 400/401/403
   (contoh request kurang, bukan tanda endpoint mati). Hasil juga tampil publik di halaman docs.
   ========================================================= */
const API_BY_KEY = new Map(apiDefinitions.map((a) => [a.endpoint.replace(/^\/api\//, ''), a]));
const H = { items: null, cron: false, busy: false, running: false, stop: false, done: 0, total: 0, filter: 'all', q: '' };
const HSTATE = {
  hidup: { label: 'Hidup', c: 'green', ic: 'CircleCheck' },
  mati: { label: 'Mati', c: 'red', ic: 'CircleX' },
  'perlu-contoh': { label: 'Perlu contoh', c: 'yellow', ic: 'CircleHelp' },
  dimatikan: { label: 'Dimatikan admin', c: 'lilac', ic: 'Ban' },
  dilewati: { label: 'Tidak dicek', c: 'lilac', ic: 'CircleMinus' },
  belum: { label: 'Belum dicek', c: 'lilac', ic: 'Clock' },
};
const HORDER = { mati: 0, 'perlu-contoh': 1, belum: 2, hidup: 3, dimatikan: 4, dilewati: 5 };
const stateOf = (key) => (H.items?.[key]?.state || 'belum');

/** Contoh request untuk sebuah endpoint, diambil dari metadata docs. */
function healthSpec(a) {
  if (!a) return { skip: true, reason: 'Metadata docs tidak ditemukan.' };
  const method = String(a.method || 'GET').toUpperCase();
  if (method !== 'GET') return { skip: true, method, reason: `Endpoint ${method} (butuh body/file) tidak dicek otomatis.` };
  if ((a.parameters || []).some((p) => p.type === 'file')) return { skip: true, reason: 'Butuh upload file, tidak dicek otomatis.' };
  let qs = '';
  try { const m = String(a.exampleRequest || '').match(/https?:\/\/\S+/); if (m) qs = new URL(m[0]).search.slice(1); } catch { /* pakai parameter */ }
  if (!qs) {
    const sp = new URLSearchParams();
    for (const p of a.parameters || []) {
      if (!p.required) continue;
      const ex = p.example;
      if (ex == null || ex === '' || typeof ex === 'object') return { skip: true, reason: `Parameter wajib "${p.name}" belum punya contoh di docs.` };
      sp.set(p.name, String(ex));
    }
    qs = sp.toString();
  }
  return { query: qs, method: 'GET' };
}

function ago(ts) {
  if (!ts) return '—';
  const d = Math.max(0, Date.now() - ts), m = Math.round(d / 60000);
  if (m < 1) return 'baru saja';
  if (m < 60) return `${m} mnt lalu`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} jam lalu` : `${Math.round(h / 24)} hari lalu`;
}

function spark(item) {
  const hs = (item?.history || []).slice(-20);
  if (!hs.length) return '';
  const col = { hidup: 'green', mati: 'red', 'perlu-contoh': 'yellow' };
  return `<span class="inline-flex items-end gap-[2px]" aria-label="Riwayat ${hs.length} pemeriksaan terakhir">${hs.map((x) => `<i style="display:block;width:5px;height:12px;border-radius:2px;background:rgb(var(--${col[x.s] || 'lilac'}));opacity:${x.s === 'dilewati' || x.s === 'dimatikan' ? 0.35 : 1}"></i>`).join('')}</span>`;
}

function healthRow(e) {
  const it = H.items?.[e.key];
  const st = HSTATE[stateOf(e.key)];
  const busy = H.pending?.has(e.key);
  const meta = it && it.state !== 'dilewati' && it.state !== 'dimatikan' ? `${it.ms} ms${it.slow ? ' · lambat' : ''} · ${ago(it.checkedAt)}` : it ? ago(it.checkedAt) : '';
  const last = it && it.state === 'mati' && it.lastOkAt ? ` · terakhir hidup ${ago(it.lastOkAt)}` : '';
  const fails = it && it.state === 'mati' && it.fails > 1 ? ` · gagal ${it.fails}x berturut-turut` : '';
  return `<div class="grid items-center gap-3 border-b-2 hair px-4 py-3 last:border-0 md:grid-cols-[minmax(0,1.4fr)_9.5rem_minmax(0,1.6fr)_auto]" data-hk="${esc(e.key)}">
    <div class="flex min-w-0 items-center gap-3"><span class="iconbox h-9 w-9 shrink-0" ${tile(st.c)}>${icon(st.ic, 'h-4 w-4')}</span><div class="min-w-0"><b class="block truncate text-sm">${esc(e.name)}</b><code class="block truncate font-mono text-[11px] text-dim">${esc(e.path)}</code></div></div>
    <div class="text-xs font-extrabold" style="color:rgb(var(--${st.c === 'lilac' ? 'muted' : st.c === 'yellow' ? 'warn' : st.c === 'green' ? 'ok' : 'red'}))">${busy ? 'Memeriksa…' : esc(st.label)}<div class="mt-1">${spark(it)}</div></div>
    <div class="min-w-0 text-xs leading-5 text-muted"><div>${esc(meta)}${esc(last)}${esc(fails)}</div>${it?.message ? `<div class="truncate" title="${esc(it.message)}">${esc(it.message)}</div>` : ''}</div>
    <button class="chip" data-hcheck="${esc(e.key)}" ${busy ? 'disabled' : ''}>${icon('RefreshCw', 'h-3.5 w-3.5')}Cek</button></div>`;
}

function healthShown() {
  const q = H.q.trim().toLowerCase();
  return LIST.filter((e) => (H.filter === 'all' || stateOf(e.key) === H.filter) && (!q || (e.name + e.path).toLowerCase().includes(q)))
    .sort((a, b) => HORDER[stateOf(a.key)] - HORDER[stateOf(b.key)] || a.name.localeCompare(b.name));
}
const hcount = (st) => LIST.filter((e) => stateOf(e.key) === st).length;

function healthSummary() {
  const last = Math.max(0, ...Object.values(H.items || {}).map((x) => x.checkedAt || 0));
  return `${statCard('Hidup', hcount('hidup'), 'CircleCheck', 'green')}${statCard('Mati', hcount('mati'), 'CircleX', 'red')}${statCard('Perlu contoh', hcount('perlu-contoh'), 'CircleHelp', 'yellow')}${statCard('Belum dicek', hcount('belum'), 'Clock', 'lilac')}
    <p class="col-span-full text-xs text-muted">${last ? `Pemeriksaan terakhir ${ago(last)}.` : 'Belum ada pemeriksaan.'}</p>`;
}

function healthTab() {
  const chips = [['all', 'Semua'], ['mati', 'Mati'], ['perlu-contoh', 'Perlu contoh'], ['hidup', 'Hidup'], ['belum', 'Belum dicek'], ['dilewati', 'Tidak dicek']];
  return `<section class="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4" id="hl-sum">${H.items ? healthSummary() : ''}</section>
  <section class="card mb-4 flex flex-wrap items-center justify-between gap-3 p-4"><div class="min-w-0"><b class="text-sm">Kesehatan endpoint</b>
    <p class="text-xs leading-5 text-muted">Setiap endpoint dipanggil dengan contoh request dari docs-nya (tidak memakai kuota dan tidak masuk statistik). Hasilnya juga terlihat developer di halaman docs: label "Mati" hanya muncul setelah gagal 2x berturut-turut. ${H.cron ? 'Pemeriksaan ulang otomatis berjalan tiap hari.' : '<b>Pemeriksaan otomatis harian belum aktif</b>: isi env CRON_SECRET di Vercel lalu deploy ulang.'}</p></div>
    <div class="flex flex-wrap gap-2"><button class="chip is-active" id="hl-all" ${H.running ? 'hidden' : ''}>${icon('Activity', 'h-3.5 w-3.5')}Cek semua</button><button class="chip" id="hl-bad" ${H.running ? 'hidden' : ''}>${icon('RefreshCw', 'h-3.5 w-3.5')}Ulangi yang mati</button><button class="chip" id="hl-stop" ${H.running ? '' : 'hidden'}>${icon('Square', 'h-3.5 w-3.5')}Berhenti <span id="hl-prog">${H.done}/${H.total}</span></button></div></section>
  <div class="mb-4 grid gap-3 sm:grid-cols-[1fr_auto]"><input class="input" type="search" id="hl-q" placeholder="Cari endpoint" value="${esc(H.q)}" aria-label="Cari endpoint"><div class="flex flex-wrap gap-2">${chips.map(([k, l]) => `<button class="chip ${H.filter === k ? 'is-active' : ''}" data-hf="${k}">${l}</button>`).join('')}</div></div>
  <section class="card" id="hl-list">${H.items === null ? '<p class="p-6 text-sm text-muted">Memuat…</p>' : healthShown().map(healthRow).join('') || '<p class="p-6 text-sm text-muted">Tidak ada endpoint di filter ini.</p>'}</section>
  <p class="mt-3 text-xs leading-5 text-muted"><b>Perlu contoh</b>: server menjawab 400/401/403, artinya contoh request di docs kurang lengkap, bukan endpoint mati. <b>Tidak dicek</b>: endpoint POST/upload file atau parameter wajib tanpa contoh. Lengkapi contoh di file docs supaya ikut terpantau.</p>`;
}

function refreshHealthView() {
  if (tab !== 'health') return;
  const sum = document.getElementById('hl-sum'); const list = document.getElementById('hl-list');
  if (sum) sum.innerHTML = H.items ? healthSummary() : '';
  if (list) list.innerHTML = healthShown().map(healthRow).join('') || '<p class="p-6 text-sm text-muted">Tidak ada endpoint di filter ini.</p>';
  const prog = document.getElementById('hl-prog'); if (prog) prog.textContent = `${H.done}/${H.total}`;
  bindHealthRows(); refreshIcons();
}

async function loadHealth() {
  H.busy = true;
  try { const d = await call('health'); H.items = d.items || {}; H.cron = !!d.cron; } catch (err) { H.items = {}; toast(err.message); }
  H.busy = false;
  if (tab === 'health') render();
}

async function checkOne(key) {
  const a = API_BY_KEY.get(key);
  const spec = healthSpec(a);
  (H.pending ||= new Set()).add(key);
  try {
    const d = await call('health/check', { slug: key, ...spec });
    H.items[key] = d.item;
  } catch (err) {
    if (/Sesi habis/.test(err.message)) return;
    toast(`${key}: ${err.message}`);
  } finally { H.pending.delete(key); }
}

async function runHealth(keys) {
  if (H.running || !keys.length) return;
  H.running = true; H.stop = false; H.done = 0; H.total = keys.length;
  render();
  const queue = [...keys];
  const worker = async () => {
    while (queue.length && !H.stop && token) {
      await checkOne(queue.shift());
      H.done++;
      refreshHealthView();
    }
  };
  await Promise.all(Array.from({ length: 3 }, worker));
  H.running = false;
  if (token) { toast(H.stop ? 'Pemeriksaan dihentikan' : 'Pemeriksaan selesai'); render(); }
}

function bindHealthRows() {
  document.querySelectorAll('[data-hcheck]').forEach((b) => (b.onclick = async () => {
    const key = b.dataset.hcheck;
    (H.pending ||= new Set()).add(key); refreshHealthView();
    await checkOne(key); refreshHealthView();
  }));
}

function bindHealth() {
  document.getElementById('hl-all').onclick = () => runHealth(LIST.map((e) => e.key));
  document.getElementById('hl-bad').onclick = () => {
    const bad = LIST.filter((e) => stateOf(e.key) === 'mati').map((e) => e.key);
    if (!bad.length) return toast('Tidak ada endpoint yang mati');
    runHealth(bad);
  };
  document.getElementById('hl-stop').onclick = () => { H.stop = true; };
  const qi = document.getElementById('hl-q');
  qi.oninput = () => { H.q = qi.value; refreshHealthView(); };
  document.querySelectorAll('[data-hf]').forEach((b) => (b.onclick = () => { H.filter = b.dataset.hf; render(); }));
  bindHealthRows();
}

if (token) load(); else renderLogin();
