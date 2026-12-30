import { apiDefinitions, getApiBySlug } from './apis/registry.js';
import { esc, icon, refreshIcons } from './utils.js';
import { getPath } from './router.js';

/* Label + banner untuk endpoint yang sedang Error atau Dikunci oleh admin. */
let cache = { at: 0, data: null };
let observer = null;
const keyOf = (a) => a.endpoint.replace(/^\/api\//, '');
const bySlug = new Map(apiDefinitions.map((a) => [a.slug, a]));

async function fetchStatus() {
  if (cache.data && Date.now() - cache.at < 30000) return cache.data;
  try {
    const r = await fetch('/api/endpoint-status');
    const d = await r.json();
    cache = { at: Date.now(), data: { ep: d.endpoints || {}, hl: d.health || {} } };
  } catch { cache = { at: Date.now(), data: { ep: {}, hl: {} } }; }
  return cache.data;
}

const UNIT = { second: 'detik', minute: 'menit', hour: 'jam', day: 'hari' };
function labelHtml(s, big = false) {
  const cls = big ? '!px-2.5 !py-1 !text-[11px]' : '';
  const ic = big ? 'h-3.5 w-3.5' : 'h-3 w-3';
  const one = (bg, ico, text, tip) => `<span class="badge adm-label ${cls}" style="gap:4px;background:rgb(var(--${bg}))" title="${esc(tip)}">${icon(ico, ic)}${esc(text)}</span>`;
  const out = [];
  if (s.status === 'error') out.push(one('red', 'TriangleAlert', 'Error', 'Endpoint sedang bermasalah' + (s.message ? ': ' + s.message : '')));
  if (s.locked) out.push(one('yellow', 'Lock', 'Dikunci', 'Endpoint dikunci, butuh API key'));
  if (s.limit && UNIT[s.limit.per]) out.push(one('lilac', 'Gauge', `${s.limit.max}/${UNIT[s.limit.per]}`, `Dibatasi ${s.limit.max} permintaan per ${UNIT[s.limit.per]}`));
  return out.join('');
}

const agoText = (ts) => {
  if (!ts) return '';
  const m = Math.max(0, Math.round((Date.now() - ts) / 60000));
  return m < 1 ? 'baru saja' : m < 60 ? `${m} menit lalu` : m < 2880 ? `${Math.round(m / 60)} jam lalu` : `${Math.round(m / 1440)} hari lalu`;
};

/* Kesehatan (hasil pemeriksaan otomatis): daftar = titik hijau / label "Mati"; halaman detail = label lengkap. */
function healthHtml(h, big = false) {
  if (!h) return '';
  if (h.s === 'mati') {
    const tip = `Tidak merespons saat dicek ${agoText(h.at)}${h.up ? `; terakhir hidup ${agoText(h.up)}` : ''}`;
    return `<span class="badge adm-label ${big ? '!px-2.5 !py-1 !text-[11px]' : ''}" style="gap:4px;background:rgb(var(--red));color:#fff" title="${esc(tip)}">${icon('CircleX', big ? 'h-3.5 w-3.5' : 'h-3 w-3')}Mati</span>`;
  }
  if (h.s !== 'hidup') return '';
  const tip = `Hidup · ${h.ms} ms${h.slow ? ' (lambat)' : ''} · dicek ${agoText(h.at)}`;
  if (big) return `<span class="badge adm-label !px-2.5 !py-1 !text-[11px]" style="gap:4px;background:rgb(var(--green))" title="${esc(tip)}">${icon('CircleCheck', 'h-3.5 w-3.5')}Hidup · ${esc(String(h.ms))} ms</span>`;
  return `<span class="adm-label" role="img" aria-label="${esc(tip)}" title="${esc(tip)}" style="display:inline-block;flex:none;width:9px;height:9px;border-radius:50%;background:rgb(var(--green));border:2px solid rgb(var(--ink))"></span>`;
}

function addLabels(page, st) {
  let added = false;
  // daftar sidebar & kartu endpoint
  page.querySelectorAll('[data-nav^="/docs/"]').forEach((el) => {
    if (el.querySelector('.adm-label')) return;
    const a = bySlug.get(decodeURIComponent(el.dataset.nav.split('/')[2] || ''));
    const s = a && st.ep[keyOf(a)];
    const h = a && st.hl[keyOf(a)];
    const name = (s || h) && el.querySelector('.truncate');
    if (!name) return;
    name.insertAdjacentHTML('afterend', labelHtml(s || {}) + healthHtml(h));
    name.parentElement?.classList.add('items-center');
    added = true;
  });

  // judul halaman detail endpoint
  const path = getPath();
  const slug = path.startsWith('/docs/') ? decodeURIComponent(path.split('/')[2]?.split('?')[0] || '') : '';
  const api = slug && bySlug.get(slug);
  const s = api && st.ep[keyOf(api)];
  const h = api && st.hl[keyOf(api)];
  if (s || h) {
    const row = page.querySelector('h1')?.previousElementSibling;
    if (row && !row.querySelector('.adm-label')) { row.lastElementChild?.insertAdjacentHTML('beforebegin', (s ? labelHtml(s, true) : '') + healthHtml(h, true)); added = true; }
    if (s && (s.status === 'error' || s.locked) && !page.querySelector('.adm-banner')) { addBanner(page, s); added = true; }
    else if (!(s && (s.status === 'error' || s.locked)) && h?.s === 'mati' && !page.querySelector('.adm-banner')) {
      addBanner(page, { status: 'error', message: `Pemeriksaan otomatis ${agoText(h.at)} menunjukkan endpoint ini tidak merespons. Hasilnya bisa gagal sampai diperbaiki.` });
      added = true;
    }
  }
  if (added) refreshIcons();
}

function addBanner(page, s) {
  const err = s.status === 'error';
  const lim = s.limit && UNIT[s.limit.per] ? ` Dibatasi ${s.limit.max} permintaan per ${UNIT[s.limit.per]}.` : '';
  const box = document.createElement('div');
  box.className = 'adm-banner card mb-6 flex items-start gap-3 p-4 text-left';
  box.setAttribute('role', 'status');
  box.innerHTML = `<span class="iconbox h-10 w-10 shrink-0" style="--tile:rgb(var(--${err ? 'red' : 'yellow'}));--tile-fg:#14102b">${icon(err ? 'TriangleAlert' : 'Lock', 'h-5 w-5')}</span>
    <div class="min-w-0"><p class="text-sm font-extrabold">${err ? 'Endpoint ini sedang bermasalah' : 'Endpoint ini dikunci'}</p>
    <p class="mt-1 text-[13px] leading-6 text-muted">${err ? esc(s.message || 'Coba lagi nanti.') : 'Tambahkan API key lewat <code class="font-mono text-gold">?apikey=KEY</code> atau header <code class="font-mono text-gold">x-api-key</code>. Hubungi admin untuk mendapatkan key.'}${esc(lim)}</p></div>`;
  (page.querySelector('main') || page).prepend(box);
}

export async function applyNotices(path) {
  observer?.disconnect(); observer = null;
  if (!path.startsWith('/docs')) return;
  const st = await fetchStatus();
  const page = document.getElementById('page');
  if (!page || (!Object.keys(st.ep).length && !Object.keys(st.hl).length) || getPath() !== path) return;
  addLabels(page, st);
  // daftar dirender ulang saat mencari/memfilter: pasang label lagi
  let t;
  observer = new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => addLabels(page, st), 60); });
  observer.observe(page, { childList: true, subtree: true });
}
