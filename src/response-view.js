import { esc, icon, refreshIcons } from './utils.js';

/* Deteksi + VERIFIKASI media di dalam respons JSON.
   1) extractMedia  : kumpulkan kandidat URL (ekstensi, nama field, data:URL). Murni, tanpa jaringan.
   2) verifyMedia   : tiap kandidat benar-benar dimuat di browser (gambar / video / audio). Yang gagal dibuang,
                      jadi kartu Media hanya berisi yang BISA dipreview. URL yang diblokir hotlink dicoba ulang lewat
                      proxy server (/api/download). Gambar < 48px (piksel pelacak/ikon) dibuang.
   3) Thumbnail hanya dipakai bila tidak ada media ukuran penuh yang berhasil dimuat. */

const EXT = {
  video: /\.(mp4|webm|mov|m4v|mkv|ogv)(?:[?#]|$)/i,
  audio: /\.(mp3|m4a|wav|ogg|oga|opus|aac|flac)(?:[?#]|$)/i,
  image: /\.(jpe?g|png|gif|webp|avif|bmp|svg|ico)(?:[?#]|$)/i,
};
const THUMB_KEY = /thumb|cover|avatar|profile|banner|icon|logo|poster|favicon|preview|(^|_)pic$/i;
const THUMB_URL = /profile_images|profile_banners|\/avatar|\/favicon|\/thumb/i;
const MEDIA_KEY = /image|img|photo|foto|gambar|pic|wallpaper|picture|thumb|cover|poster|banner|avatar|video|mp4|nowm|nowatermark|audio|mp3|music|lagu|sound|stream|download|media|file|url|link|src|result|hasil|gif|sticker|stiker|preview/i;
const IMG_KEY = /image|img|photo|foto|gambar|pic|wallpaper|picture|gif|sticker|stiker|cover|poster|thumb|avatar|banner/i;
const VID_KEY = /video|mp4|nowm|nowatermark|clip|movie|film/i;
const AUD_KEY = /audio|mp3|music|lagu|sound|song|track/i;
const MAX_CANDIDATES = 28;
const MAX_SHOWN = 12;
const MIN_IMG = 48;
const PROBE_TIMEOUT = 12000;

const hintFromKey = (key) => (AUD_KEY.test(key) ? 'audio' : VID_KEY.test(key) ? 'video' : IMG_KEY.test(key) ? 'image' : null);

function candidateOf(key, raw) {
  const url = String(raw).trim();
  if (/^data:(image|video|audio)\//i.test(url)) {
    if (url.length > 12_000_000) return null;
    return { url, hint: url.slice(5, url.indexOf('/')).toLowerCase(), exact: true, thumb: false };
  }
  if (!/^https?:\/\//i.test(url) || url.length > 2048 || /\s/.test(url)) return null;
  const byExt = EXT.video.test(url) ? 'video' : EXT.audio.test(url) ? 'audio' : EXT.image.test(url) ? 'image' : null;
  const thumb = !(byExt === 'video' || byExt === 'audio') && (THUMB_KEY.test(key) || THUMB_URL.test(url));
  if (byExt) return { url, hint: byExt, exact: true, thumb };
  if (!MEDIA_KEY.test(key)) return null; // tanpa ekstensi: hanya field yang namanya mengisyaratkan media
  return { url, hint: hintFromKey(key), exact: false, thumb };
}

/** Kandidat saja (belum diverifikasi). */
export function extractMedia(data) {
  const found = [];
  const seen = new Set();
  const walk = (value, path, depth) => {
    if (depth > 7 || found.length >= MAX_CANDIDATES) return;
    if (typeof value === 'string') {
      const key = path.split('.').pop().replace(/\[\d+\]$/, '');
      const c = candidateOf(key, value);
      if (c && !seen.has(c.url)) { seen.add(c.url); found.push({ path, ...c }); }
    } else if (Array.isArray(value)) {
      value.forEach((item, i) => walk(item, `${path}[${i}]`, depth + 1));
    } else if (value && typeof value === 'object') {
      Object.entries(value).forEach(([k, v]) => walk(v, path ? `${path}.${k}` : k, depth + 1));
    }
  };
  walk(data, '', 0);
  // yang bertipe pasti (ekstensi) diperiksa lebih dulu
  return found.sort((x, y) => Number(y.exact) - Number(x.exact));
}

const proxied = (url) => `/api/download?url=${encodeURIComponent(url)}`;

function probe(kind, src) {
  return new Promise((resolve) => {
    let done = false;
    const el = kind === 'image' ? new Image() : document.createElement(kind);
    const finish = (r) => { if (done) return; done = true; clearTimeout(t); el.onload = el.onerror = el.onloadedmetadata = null; if (kind !== 'image') { try { el.removeAttribute('src'); el.load(); } catch { /* abaikan */ } } resolve(r); };
    const t = setTimeout(() => finish(null), PROBE_TIMEOUT);
    el.referrerPolicy = 'no-referrer';
    if (kind === 'image') {
      el.onload = () => finish(el.naturalWidth >= MIN_IMG && el.naturalHeight >= MIN_IMG ? { w: el.naturalWidth, h: el.naturalHeight } : null);
      el.onerror = () => finish(null);
    } else {
      el.preload = 'metadata';
      el.onloadedmetadata = () => finish(kind === 'video'
        ? (el.videoWidth > 0 ? { w: el.videoWidth, h: el.videoHeight, d: el.duration } : null)
        : (Number.isFinite(el.duration) || el.duration === Infinity ? { d: el.duration } : null));
      el.onerror = () => finish(null);
    }
    el.src = src;
  });
}

async function verifyOne(c) {
  const order = c.exact || c.hint ? [c.hint || 'image'] : ['image', 'video', 'audio'];
  // tipe tidak pasti dari nama field -> cadangan urutan lain
  if (!c.exact && c.hint) order.push(...['image', 'video', 'audio'].filter((k) => k !== c.hint));
  const isData = c.url.startsWith('data:');
  for (const kind of order) {
    let r = await probe(kind, c.url);
    let src = c.url;
    if (!r && !isData) { r = await probe(kind, proxied(c.url)); src = proxied(c.url); }
    if (r) return { path: c.path, url: src, origUrl: c.url, type: kind, thumb: c.thumb, ...r };
  }
  return null;
}

/** Muat tiap kandidat; kembalikan hanya yang benar-benar bisa dipreview (urutan asli dipertahankan). */
export async function verifyMedia(candidates, { concurrency = 4 } = {}) {
  const out = new Array(candidates.length).fill(null);
  let next = 0;
  const worker = async () => {
    while (next < candidates.length) {
      const i = next++;
      try { out[i] = await verifyOne(candidates[i]); } catch { out[i] = null; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, candidates.length) }, worker));
  const ok = out.filter(Boolean);
  const full = ok.filter((m) => !m.thumb);
  // thumbnail hanya sebagai cadangan bila tidak ada media ukuran penuh
  const picked = full.length ? full : ok;
  const seen = new Set();
  return picked.filter((m) => (seen.has(m.origUrl) ? false : seen.add(m.origUrl))).slice(0, MAX_SHOWN);
}

export function mediaFromBlob(blobUrl, contentType) {
  const type = contentType.startsWith('video/') ? 'video' : contentType.startsWith('audio/') ? 'audio' : contentType.startsWith('image/') ? 'image' : null;
  if (!type) return null;
  const ext = (contentType.split('/')[1] || 'bin').split(';')[0].replace('mpeg', 'mp3').replace('svg+xml', 'svg');
  return { path: 'response', url: blobUrl, type, filename: `response.${ext}` };
}

const TYPE_LABEL = { image: 'Gambar', video: 'Video', audio: 'Audio' };
const TYPE_ICON = { image: 'Image', video: 'Video', audio: 'Music' };

const fmtDur = (d) => (Number.isFinite(d) && d > 0 ? `${Math.floor(d / 60)}:${String(Math.round(d % 60)).padStart(2, '0')}` : '');
const metaOf = (item) => [item.w && item.h ? `${item.w}×${item.h}` : '', item.type !== 'image' ? fmtDur(item.d) : ''].filter(Boolean).join(' · ');

function preview(item) {
  const src = esc(item.url);
  if (item.type === 'image') return `<div class="flex justify-center rounded-xl bg-fg/[0.04] p-3"><img data-media-el src="${src}" alt="Pratinjau gambar" referrerpolicy="no-referrer" class="max-w-full rounded-lg" style="max-height:340px"></div>`;
  if (item.type === 'video') return `<video data-media-el src="${src}" controls playsinline preload="metadata" referrerpolicy="no-referrer" class="w-full rounded-xl bg-black" style="max-height:380px"></video>`;
  return `<audio data-media-el src="${src}" controls preload="none" class="w-full"></audio>`;
}

/* URL eksternal dilewatkan lewat proxy server (/api/download) agar tidak kena 403 hotlink.
   Blob / data URL (respons biner) tetap diunduh langsung. */
function downloadHref(item) {
  const orig = item.origUrl || item.url;
  if (!/^https?:\/\//i.test(orig)) return orig;
  const ext = (orig.split('?')[0].match(/\.([a-z0-9]{2,4})$/i) || [])[1] || { video: 'mp4', audio: 'mp3', image: 'jpg' }[item.type] || 'bin';
  const name = item.filename || `download-${Date.now()}.${ext}`;
  return `/api/download?url=${encodeURIComponent(orig)}&filename=${encodeURIComponent(name)}`;
}

function mediaCard(item) {
  const download = item.filename ? `download="${esc(item.filename)}"` : 'download';
  const meta = metaOf(item);
  return `<div class="card p-4" data-media-card>
    <div class="mb-3 flex items-center gap-2 text-[11px] font-bold text-muted">${icon(TYPE_ICON[item.type], 'h-3.5 w-3.5')}<span>${TYPE_LABEL[item.type]}${item.thumb ? ' (thumbnail)' : ''}</span>${meta ? `<span class="font-normal text-dim">${esc(meta)}</span>` : ''}<span class="truncate font-mono font-normal text-dim">${esc(item.path)}</span></div>
    ${preview(item)}
    <div class="mt-3">
      <a href="${esc(downloadHref(item))}" ${download} class="btn btn-gold btn-sm w-full">${icon('Download', 'h-3.5 w-3.5')}<span>Download</span></a>
    </div>
  </div>`;
}

const tabHtml = (id, label, ic, extra = '') =>
  `<button type="button" data-rv-tab="${id}" class="btn btn-sm flex-1 sm:flex-none">${icon(ic, 'h-3.5 w-3.5')}<span>${label}${extra}</span></button>`;

/* Bungkus respons dengan toggle JSON / Media.
   - media = KANDIDAT dari extractMedia; diverifikasi dulu (dimuat di browser). Tab Media baru muncul
     bila minimal satu berhasil; yang gagal dimuat tidak pernah ditampilkan.
   - Tidak ada kandidat -> hanya JSON, tanpa tombol
   - Respons biner (mediaOnly, sudah pasti media) -> hanya Media */
export function renderResponse(box, { statusHtml = '', jsonHtml = '', media = [], mediaOnly = false, initial = 'json' }) {
  const token = (box._rvToken = (box._rvToken || 0) + 1);
  if (!media.length && !mediaOnly) {
    box.innerHTML = `${statusHtml}${jsonHtml}`;
    refreshIcons();
    return;
  }
  if (mediaOnly) {
    box.innerHTML = `${statusHtml}<div class="grid gap-3">${media.map(mediaCard).join('')}</div>`;
    refreshIcons();
    return;
  }
  box.innerHTML = `${statusHtml}
    <div class="mb-3 flex gap-2" data-rv-tabs>${tabHtml('json', 'JSON', 'Braces')}<span data-rv-media-slot class="inline-flex items-center gap-2 px-2 text-[11px] font-bold text-muted"><span class="inline-block h-2 w-2 animate-pulse rounded-full bg-current"></span>Memeriksa media…</span></div>
    <div data-rv-panel="json">${jsonHtml}</div>
    <div data-rv-panel="media" class="hidden"></div>`;
  const select = (id) => {
    box.querySelectorAll('[data-rv-tab]').forEach((b) => {
      const active = b.dataset.rvTab === id;
      b.classList.toggle('btn-gold', active);
      b.classList.toggle('btn-ghost', !active);
      b.setAttribute('aria-pressed', String(active));
    });
    box.querySelectorAll('[data-rv-panel]').forEach((p) => p.classList.toggle('hidden', p.dataset.rvPanel !== id));
    if (id !== 'media') box.querySelectorAll('video, audio').forEach((m) => m.pause());
  };
  let picked = false;
  const bindTabs = () => box.querySelectorAll('[data-rv-tab]').forEach((b) => { b.onclick = () => { picked = true; select(b.dataset.rvTab); }; });
  bindTabs(); select('json'); refreshIcons();

  verifyMedia(media).then((ok) => {
    if (box._rvToken !== token || !box.isConnected) return; // respons lebih baru sudah menggantikan
    const slot = box.querySelector('[data-rv-media-slot]');
    if (!slot) return;
    if (!ok.length) { slot.remove(); return; } // tidak ada yang bisa dipreview -> tab Media tidak ada
    const panel = box.querySelector('[data-rv-panel="media"]');
    panel.innerHTML = `<div class="grid gap-3">${ok.map(mediaCard).join('')}</div>`;
    slot.outerHTML = tabHtml('media', 'Media', 'Image', ` <span class="opacity-70" data-rv-count>(${ok.length})</span>`);
    // kalau elemen gagal belakangan (mis. sumber mati saat diputar), kartunya ikut dibuang
    panel.querySelectorAll('[data-media-el]').forEach((el) => el.addEventListener('error', () => {
      el.closest('[data-media-card]')?.remove();
      const left = panel.querySelectorAll('[data-media-card]').length;
      const cnt = box.querySelector('[data-rv-count]');
      if (cnt) cnt.textContent = `(${left})`;
      if (!left) { box.querySelector('[data-rv-tab="media"]')?.remove(); select('json'); }
    }));
    bindTabs();
    // ada media yang benar-benar tampil -> langsung tampilkan, kecuali pengguna sudah memilih tab sendiri
    if (!picked) select(initial === 'json' && !ok.some((m) => !m.thumb) ? 'json' : 'media');
    refreshIcons();
  });
}
