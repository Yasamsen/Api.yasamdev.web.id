// Endpoint tambahan (gelombang 2): Alkitab, doa & surat, anime/manga/karakter, foto lanskap negara.
// Semua memakai API publik tanpa API key. Masuk lewat api/index.js sehingga ikut login, kuota, dan gerbang admin.
import crypto from 'node:crypto';
import { ApiError, UA, getJson, qs, pad2, todayWIB, stripHtml, str, num, oneOf } from './core.js';

// ---------- helper ----------
function netError(e) {
  if (e instanceof ApiError) return e;
  if (e?.name === 'TimeoutError' || e?.name === 'AbortError') return new ApiError(504, 'Layanan sumber terlalu lama merespons.');
  return new ApiError(502, 'Gagal menghubungi layanan sumber.');
}

async function fetchText(url, { headers = {}, timeout = 8000 } = {}) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, ...headers }, signal: AbortSignal.timeout(timeout) });
    const text = await r.text();
    if (r.status === 404) throw new ApiError(404, 'Data tidak ditemukan.');
    if (r.status === 429) throw new ApiError(429, 'Layanan sumber sedang membatasi permintaan. Coba lagi sebentar.');
    if (!r.ok) throw new ApiError(502, 'Layanan sumber tidak merespons dengan benar.');
    return text;
  } catch (e) { throw netError(e); }
}

async function anilist(query, variables) {
  let r; let text;
  try {
    r = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': UA },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(9000),
    });
    text = await r.text();
  } catch (e) { throw netError(e); }
  let j = null;
  try { j = JSON.parse(text); } catch { /* bukan JSON */ }
  if (r.status === 429) throw new ApiError(429, 'Layanan sumber sedang membatasi permintaan. Coba lagi sebentar.');
  if (r.status === 404 || j?.errors?.some((e) => e.status === 404)) throw new ApiError(404, 'Data tidak ditemukan.');
  if (!r.ok || !j || j.errors || !j.data) throw new ApiError(502, 'Layanan sumber tidak merespons dengan benar.');
  return j.data;
}

const cleanText = (s, max = 700) => {
  const t = stripHtml(String(s || '').replace(/<br\s*\/?>/gi, '\n'))
    .replace(/~!.*?!~/gs, '') // buang spoiler AniList
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // [teks](url) -> teks
    .replace(/__|\*\*/g, '')
    .replace(/^[A-Za-z][A-Za-z ]{0,25}:[ \t]*$/gm, '') // label kosong sisa spoiler, mis. "Family:"
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return t.length > max ? `${t.slice(0, max).trimEnd()}…` : t;
};
const xmlText = (s) => stripHtml(String(s || '').replace(/<[^>]*>/g, '')).replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
const wibClock = (unix) => new Date(unix * 1000 + 7 * 3600 * 1000).toISOString().slice(11, 16);
function shuffle(a) {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i -= 1) { const j = crypto.randomInt(i + 1); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

// ---------- Alkitab (SABDA) ----------
const AYAT_PILIHAN = [
  'Yohanes 3:16', 'Mazmur 23:1-6', 'Filipi 4:13', 'Yeremia 29:11', 'Roma 8:28', 'Amsal 3:5-6', 'Yesaya 41:10', 'Matius 11:28',
  'Yosua 1:9', '1 Korintus 13:4-7', 'Matius 6:33', 'Roma 12:2', 'Mazmur 121:1-2', 'Ibrani 11:1', 'Galatia 5:22-23', '2 Timotius 1:7',
  'Filipi 4:6-7', 'Matius 5:16', 'Mazmur 119:105', 'Roma 5:8', 'Matius 28:20', 'Efesus 2:8-9', 'Yesaya 40:31', 'Mazmur 37:4',
  '2 Korintus 5:17', '1 Yohanes 4:19', 'Yakobus 1:5', 'Amsal 18:10', 'Ratapan 3:22-23', 'Mazmur 27:1',
];

async function sabda(passage, versi) {
  const xml = await fetchText(`https://alkitab.sabda.org/api/passage.php?${qs({ passage, ver: versi })}`);
  const verses = [...xml.matchAll(/<verse><number>(\d+)<\/number><text>([\s\S]*?)<\/text><\/verse>/g)]
    .map((m) => ({ nomor: Number(m[1]), teks: xmlText(m[2]).replace(/^\(\d+-\d+\)\s*/, '') })) // buang penanda penomoran ganda, mis. "(46-3)"
    .filter((v) => v.teks);
  if (!verses.length) throw new ApiError(404, 'Ayat tidak ditemukan. Contoh: kitab=Yohanes&pasal=3&ayat=16 atau passage=Yoh 3:16-18.');
  return {
    kitab: /<book name="([^"]*)"/.exec(xml)?.[1] || '',
    referensi: xmlText(/<bible><title>([^<]*)<\/title>/.exec(xml)?.[1] || passage),
    versi,
    ayat: verses,
    teks: verses.map((v) => v.teks).join(' '),
  };
}

