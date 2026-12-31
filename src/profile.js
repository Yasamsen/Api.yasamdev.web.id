import { esc, icon, refreshIcons } from './utils.js';
import { auth, isLoggedIn, avatar, openLogin, logout, regenerateKey, refreshUser, copyWithFlash, toast, loadUserKeys, createUserKey, deleteUserKey, requestSpecialKey } from './auth.js';

/* =========================================================
   PROFIL — /profile
   ========================================================= */

const fmtDate = (s) => (s ? new Date(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '–');
const fmtNum = (n) => Number(n || 0).toLocaleString('id-ID');
const resetText = (secs) => {
  const h = Math.floor(secs / 3600); const m = Math.floor((secs % 3600) / 60);
  return h ? `${h} jam ${m} menit lagi` : `${Math.max(1, m)} menit lagi`;
};
let keyVisible = false;
const KS = { data: null, busy: false, err: '', show: {}, newKey: '', draft: '' }; // key tambahan + permintaan key khusus

function keysSection() {
  const d = KS.data;
  const body = KS.err ? `<p class="mt-4 text-xs text-bad">${esc(KS.err)}</p>`
    : !d ? '<p class="mt-4 text-xs text-muted">Memuat…</p>'
    : `<p class="mt-1 text-xs leading-5 text-muted">Buat key terpisah untuk tiap bot atau aplikasi (maksimal ${d.max}). Semua key memakai kuota harian akunmu yang sama, dan bisa dihapus tanpa mengganggu key lain.</p>
      <div class="mt-4 flex flex-col gap-2 sm:flex-row"><input id="kx-name" class="input flex-1" type="text" maxlength="40" placeholder="Nama key, mis. Bot Telegram" aria-label="Nama key"><button id="kx-new" class="btn btn-gold btn-sm" ${d.keys.length >= d.max ? 'disabled' : ''}>${icon('Plus', 'h-4 w-4')} Buat key</button></div>
      ${KS.newKey ? `<p class="mt-3 text-xs font-bold text-ok">Key "${esc(KS.newKey)}" dibuat.</p>` : ''}
      <div class="mt-4 grid gap-2">${d.keys.map((k) => `<div class="code-url flex items-center gap-2 py-2 pl-3.5 pr-2"><div class="min-w-0 flex-1"><p class="truncate text-[12px] font-extrabold">${esc(k.name)}</p><code class="block overflow-x-auto whitespace-nowrap text-[11px]">${esc(KS.show[k.id] ? k.key : mask(k.key))}</code></div>
          <button data-kx-eye="${esc(k.id)}" class="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#a79fcb] hover:bg-white/10 hover:text-white" aria-label="${KS.show[k.id] ? 'Sembunyikan' : 'Tampilkan'} key">${icon(KS.show[k.id] ? 'EyeOff' : 'Eye', 'h-4 w-4')}</button>
          <button data-kx-copy="${esc(k.id)}" class="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#a79fcb] hover:bg-white/10 hover:text-white" aria-label="Salin key">${icon('Copy', 'h-4 w-4')}</button>
          <button data-kx-del="${esc(k.id)}" class="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#ff8a8a] hover:bg-white/10" aria-label="Hapus key ${esc(k.name)}">${icon('Trash2', 'h-4 w-4')}</button></div>`).join('') || '<p class="text-xs text-muted">Belum ada key tambahan.</p>'}</div>`;
  return `<section class="card mt-5 p-6 sm:p-7" aria-labelledby="pf-keys"><h2 id="pf-keys" class="text-lg">Key tambahan</h2>${body}</section>
    ${d ? requestSection(d.request, d.reqQuota) : ''}`;
}

function requestSection(r, q = { max: 0, used: 0, left: 0 }) {
  const st = r?.status;
  let inner;
  const banner = `${st === 'rejected' ? `<p class="mt-3 rounded-xl border-2 border-ink px-3 py-2 text-xs font-bold" style="background:rgb(var(--red));color:#fff">Permintaan sebelumnya ditolak${r.note ? ': ' + esc(r.note) : '.'}</p>` : ''}${st === 'revoked' ? '<p class="mt-3 rounded-xl border-2 border-ink px-3 py-2 text-xs font-bold" style="background:rgb(var(--yellow));color:#14102b">Key khusus sebelumnya sudah dicabut admin.</p>' : ''}`;
  if (st === 'pending') inner = `<p class="mt-3 rounded-xl border-2 border-ink px-3 py-2 text-xs font-bold" style="background:rgb(var(--yellow));color:#14102b">Menunggu persetujuan admin (diajukan ${fmtDate(r.createdAt)}).</p><p class="mt-2 text-xs leading-5 text-muted">Alasanmu: ${esc(r.reason)}</p>`;
  else if (st === 'approved') inner = `<p class="mt-3 text-xs font-bold text-ok">Disetujui admin. Ini key khususmu:</p>
      <div class="code-url mt-2 flex items-center gap-2 py-2.5 pl-3.5 pr-2.5"><code class="min-w-0 flex-1 overflow-x-auto whitespace-nowrap text-[12px]">${esc(KS.show.__req ? r.key : mask(r.key))}</code>
        <button id="kr-eye" class="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#a79fcb] hover:bg-white/10 hover:text-white" aria-label="Tampilkan key">${icon(KS.show.__req ? 'EyeOff' : 'Eye', 'h-4 w-4')}</button>
        <button id="kr-copy" class="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#a79fcb] hover:bg-white/10 hover:text-white" aria-label="Salin key">${icon('Copy', 'h-4 w-4')}</button></div>
      ${r.note ? `<p class="mt-2 text-xs text-muted">Catatan admin: ${esc(r.note)}</p>` : ''}
      <p class="mt-2 text-xs leading-5 text-muted">Pakai seperti key biasa: <code class="font-mono font-bold text-fg">?apikey=KEY</code>. Key ini dikelola admin dan bisa dicabut kapan saja.</p>`;
  else if (!q.max) inner = `${banner}<p class="mt-3 text-xs leading-5 text-muted">Akunmu belum diberi izin meminta key khusus. Hubungi admin kalau kamu memerlukannya.</p>`;
  else if (q.left <= 0) inner = `${banner}<p class="mt-3 rounded-xl border-2 border-ink px-3 py-2 text-xs font-bold" style="background:rgb(var(--yellow));color:#14102b">Jatah permintaan habis (${q.used} dari ${q.max}). Hubungi admin untuk menambah jatah.</p>`;
  else inner = `${banner}
      <p class="mt-3 text-xs leading-5 text-muted">Perlu key khusus, misalnya untuk aplikasi publik atau endpoint yang dikunci admin? Ajukan di sini, admin akan meninjau. Sisa jatah permintaan: <b>${q.left}</b> dari ${q.max}.</p>
      <textarea id="kr-reason" class="input mt-3 min-h-[84px] w-full" maxlength="400" placeholder="Untuk apa key ini dipakai? (minimal 10 karakter)" aria-label="Alasan">${esc(KS.draft)}</textarea>
      <button id="kr-send" class="btn btn-ghost btn-sm mt-3 w-full sm:w-auto">${icon('Send', 'h-3.5 w-3.5')} Ajukan key khusus</button>`;
  return `<section class="card mt-5 p-6 sm:p-7" aria-labelledby="pf-req"><h2 id="pf-req" class="text-lg">Minta key khusus</h2>${inner}</section>`;
}

async function loadKeys() {
  if (KS.busy) return;
  KS.busy = true; KS.err = '';
  try { KS.data = await loadUserKeys(); } catch (e) { KS.err = e.message; }
  KS.busy = false;
  window.__render?.({ silent: true });
}
let lastRefresh = 0;
const mask = (k) => (k ? k.slice(0, 4) + '•'.repeat(18) + k.slice(-4) : '');

function loggedOut() {
  return `<main class="mx-auto max-w-xl px-4 pb-24 pt-[calc(var(--nav-h)+48px)] sm:px-8 sm:pt-[calc(var(--nav-h)+90px)]">
    <div class="card page-enter p-7 text-center sm:p-10">
      <span class="iconbox mx-auto mb-6 h-16 w-16" style="--tile:rgb(var(--yellow));--tile-fg:#14102b">${icon('UserRound', 'h-7 w-7')}</span>
      <h1 class="text-3xl">Profil kamu</h1>
      <p class="mx-auto mt-3 max-w-sm text-sm leading-7 text-muted">Login dengan Google atau GitHub untuk membuka semua endpoint, melihat API key pribadi, dan memantau sisa kuota harian.</p>
      <button data-login class="btn btn-gold mt-8 w-full sm:w-auto">${icon('LogIn', 'h-4 w-4')} Login</button>
    </div></main>`;
}

function loggedIn(u) {
  const pct = Math.min(100, Math.round((u.used / u.limit) * 100));
  const tone = pct >= 90 ? 'meter-bad' : pct >= 70 ? 'meter-warn' : '';
  const origin = window.location.origin;
  const sampleUrl = `${origin}/api/weather?city=Bandung&apikey=${u.apikey}`;
  const curl = `curl "${origin}/api/weather?city=Bandung" \\\n  -H "x-api-key: ${u.apikey}"`;
  return `<main class="mx-auto max-w-3xl px-4 pb-24 pt-[calc(var(--nav-h)+28px)] sm:px-8 sm:pt-[calc(var(--nav-h)+56px)]">
    <div class="page-enter">
      <section class="card flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:p-8 sm:text-left">
        <span class="shrink-0">${avatar(u, 'h-20 w-20 sm:h-24 sm:w-24 !border-[3px]')}</span>
        <div class="min-w-0 flex-1">
          <span class="sticker mb-2 text-xs">${icon('BadgeCheck', 'h-3.5 w-3.5')} Akun terverifikasi</span>
          <h1 class="truncate text-[clamp(1.5rem,5vw,2.25rem)]">${esc(u.name)}</h1>
          <p class="truncate text-sm text-muted">${esc(u.email)}</p>
          <p class="mt-1 text-xs text-dim">Bergabung ${fmtDate(u.createdAt)}</p>
        </div>
        <button id="pf-logout" class="btn btn-ghost btn-sm w-full sm:w-auto">${icon('LogOut', 'h-4 w-4')} Keluar</button>
      </section>

      <section class="card mt-5 p-6 sm:p-7" aria-labelledby="pf-usage">
        <div class="mb-4 flex items-end justify-between gap-3">
          <div><h2 id="pf-usage" class="text-lg">Kuota hari ini</h2><p class="mt-0.5 text-xs text-muted">Reset otomatis tengah malam WIB · ${resetText(u.resetIn)}</p><p class="mt-0.5 text-[11px] font-bold text-dim">Biasa 1 kuota · gambar & proses berat 2 · 18+ dan Web2APK 3 per request.</p></div>
          <p class="font-display text-3xl leading-none sm:text-4xl"><span id="pf-used">${fmtNum(u.used)}</span><span class="text-lg text-dim"> / ${fmtNum(u.limit)}</span></p>
        </div>
        <div class="meter ${tone}" role="progressbar" aria-valuenow="${u.used}" aria-valuemin="0" aria-valuemax="${u.limit}" aria-label="Pemakaian kuota harian"><span style="width:${pct}%"></span></div>
        <div class="mt-4 grid grid-cols-2 gap-3">
          <div class="stat-box !p-3 sm:!p-4"><div class="font-display text-2xl">${fmtNum(Math.max(0, u.limit - u.used))}</div><div class="mt-0.5 text-[11px] font-bold">Sisa hari ini</div></div>
          <div class="stat-box !p-3 sm:!p-4"><div class="font-display text-2xl">${fmtNum(u.total)}</div><div class="mt-0.5 text-[11px] font-bold">Total request</div></div>
        </div>
      </section>

      <section class="card mt-5 p-6 sm:p-7" aria-labelledby="pf-key">
        <h2 id="pf-key" class="text-lg">API key kamu</h2>
        <p class="mt-1 text-xs leading-5 text-muted">Dipakai untuk bot atau script lewat <code class="font-mono font-bold text-fg">?apikey=KEY</code>. Jangan dibagikan ke orang lain.</p>
        <div class="code-url mt-4 flex items-center gap-2 py-2.5 pl-3.5 pr-2.5">
          <code id="pf-keytext" class="min-w-0 flex-1 overflow-x-auto whitespace-nowrap text-[12px]">${esc(keyVisible ? u.apikey : mask(u.apikey))}</code>
          <button id="pf-eye" class="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#a79fcb] transition-colors hover:bg-white/10 hover:text-white" aria-label="${keyVisible ? 'Sembunyikan' : 'Tampilkan'} key">${icon(keyVisible ? 'EyeOff' : 'Eye', 'h-4 w-4')}</button>
          <button id="pf-copykey" class="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#a79fcb] transition-colors hover:bg-white/10 hover:text-white" aria-label="Salin API key">${icon('Copy', 'h-4 w-4')}</button>
        </div>
        <button id="pf-regen" class="btn btn-ghost btn-sm mt-4 w-full sm:w-auto">${icon('RefreshCw', 'h-3.5 w-3.5')} Buat ulang key</button>
      </section>

      ${keysSection()}

      <section class="card mt-5 p-6 sm:p-7" aria-labelledby="pf-how">
        <h2 id="pf-how" class="text-lg">Cara memakai</h2>
        <div class="mt-4 grid gap-4">
          <div class="flex items-start gap-3"><span class="iconbox h-9 w-9 shrink-0" style="--tile:rgb(var(--green));--tile-fg:#14102b">${icon('Globe', 'h-4 w-4')}</span><div><p class="text-sm font-extrabold">Lewat website</p><p class="mt-0.5 text-xs leading-5 text-muted">Otomatis. Selama login, buka halaman dokumentasi lalu klik “Send request”. Tidak perlu memasukkan key.</p></div></div>
          <div class="flex items-start gap-3"><span class="iconbox h-9 w-9 shrink-0" style="--tile:#cdbfff;--tile-fg:#14102b">${icon('Bot', 'h-4 w-4')}</span><div class="min-w-0 flex-1"><p class="text-sm font-extrabold">Lewat bot / script</p><p class="mt-0.5 text-xs leading-5 text-muted">Tambahkan API key di URL, atau kirim lewat header <code class="font-mono font-bold text-fg">x-api-key</code>.</p></div></div>
        </div>
        <div class="code mt-4"><div class="code-head"><span class="font-mono text-[11px] font-bold text-[#a79fcb]">url</span><button data-copy="${esc(sampleUrl)}" class="sn-act">${icon('Copy', 'h-3.5 w-3.5')}Salin</button></div>
          <pre class="p-4 text-[12px] leading-6"><code class="block w-max min-w-full whitespace-pre">${esc(origin)}/api/weather?city=Bandung&amp;apikey=<span class="tk-s">${esc(keyVisible ? u.apikey : 'KEY_KAMU')}</span></code></pre></div>
        <div class="code mt-3"><div class="code-head"><span class="font-mono text-[11px] font-bold text-[#a79fcb]">curl</span><button data-copy="${esc(curl)}" class="sn-act">${icon('Copy', 'h-3.5 w-3.5')}Salin</button></div>
          <pre class="p-4 text-[12px] leading-6"><code class="block w-max min-w-full whitespace-pre">${esc(keyVisible ? curl : curl.replace(u.apikey, 'KEY_KAMU'))}</code></pre></div>
      </section>

      <div class="mt-6 flex flex-col gap-3 sm:flex-row">
        <button data-nav="/docs" class="btn btn-gold flex-1">${icon('BookOpen', 'h-4 w-4')} Jelajahi API</button>
        <button data-nav="/snippet" class="btn btn-ghost flex-1">${icon('Code', 'h-4 w-4')} Snippet</button>
      </div>
    </div></main>`;
}

export function renderProfile() { return isLoggedIn() ? loggedIn(auth.user) : loggedOut(); }

export function bindProfile() {
  if (!isLoggedIn()) return;
  const $ = (id) => document.getElementById(id);
  if (Date.now() - lastRefresh > 15000) { lastRefresh = Date.now(); refreshUser(); } // listener auth yang me-render ulang

  $('pf-logout')?.addEventListener('click', () => logout());
  $('pf-eye')?.addEventListener('click', () => { keyVisible = !keyVisible; window.__render?.({ silent: true }); });
  $('pf-copykey')?.addEventListener('click', (e) => copyWithFlash(e.currentTarget, auth.user.apikey, icon('Check', 'h-4 w-4 text-ok')));
  $('pf-regen')?.addEventListener('click', async (e) => {
    if (!confirm('Buat ulang API key? Key lama langsung tidak berlaku, bot yang memakainya harus diperbarui.')) return;
    const btn = e.currentTarget; btn.disabled = true;
    try { await regenerateKey(); keyVisible = true; toast('API key baru dibuat'); }
    catch (err) { toast(err.message); btn.disabled = false; }
  });
  if (KS.data === null && !KS.busy && !KS.err) loadKeys();
  const apply = (d) => { KS.data = d; window.__render?.({ silent: true }); };
  const find = (id) => KS.data?.keys.find((k) => k.id === id);
  $('kx-new')?.addEventListener('click', async (e) => {
    const name = $('kx-name').value.trim();
    if (!name) return toast('Isi nama key dulu.');
    e.currentTarget.disabled = true;
    try { const d = await createUserKey(name); KS.newKey = name; KS.show = { [d.created.id]: true }; apply(d); toast('Key dibuat'); }
    catch (err) { toast(err.message); e.currentTarget.disabled = false; }
  });
  document.querySelectorAll('[data-kx-eye]').forEach((b) => b.addEventListener('click', () => { KS.show[b.dataset.kxEye] = !KS.show[b.dataset.kxEye]; window.__render?.({ silent: true }); }));
  document.querySelectorAll('[data-kx-copy]').forEach((b) => b.addEventListener('click', () => { const k = find(b.dataset.kxCopy); if (k) copyWithFlash(b, k.key, icon('Check', 'h-4 w-4 text-ok')); }));
  document.querySelectorAll('[data-kx-del]').forEach((b) => b.addEventListener('click', async () => {
    const k = find(b.dataset.kxDel); if (!k) return;
    if (!confirm(`Hapus key "${k.name}"? Bot yang memakainya akan ditolak.`)) return;
    try { KS.newKey = ''; apply(await deleteUserKey(k.id)); toast('Key dihapus'); } catch (err) { toast(err.message); }
  }));
  $('kr-eye')?.addEventListener('click', () => { KS.show.__req = !KS.show.__req; window.__render?.({ silent: true }); });
  $('kr-copy')?.addEventListener('click', (e) => copyWithFlash(e.currentTarget, KS.data.request.key, icon('Check', 'h-4 w-4 text-ok')));
  $('kr-reason')?.addEventListener('input', (e) => { KS.draft = e.target.value; });
  $('kr-send')?.addEventListener('click', async (e) => {
    const reason = $('kr-reason').value.trim();
    if (reason.length < 10) return toast('Tulis alasan minimal 10 karakter.');
    e.currentTarget.disabled = true;
    try { apply(await requestSpecialKey(reason)); KS.draft = ''; toast('Permintaan terkirim ke admin'); } catch (err) { toast(err.message); e.currentTarget.disabled = false; }
  });
  refreshIcons();
}