function versiParam(q) {
  const v = String(q.versi ?? 'tb').trim().toLowerCase();
  if (!/^[a-z0-9]{2,12}$/.test(v)) throw new ApiError(400, 'Parameter "versi" tidak valid. Contoh: tb, ayt, bis, tl, tsi.');
  return v;
}

// ---------- Doa & surat (equran.id) ----------
let doaCache = null;
let doaAt = 0;
async function loadDoa() {
  if (doaCache && Date.now() - doaAt < 6 * 3600 * 1000) return doaCache;
  const d = await getJson('https://equran.id/api/doa', { timeout: 10000 });
  if (!Array.isArray(d?.data) || !d.data.length) throw new ApiError(502, 'Data doa tidak tersedia.');
  doaCache = d.data;
  doaAt = Date.now();
  return doaCache;
}
const doaOut = (x, full = true) => ({
  id: x.id, grup: x.grup, nama: x.nama, arab: x.ar, latin: x.tr, arti: x.idn,
  ...(full ? { keterangan: x.tentang || '' } : {}), tag: x.tag || [],
});

// ---------- Anime ----------
const NEKOS_IMG = ['neko', 'waifu', 'kitsune', 'husbando'];
let gifCats = null;
let gifCatsAt = 0;
async function loadGifCats() {
  if (gifCats && Date.now() - gifCatsAt < 3600 * 1000) return gifCats;
  const d = await getJson('https://nekos.best/api/v2/endpoints');
  gifCats = Object.entries(d).filter(([, v]) => v?.format === 'gif').map(([k]) => k).sort();
  gifCatsAt = Date.now();
  return gifCats;
}

const MEDIA_FIELDS = 'id title{romaji english native} format status averageScore popularity genres description(asHtml:false) coverImage{large} siteUrl';
const titleOf = (t) => ({ romaji: t?.romaji || '', inggris: t?.english || '', jepang: t?.native || '' });

// ---------- Foto lanskap negara (Wikimedia Commons) ----------
const NEGARA_THE = { 'united states': 'the United States', usa: 'the United States', 'united kingdom': 'the United Kingdom', uk: 'the United Kingdom', netherlands: 'the Netherlands', philippines: 'the Philippines' };

export const more = {
  // ----- Alkitab -----
  alkitab: async (q) => {
    const versi = versiParam(q);
    let passage = str(q, 'passage', { max: 60 });
    if (!passage) {
      const kitab = str(q, 'kitab', { required: true, max: 30 });
      const pasal = num(q, 'pasal', { required: true, min: 1, max: 150, int: true });
      const ayat = str(q, 'ayat', { max: 12 });
      if (ayat && !/^\d{1,3}(-\d{1,3})?$/.test(ayat)) throw new ApiError(400, 'Parameter "ayat" harus angka atau rentang, mis. 16 atau 16-18.');
      passage = `${kitab} ${pasal}${ayat ? `:${ayat}` : ''}`;
    }
    if (!/^[0-9A-Za-z .:,\-–]+$/.test(passage)) throw new ApiError(400, 'Format ayat tidak valid. Contoh: Yoh 3:16-18.');
    return { source: 'SABDA (alkitab.sabda.org)', data: await sabda(passage, versi) };
  },

  'ayat-harian': async (q) => {
    const versi = versiParam(q);
    const acak = String(q.acak ?? '').toLowerCase() === 'true';
    const w = todayWIB();
    const dayOfYear = Math.round((Date.UTC(w.y, w.m - 1, w.d) - Date.UTC(w.y, 0, 0)) / 86400000);
    const ref = AYAT_PILIHAN[acak ? crypto.randomInt(AYAT_PILIHAN.length) : dayOfYear % AYAT_PILIHAN.length];
    return { source: 'SABDA (alkitab.sabda.org)', data: { mode: acak ? 'acak' : 'hari ini', ...(await sabda(ref, versi)) } };
  },

  // ----- Islami tambahan -----
  'doa-harian': async (q) => {
    const list = await loadDoa();
    const id = num(q, 'id', { min: 1, max: 1000, int: true });
    if (id) {
      const x = list.find((d) => d.id === id);
      if (!x) throw new ApiError(404, 'Doa dengan id tersebut tidak ditemukan.');
      return { source: 'equran.id', data: doaOut(x) };
    }
    const cari = str(q, 'q', { max: 60 }).toLowerCase();
    if (cari) {
      const hasil = list.filter((d) => [d.nama, d.grup, d.idn].join(' ').toLowerCase().includes(cari)).slice(0, 10);
      if (!hasil.length) throw new ApiError(404, 'Doa tidak ditemukan. Coba kata kunci lain, mis. makan, tidur, masjid.');
      return { source: 'equran.id', data: { total: hasil.length, catatan: 'Pakai parameter id untuk melihat keterangan lengkap sebuah doa.', hasil: hasil.map((x) => doaOut(x, false)) } };
    }
    return { source: 'equran.id', data: doaOut(list[crypto.randomInt(list.length)]) };
  },

  'surat-info': async (q) => {
    const nomor = num(q, 'nomor', { min: 1, max: 114, int: true });
    if (!nomor) {
      const d = await getJson('https://equran.id/api/v2/surat');
      if (!Array.isArray(d?.data)) throw new ApiError(502, 'Data surat tidak tersedia.');
      return { source: 'equran.id', data: d.data.map((s) => ({ nomor: s.nomor, nama: s.namaLatin, nama_arab: s.nama, arti: s.arti, jumlah_ayat: s.jumlahAyat, tempat_turun: s.tempatTurun })) };
    }
    const d = await getJson(`https://equran.id/api/v2/surat/${nomor}`);
    const s = d?.data;
    if (!s) throw new ApiError(404, 'Surat tidak ditemukan.');
    return {
      source: 'equran.id',
      data: {
        nomor: s.nomor, nama: s.namaLatin, nama_arab: s.nama, arti: s.arti, jumlah_ayat: s.jumlahAyat, tempat_turun: s.tempatTurun,
        deskripsi: stripHtml(s.deskripsi), audio_full: s.audioFull || {},
      },
    };
  },

  // ----- Anime -----
  'anime-gambar': async (q) => {
    const type = oneOf(q, 'type', NEKOS_IMG, 'neko');
    const jumlah = num(q, 'jumlah', { def: 1, min: 1, max: 5, int: true });
    const d = await getJson(`https://nekos.best/api/v2/${type}?${qs({ amount: String(jumlah) })}`);
    const hasil = (d.results || []).map((x) => ({ url: x.url, artis: x.artist_name || '', link_artis: x.artist_href || '', sumber: x.source_url || '', lebar: x.dimensions?.width ?? null, tinggi: x.dimensions?.height ?? null }));
    if (!hasil.length) throw new ApiError(502, 'Gambar tidak tersedia.');
    return { source: 'nekos.best', data: { tipe: type, hasil } };
  },

  'anime-gif': async (q) => {
    const cats = await loadGifCats();
    if (String(q.daftar ?? '').toLowerCase() === 'true') return { source: 'nekos.best', data: { aksi: cats } };
    const aksi = oneOf(q, 'aksi', cats, 'hug');
    const d = await getJson(`https://nekos.best/api/v2/${aksi}`);
    const x = d.results?.[0];
    if (!x) throw new ApiError(502, 'GIF tidak tersedia.');
    return { source: 'nekos.best', data: { aksi, url: x.url, anime: x.anime_name || '', lebar: x.dimensions?.width ?? null, tinggi: x.dimensions?.height ?? null } };
  },

  'anime-trending': async (q) => {
    const limit = num(q, 'limit', { def: 10, min: 1, max: 20, int: true });
    const d = await anilist('query($n:Int){Page(perPage:$n){media(type:ANIME,sort:TRENDING_DESC,isAdult:false){id title{romaji english} format status episodes averageScore genres coverImage{large} siteUrl}}}', { n: limit });
    return {
      source: 'AniList',
      data: (d.Page?.media || []).map((m, i) => ({
        peringkat: i + 1, id: m.id, judul: m.title?.romaji || '', judul_inggris: m.title?.english || '', format: m.format, status: m.status, episode: m.episodes,
        skor: m.averageScore != null ? m.averageScore / 10 : null, genre: m.genres || [], gambar: m.coverImage?.large || '', url: m.siteUrl,
      })),
    };
  },

  'anime-detail': async (q) => {
    const s = str(q, 'q', { required: true, max: 100 });
    const d = await anilist(`query($s:String){Media(search:$s,type:ANIME,isAdult:false){${MEDIA_FIELDS} episodes duration season seasonYear studios(isMain:true){nodes{name}} trailer{site id} nextAiringEpisode{episode airingAt}}}`, { s });
    const m = d.Media;
    if (!m) throw new ApiError(404, 'Anime tidak ditemukan.');
    return {
      source: 'AniList',
      data: {
        id: m.id, judul: titleOf(m.title), format: m.format, status: m.status, episode: m.episodes, durasi_menit: m.duration, musim: m.season ? `${m.season} ${m.seasonYear}` : '',
        skor: m.averageScore != null ? m.averageScore / 10 : null, popularitas: m.popularity, genre: m.genres || [], studio: (m.studios?.nodes || []).map((x) => x.name),
        sinopsis: cleanText(m.description), gambar: m.coverImage?.large || '', trailer: m.trailer?.site === 'youtube' ? `https://www.youtube.com/watch?v=${m.trailer.id}` : '',
        episode_berikutnya: m.nextAiringEpisode ? { episode: m.nextAiringEpisode.episode, tayang: new Date(m.nextAiringEpisode.airingAt * 1000).toISOString() } : null, url: m.siteUrl,
      },
    };
  },

  'manga-info': async (q) => {
    const s = str(q, 'q', { required: true, max: 100 });
    const d = await anilist(`query($s:String){Media(search:$s,type:MANGA,isAdult:false){${MEDIA_FIELDS} chapters volumes startDate{year}}}`, { s });
    const m = d.Media;
    if (!m) throw new ApiError(404, 'Manga tidak ditemukan.');
    return {
      source: 'AniList',
      data: {
        id: m.id, judul: titleOf(m.title), format: m.format, status: m.status, chapter: m.chapters, volume: m.volumes, tahun: m.startDate?.year ?? null,
        skor: m.averageScore != null ? m.averageScore / 10 : null, popularitas: m.popularity, genre: m.genres || [], sinopsis: cleanText(m.description), gambar: m.coverImage?.large || '', url: m.siteUrl,
      },
    };
  },

  'karakter-anime': async (q) => {
    const s = str(q, 'q', { required: true, max: 100 });
    const d = await anilist('query($s:String){Character(search:$s){id name{full native} gender age dateOfBirth{month day} description(asHtml:false) image{large} siteUrl media(perPage:5,sort:POPULARITY_DESC){nodes{isAdult type title{romaji english}}}}}', { s });
    const c = d.Character;
    const media = c?.media?.nodes || [];
    if (!c || (media.length && media.every((n) => n.isAdult))) throw new ApiError(404, 'Karakter tidak ditemukan.');
    return {
      source: 'AniList',
      data: {
        id: c.id, nama: c.name?.full, nama_jepang: c.name?.native || '', gender: c.gender || '', umur: c.age || '',
        ulang_tahun: c.dateOfBirth?.month ? `${pad2(c.dateOfBirth.day || 0)}-${pad2(c.dateOfBirth.month)}` : '', deskripsi: cleanText(c.description, 600),
        gambar: c.image?.large || '', muncul_di: media.filter((n) => !n.isAdult).map((n) => ({ judul: n.title?.english || n.title?.romaji, jenis: n.type })), url: c.siteUrl,
      },
    };
  },

  'anime-jadwal': async (q) => {
    const w = todayWIB();
    const tanggal = str(q, 'tanggal', { max: 10 }) || `${w.y}-${pad2(w.m)}-${pad2(w.d)}`;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tanggal);
    if (!m) throw new ApiError(400, 'Format "tanggal" harus YYYY-MM-DD.');
    const start = Math.floor((Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - 7 * 3600 * 1000) / 1000);
    if (!Number.isFinite(start)) throw new ApiError(400, 'Tanggal tidak valid.');
    const query = 'query($a:Int,$b:Int,$p:Int){Page(page:$p,perPage:50){pageInfo{hasNextPage} airingSchedules(airingAt_greater:$a,airingAt_lesser:$b,sort:TIME){episode airingAt media{title{romaji english} siteUrl isAdult format}}}}';
    const items = [];
    for (let p = 1; p <= 3; p += 1) {
      const d = await anilist(query, { a: start - 1, b: start + 86400, p });
      items.push(...(d.Page?.airingSchedules || []));
      if (!d.Page?.pageInfo?.hasNextPage) break;
    }
    return {
      source: 'AniList',
      data: {
        tanggal, zona_waktu: 'WIB',
        jadwal: items.filter((x) => !x.media?.isAdult).map((x) => ({ jam: wibClock(x.airingAt), judul: x.media?.title?.romaji || '', judul_inggris: x.media?.title?.english || '', episode: x.episode, format: x.media?.format || '', url: x.media?.siteUrl || '' })),
      },
    };
  },

  // ----- Foto lanskap negara -----
  'foto-negara': async (q) => {
    const input = str(q, 'negara', { required: true, max: 60 });
    if (!/^[A-Za-z .'-]+$/.test(input)) throw new ApiError(400, 'Gunakan nama negara dalam bahasa Inggris, mis. Indonesia, Japan, Brazil.');
    const limit = num(q, 'limit', { def: 3, min: 1, max: 10, int: true });
    const nama = NEGARA_THE[input.toLowerCase()] || input.toLowerCase().split(/\s+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
    const d = await getJson(`https://commons.wikimedia.org/w/api.php?${qs({
      action: 'query', generator: 'categorymembers', gcmtitle: `Category:Landscapes of ${nama}`, gcmtype: 'file', gcmlimit: '50',
      prop: 'imageinfo', iiprop: 'url|extmetadata|mime', iiurlwidth: '1000', format: 'json', formatversion: '2',
    })}`, { timeout: 9000 });
    const pages = (Array.isArray(d.query?.pages) ? d.query.pages : []).filter((p) => p.imageinfo?.[0]?.mime === 'image/jpeg' && p.imageinfo[0].thumburl);
    if (!pages.length) throw new ApiError(404, 'Foto lanskap tidak ditemukan. Pakai nama negara dalam bahasa Inggris, mis. Indonesia, Japan, Brazil.');
    return {
      source: 'Wikimedia Commons',
      data: {
        negara: nama,
        foto: shuffle(pages).slice(0, limit).map((p) => {
          const i = p.imageinfo[0]; const em = i.extmetadata || {};
          return {
            judul: p.title.replace(/^File:/, '').replace(/_/g, ' ').replace(/\.\w+$/, ''), url: i.thumburl, url_asli: i.url,
            fotografer: stripHtml(em.Artist?.value || ''), lisensi: em.LicenseShortName?.value || '', halaman: i.descriptionurl || '',
          };
        }),
        catatan: 'Foto lanskap bebas lisensi dari Wikimedia Commons. Jika dipakai ulang, cantumkan fotografer dan lisensi sesuai halaman foto.',
      },
    };
  },
};
