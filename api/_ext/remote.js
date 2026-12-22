// Endpoint yang mengambil data dari API publik gratis (tanpa API key).
import crypto from 'node:crypto';
import { KITAB, cariKitab } from './alkitab-data.js';
import { ApiError, getJson, qs, enc, pad2, todayWIB, stripHtml, str, num, oneOf, geocode, geocodeMany } from './core.js';

const WMO = {
  0: 'Cerah', 1: 'Cerah berawan', 2: 'Berawan sebagian', 3: 'Mendung', 45: 'Berkabut', 48: 'Kabut beku',
  51: 'Gerimis ringan', 53: 'Gerimis', 55: 'Gerimis lebat', 56: 'Gerimis beku ringan', 57: 'Gerimis beku lebat',
  61: 'Hujan ringan', 63: 'Hujan sedang', 65: 'Hujan lebat', 66: 'Hujan beku ringan', 67: 'Hujan beku lebat',
  71: 'Salju ringan', 73: 'Salju sedang', 75: 'Salju lebat', 77: 'Butiran salju',
  80: 'Hujan singkat ringan', 81: 'Hujan singkat sedang', 82: 'Hujan singkat deras', 85: 'Salju singkat ringan', 86: 'Salju singkat lebat',
  95: 'Badai petir', 96: 'Badai petir dengan es ringan', 99: 'Badai petir dengan es lebat',
};
// Pilihan opsional: kosong = tidak dipakai, selain itu harus salah satu dari daftar.
const oneOfOpt = (q, name, allowed) => (q[name] == null || String(q[name]).trim() === '' ? '' : oneOf(q, name, allowed));

// Jikan kadang lambat atau membatasi permintaan: beri waktu lebih lama dan ulangi sekali.
async function jikanGet(url) {
  try {
    return await getJson(url, { timeout: 20000 });
  } catch (e) {
    if (e instanceof ApiError && [429, 502, 504].includes(e.status)) {
      await new Promise((r) => setTimeout(r, 1200));
      return getJson(url, { timeout: 20000 });
    }
    throw e;
  }
}

function jikanMap(a) {
  return {
    id: a.mal_id, judul: a.title, judul_inggris: a.title_english || '', jenis: a.type || '', episode: a.episodes ?? null, status: a.status || '',
    skor: a.score ?? null, peringkat: a.rank ?? null, tahun: a.year ?? null, musim: a.season || '',
    studio: (a.studios || []).map((x) => x.name), genre: (a.genres || []).map((x) => x.name),
    sinopsis: a.synopsis || '', gambar: a.images?.jpg?.image_url || '', url: a.url || '',
  };
}
// Jikan kadang mengembalikan entri ganda pada daftar musiman/jadwal.
function jikanList(d) {
  const seen = new Set();
  return (Array.isArray(d?.data) ? d.data : []).filter((a) => a && !seen.has(a.mal_id) && seen.add(a.mal_id)).map(jikanMap);
}

const cuaca = (c) => WMO[c] || 'Tidak diketahui';

function kategoriAqi(v) {
  if (v == null) return 'Tidak diketahui';
  if (v <= 50) return 'Baik';
  if (v <= 100) return 'Sedang';
  if (v <= 150) return 'Tidak sehat bagi kelompok sensitif';
  if (v <= 200) return 'Tidak sehat';
  if (v <= 300) return 'Sangat tidak sehat';
  return 'Berbahaya';
}

const dec = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
function shuffle(a) {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i -= 1) { const j = crypto.randomInt(i + 1); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}
const code3 = (q, name, def) => {
  const v = String(q[name] ?? def).trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(v)) throw new ApiError(400, `Parameter "${name}" harus kode mata uang 3 huruf, mis. USD, IDR.`);
  return v;
};
const bmkgShake = (f) => (f ? `https://data.bmkg.go.id/DataMKG/TEWS/${f}` : '');

// Data negara dari dataset terbuka mledoze/countries (REST Countries v3.1 sudah ditutup & kini wajib API key).
let countriesCache = null;
let countriesAt = 0;
async function loadCountries() {
  if (countriesCache && Date.now() - countriesAt < 6 * 3600 * 1000) return countriesCache;
  const list = await getJson('https://raw.githubusercontent.com/mledoze/countries/master/dist/countries.json', { timeout: 10000 });
  if (!Array.isArray(list) || !list.length) throw new ApiError(502, 'Data negara tidak tersedia.');
  countriesCache = list;
  countriesAt = Date.now();
  return list;
}

export const remote = {
  // ---------- Islami ----------
  'jadwal-sholat': async (q) => {
    const kota = str(q, 'kota', { required: true, max: 60 });
    const negara = str(q, 'negara', { def: 'Indonesia', max: 60 });
    const tanggal = str(q, 'tanggal', { max: 10 });
    if (tanggal && !/^\d{2}-\d{2}-\d{4}$/.test(tanggal)) throw new ApiError(400, 'Format "tanggal" harus DD-MM-YYYY.');
    const d = await getJson(`https://api.aladhan.com/v1/timingsByCity${tanggal ? `/${tanggal}` : ''}?${qs({ city: kota, country: negara, method: '20' })}`);
    const t = d?.data?.timings;
    if (!t) throw new ApiError(404, 'Jadwal untuk kota tersebut tidak ditemukan.');
    return {
      source: 'Aladhan (metode Kemenag RI)',
      data: {
        kota, negara, tanggal: d.data.date?.readable || '', zona_waktu: d.data.meta?.timezone || '',
        jadwal: { imsak: t.Imsak, subuh: t.Fajr, terbit: t.Sunrise, dzuhur: t.Dhuhr, ashar: t.Asr, maghrib: t.Maghrib, isya: t.Isha },
      },
    };
  },

  quran: async (q) => {
    const surah = num(q, 'surah', { required: true, min: 1, max: 114, int: true });
    const ayat = num(q, 'ayat', { min: 1, max: 286, int: true });
    const base = 'quran-uthmani,id.indonesian';
    if (ayat) {
      const d = await getJson(`https://api.alquran.cloud/v1/ayah/${surah}:${ayat}/editions/${base}`);
      const [ar, id] = Array.isArray(d.data) ? d.data : [];
      if (!ar || !id) throw new ApiError(404, 'Ayat tidak ditemukan.');
      return {
        source: 'Al Quran Cloud',
        data: {
          surah: { nomor: ar.surah.number, nama: ar.surah.englishName, nama_arab: ar.surah.name, arti: ar.surah.englishNameTranslation, jumlah_ayat: ar.surah.numberOfAyahs, tempat_turun: ar.surah.revelationType },
          ayat: { nomor: ar.numberInSurah, arab: ar.text, terjemahan: id.text },
        },
      };
    }
    const d = await getJson(`https://api.alquran.cloud/v1/surah/${surah}/editions/${base}`);
    const [ar, id] = Array.isArray(d.data) ? d.data : [];
    if (!ar || !id) throw new ApiError(404, 'Surah tidak ditemukan.');
    return {
      source: 'Al Quran Cloud',
      data: {
        surah: { nomor: ar.number, nama: ar.englishName, nama_arab: ar.name, arti: ar.englishNameTranslation, jumlah_ayat: ar.numberOfAyahs, tempat_turun: ar.revelationType },
        ayat: ar.ayahs.map((a, i) => ({ nomor: a.numberInSurah, arab: a.text, terjemahan: id.ayahs[i]?.text || '' })),
      },
    };
  },

  hijriah: async (q) => {
    const w = todayWIB();
    const tanggal = str(q, 'tanggal', { max: 10 }) || `${pad2(w.d)}-${pad2(w.m)}-${w.y}`;
    if (!/^\d{2}-\d{2}-\d{4}$/.test(tanggal)) throw new ApiError(400, 'Format "tanggal" harus DD-MM-YYYY.');
    const d = await getJson(`https://api.aladhan.com/v1/gToH/${tanggal}`);
    const h = d?.data?.hijri;
    if (!h) throw new ApiError(400, 'Tanggal tidak valid.');
    return {
      source: 'Aladhan',
      data: {
        masehi: tanggal,
        hijriah: { tanggal: h.date, hari: Number(h.day), bulan: h.month?.en, bulan_arab: h.month?.ar, bulan_nomor: h.month?.number, tahun: Number(h.year) },
        catatan: 'Hasil perhitungan; penetapan resmi Kemenag bisa berbeda 1 hari.',
      },
    };
  },

  // ---------- Keuangan ----------
  kurs: async (q) => {
    const from = code3(q, 'from', 'USD');
    const to = code3(q, 'to', 'IDR');
    const amount = num(q, 'amount', { def: 1, min: 0, max: 1e12 });
    const d = await getJson(`https://open.er-api.com/v6/latest/${from}`);
    if (d.result !== 'success') throw new ApiError(404, `Mata uang "${from}" tidak dikenali.`);
    const rate = d.rates?.[to];
    if (rate == null) throw new ApiError(404, `Mata uang "${to}" tidak dikenali.`);
    return {
      source: 'ExchangeRate-API (open.er-api.com)',
      data: { dari: from, ke: to, jumlah: amount, kurs: rate, hasil: Number((amount * rate).toFixed(6)), diperbarui: d.time_last_update_utc },
    };
  },

  crypto: async (q) => {
    const coin = str(q, 'coin', { required: true, max: 40 }).toLowerCase();
    if (!/^[a-z0-9-]+$/.test(coin)) throw new ApiError(400, 'Parameter "coin" tidak valid. Pakai id CoinGecko, mis. bitcoin.');
    const currency = str(q, 'currency', { def: 'usd,idr', max: 40 }).toLowerCase();
    if (!/^[a-z]{2,10}(,[a-z]{2,10}){0,4}$/.test(currency)) throw new ApiError(400, 'Parameter "currency" tidak valid, mis. usd,idr.');
    const d = await getJson(`https://api.coingecko.com/api/v3/simple/price?${qs({ ids: coin, vs_currencies: currency, include_24hr_change: 'true', include_market_cap: 'true' })}`);
    if (!d[coin]) throw new ApiError(404, 'Koin tidak ditemukan. Pakai id CoinGecko, mis. bitcoin, ethereum, solana.');
    return { source: 'CoinGecko', data: { coin, harga: d[coin] } };
  },

  // ---------- Referensi ----------
  negara: async (q) => {
    const name = str(q, 'name', { required: true, max: 80 });
    const list = await loadCountries();
    const l = name.toLowerCase();
    const exact = (c) => [c.name?.common, c.name?.official, c.cca2, c.cca3, ...(c.altSpellings || [])].some((x) => String(x || '').toLowerCase() === l);
    const partial = (c) => l.length >= 3 && [c.name?.common, c.name?.official].some((x) => String(x || '').toLowerCase().includes(l));
    const c = list.find(exact) || list.find(partial);
    if (!c) throw new ApiError(404, 'Negara tidak ditemukan. Gunakan nama bahasa Inggris atau kode negara, mis. Indonesia atau ID.');
    let populasi = null;
    try {
      const wb = await getJson(`https://api.worldbank.org/v2/country/${c.cca2}/indicator/SP.POP.TOTL?${qs({ format: 'json', mrv: '1' })}`);
      populasi = wb?.[1]?.[0]?.value ?? null;
    } catch { /* populasi opsional */ }
    const suffixes = c.idd?.suffixes || [];
    return {
      source: 'mledoze/countries, World Bank (populasi), flagcdn.com (bendera)',
      data: {
        nama: c.name?.common, nama_resmi: c.name?.official, kode: c.cca2, kode3: c.cca3, ibu_kota: c.capital || [],
        wilayah: c.region, subwilayah: c.subregion || '', populasi, luas_km2: c.area ?? null,
        bahasa: Object.values(c.languages || {}),
        mata_uang: Object.entries(c.currencies || {}).map(([kode, v]) => ({ kode, nama: v.name, simbol: v.symbol || '' })),
        kode_telepon: c.idd?.root ? `${c.idd.root}${suffixes.length === 1 ? suffixes[0] : ''}` : '',
        domain: c.tld || [], perbatasan: c.borders || [], koordinat: { lat: c.latlng?.[0] ?? null, lng: c.latlng?.[1] ?? null },
        bendera_emoji: c.flag || '', bendera: `https://flagcdn.com/w320/${String(c.cca2).toLowerCase()}.png`,
      },
    };
  },

  alkitab: async (q) => {
    const BASE = 'https://bible.helloao.org/api';
    const daftar = await getJson(`${BASE}/available_translations.json`);
    const semua = Array.isArray(daftar?.translations) ? daftar.translations : [];
    const indo = semua.filter((t) => t && (t.language === 'ind' || t.language === 'id' || /indones/i.test(`${t.languageName || ''} ${t.languageEnglishName || ''}`)));
    const infoTr = (t) => ({ id: t.id, nama: t.name || t.englishName || t.id, bahasa: t.languageEnglishName || t.languageName || t.language || '' });

    const kitabQ = str(q, 'kitab', { max: 40 });
    if (!kitabQ) {
      return {
        source: 'HelloAO Free Use Bible API',
        data: {
          kitab: KITAB.map(([kode, nama, inggris, pasal]) => ({ kode, nama, nama_inggris: inggris, jumlah_pasal: pasal })),
          terjemahan_indonesia: indo.map(infoTr),
        },
      };
    }
    const kitab = cariKitab(kitabQ);
    if (!kitab) throw new ApiError(400, 'Kitab tidak dikenali. Kosongkan "kitab" untuk melihat daftar, atau pakai nama Indonesia/Inggris atau kode 3 huruf (mis. Yohanes, John, JHN).');
    const pasal = num(q, 'pasal', { required: true, min: 1, max: kitab[3], int: true });
    const dari = num(q, 'ayat', { min: 1, int: true });
    const sampai = num(q, 'sampai', { min: 1, int: true });
    if (dari && sampai && sampai < dari) throw new ApiError(400, 'Parameter "sampai" tidak boleh lebih kecil dari "ayat".');

    const pilihan = str(q, 'terjemahan', { max: 40 });
    if (pilihan && !/^[A-Za-z0-9_.-]+$/.test(pilihan)) throw new ApiError(400, 'Parameter "terjemahan" tidak valid. Lihat daftar id di endpoint ini tanpa parameter "kitab".');
    // Jika terjemahan tidak diisi: coba semua terjemahan Indonesia, lalu BSB (Inggris) sebagai cadangan.
    const kandidat = pilihan ? [pilihan] : [...indo.map((t) => t.id), 'BSB'];
    let d = null;
    let tr = '';
    const dicoba = [];
    for (const id of kandidat) {
      dicoba.push(id);
      try {
        d = await getJson(`${BASE}/${enc(id)}/${kitab[0]}/${pasal}.json`);
        if (Array.isArray(d?.chapter?.content)) { tr = id; break; }
        d = null;
      } catch (e) {
        if (e instanceof ApiError && (e.status === 404 || e.status === 502)) continue;
        throw e;
      }
    }
    if (!d) throw new ApiError(404, `Pasal tidak ditemukan. Terjemahan yang dicoba: ${dicoba.join(', ')}.`);
    const meta = semua.find((t) => t?.id === tr);
    const cadangan = !pilihan && !indo.some((t) => t.id === tr);
    const teks = (n) => {
      if (typeof n === 'string') return n;
      if (Array.isArray(n)) return n.map(teks).join(' ');
      if (n && typeof n === 'object') {
        if (typeof n.text === 'string') return n.text;
        if (n.content != null) return teks(n.content);
      }
      return '';
    };
    const isi = Array.isArray(d?.chapter?.content) ? d.chapter.content : null;
    if (!isi) throw new ApiError(502, 'Format respons sumber tidak dikenali.');
    let ayat = isi.filter((x) => x?.type === 'verse').map((x) => ({ nomor: Number(x.number), teks: teks(x.content).replace(/\s+/g, ' ').trim() }));
    if (dari) ayat = ayat.filter((a) => a.nomor >= dari && a.nomor <= (sampai || dari));
    if (!ayat.length) throw new ApiError(404, 'Ayat tidak ditemukan.');
    return {
      source: 'HelloAO Free Use Bible API',
      data: {
        kitab: { kode: kitab[0], nama: kitab[1], nama_inggris: kitab[2] },
        pasal,
        terjemahan: meta ? infoTr(meta) : { id: tr, nama: tr, bahasa: '' },
        ...(cadangan ? { catatan: `Terjemahan Indonesia tidak memiliki pasal ini di sumber, memakai ${tr} (Inggris).` } : {}),
        ayat,
      },
    };
  },

  hadits: async (q) => {
    const BASE = 'https://api.hadith.gading.dev';
    const kitab = str(q, 'kitab', { max: 30 }).toLowerCase();
    if (!kitab) {
      const d = await getJson(`${BASE}/books`);
      const list = Array.isArray(d?.data) ? d.data : [];
      return { source: 'Hadith API (gading.dev)', data: { kitab: list.map((b) => ({ id: b.id, nama: b.name, jumlah_hadits: b.available })) } };
    }
    if (!/^[a-z-]+$/.test(kitab)) throw new ApiError(400, 'Parameter "kitab" tidak valid. Kosongkan untuk melihat daftar kitab.');
    const nomor = num(q, 'nomor', { min: 1, int: true });
    const dari = num(q, 'dari', { min: 1, int: true });
    const sampai = num(q, 'sampai', { min: 1, int: true });
    let url;
    if (nomor) url = `${BASE}/books/${kitab}/${nomor}`;
    else if (dari) {
      const akhir = sampai || dari + 4;
      if (akhir < dari) throw new ApiError(400, 'Parameter "sampai" tidak boleh lebih kecil dari "dari".');
      if (akhir - dari + 1 > 20) throw new ApiError(400, 'Maksimal 20 hadits per permintaan.');
      url = `${BASE}/books/${kitab}?range=${dari}-${akhir}`;
    } else throw new ApiError(400, 'Isi "nomor" untuk satu hadits, atau "dari" (dan opsional "sampai") untuk rentang.');
    let d;
    try {
      d = await getJson(url);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) throw new ApiError(404, 'Hadits atau kitab tidak ditemukan.');
      throw e;
    }
    const raw = d?.data?.contents;
    const items = (Array.isArray(raw) ? raw : raw ? [raw] : []).map((h) => ({ nomor: h.number, arab: h.arab, terjemahan: h.id }));
    if (!items.length) throw new ApiError(404, 'Hadits tidak ditemukan.');
    return {
      source: 'Hadith API (gading.dev)',
      data: { kitab: { id: d.data.id || kitab, nama: d.data.name || kitab, jumlah_hadits: d.data.available ?? null }, hadits: items },
    };
  },

  kamus: async (q) => {
    const word = str(q, 'word', { required: true, max: 40 }).toLowerCase();
    if (!/^[a-z'-]+$/.test(word)) throw new ApiError(400, 'Parameter "word" harus satu kata bahasa Inggris.');
    const d = await getJson(`https://api.dictionaryapi.dev/api/v2/entries/en/${enc(word)}`);
    const e = Array.isArray(d) ? d[0] : null;
    if (!e) throw new ApiError(404, 'Kata tidak ditemukan.');
    return {
      source: 'Free Dictionary API',
      data: {
        kata: e.word, fonetik: e.phonetic || e.phonetics?.find((p) => p.text)?.text || '', audio: e.phonetics?.find((p) => p.audio)?.audio || '',
        arti: (e.meanings || []).map((m) => ({
          jenis: m.partOfSpeech,
          definisi: (m.definitions || []).slice(0, 3).map((x) => ({ definisi: x.definition, contoh: x.example || '' })),
          sinonim: (m.synonyms || []).slice(0, 6),
        })),
      },
    };
  },

  buku: async (q) => {
    const query = str(q, 'q', { required: true, max: 100 });
    const limit = num(q, 'limit', { def: 10, min: 1, max: 20, int: true });
    const d = await getJson(`https://openlibrary.org/search.json?${qs({ q: query, limit: String(limit), fields: 'key,title,author_name,first_publish_year,cover_i,number_of_pages_median,subject' })}`);
    const docs = Array.isArray(d.docs) ? d.docs : [];
    return {
      source: 'Open Library',
      data: {
        total: d.numFound ?? docs.length,
        hasil: docs.map((b) => ({
          judul: b.title, penulis: b.author_name || [], tahun_terbit_pertama: b.first_publish_year || null, halaman: b.number_of_pages_median || null,
          subjek: (b.subject || []).slice(0, 5), sampul: b.cover_i ? `https://covers.openlibrary.org/b/id/${b.cover_i}-M.jpg` : '', url: `https://openlibrary.org${b.key}`,
        })),
      },
    };
  },

  'tv-series': async (q) => {
    const query = str(q, 'q', { required: true, max: 100 });
    const list = await getJson(`https://api.tvmaze.com/search/shows?${qs({ q: query })}`);
    return {
      source: 'TVmaze',
      data: (Array.isArray(list) ? list : []).slice(0, 8).map(({ show: s }) => ({
        id: s.id, judul: s.name, jenis: s.type, bahasa: s.language, genre: s.genres || [], status: s.status, tayang_perdana: s.premiered, tamat: s.ended,
        rating: s.rating?.average ?? null, jaringan: s.network?.name || s.webChannel?.name || '', poster: s.image?.medium || '', sinopsis: stripHtml(s.summary), url: s.url,
      })),
    };
  },

  'on-this-day': async (q) => {
    const w = todayWIB();
    const date = str(q, 'date', { max: 5 }) || `${pad2(w.m)}-${pad2(w.d)}`;
    const m = /^(\d{2})-(\d{2})$/.exec(date);
    if (!m || Number(m[1]) < 1 || Number(m[1]) > 12 || Number(m[2]) < 1 || Number(m[2]) > 31) throw new ApiError(400, 'Format "date" harus MM-DD, mis. 08-17.');
    const limit = num(q, 'limit', { def: 10, min: 1, max: 30, int: true });
    const d = await getJson(`https://api.wikimedia.org/feed/v1/wikipedia/en/onthisday/events/${m[1]}/${m[2]}`);
    const events = (Array.isArray(d.events) ? d.events : []).sort((a, b) => b.year - a.year).slice(0, limit);
    return {
      source: 'Wikipedia (English)',
      data: { tanggal: date, peristiwa: events.map((e) => ({ tahun: e.year, teks: e.text, link: e.pages?.[0]?.content_urls?.desktop?.page || '' })) },
    };
  },

  'hari-libur': async (q) => {
    const year = num(q, 'year', { def: todayWIB().y, min: 1990, max: 2100, int: true });
    const country = str(q, 'country', { def: 'ID', max: 2 }).toUpperCase();
    if (!/^[A-Z]{2}$/.test(country)) throw new ApiError(400, 'Parameter "country" harus kode negara 2 huruf, mis. ID.');
    const d = await getJson(`https://date.nager.at/api/v3/PublicHolidays/${year}/${country}`);
    return {
      source: 'Nager.Date',
      data: (Array.isArray(d) ? d : []).map((h) => ({ tanggal: h.date, nama_lokal: h.localName, nama: h.name, nasional: !!h.global })),
    };
  },

  // ---------- Alam & Lokasi ----------
  geocode: async (q) => {
    const query = str(q, 'q', { required: true, max: 100 });
    const limit = num(q, 'limit', { def: 5, min: 1, max: 10, int: true });
    return { source: 'Open-Meteo Geocoding', data: await geocodeMany(query, limit) };
  },

  'kualitas-udara': async (q) => {
    const kota = str(q, 'kota', { required: true, max: 80 });
    const loc = await geocode(kota);
    const d = await getJson(`https://air-quality-api.open-meteo.com/v1/air-quality?${qs({ latitude: loc.latitude, longitude: loc.longitude, current: 'us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone', timezone: 'auto' })}`);
    const c = d.current;
    if (!c) throw new ApiError(502, 'Data kualitas udara tidak tersedia untuk lokasi ini.');
    return {
      source: 'Open-Meteo Air Quality',
      data: {
        lokasi: `${loc.nama}, ${loc.provinsi ? `${loc.provinsi}, ` : ''}${loc.negara}`, waktu: c.time,
        aqi_us: c.us_aqi, kategori: kategoriAqi(c.us_aqi),
        polutan: { pm2_5: c.pm2_5, pm10: c.pm10, karbon_monoksida: c.carbon_monoxide, nitrogen_dioksida: c.nitrogen_dioxide, sulfur_dioksida: c.sulphur_dioxide, ozon: c.ozone },
        satuan: d.current_units?.pm2_5 || 'μg/m³',
      },
    };
  },

  matahari: async (q) => {
    const kota = str(q, 'kota', { required: true, max: 80 });
    const loc = await geocode(kota);
    const d = await getJson(`https://api.open-meteo.com/v1/forecast?${qs({ latitude: loc.latitude, longitude: loc.longitude, daily: 'sunrise,sunset,daylight_duration', timezone: 'auto', forecast_days: '1' })}`);
    const x = d.daily;
    if (!x?.sunrise?.length) throw new ApiError(502, 'Data tidak tersedia.');
    const dur = Math.round(x.daylight_duration[0]);
    return {
      source: 'Open-Meteo',
      data: {
        lokasi: `${loc.nama}, ${loc.negara}`, zona_waktu: d.timezone, tanggal: x.time[0], terbit: x.sunrise[0], terbenam: x.sunset[0],
        lama_siang: `${Math.floor(dur / 3600)} jam ${Math.floor((dur % 3600) / 60)} menit`,
      },
    };
  },

  'prakiraan-cuaca': async (q) => {
    const kota = str(q, 'kota', { required: true, max: 80 });
    const hari = num(q, 'hari', { def: 7, min: 1, max: 14, int: true });
    const loc = await geocode(kota);
    const d = await getJson(`https://api.open-meteo.com/v1/forecast?${qs({
      latitude: loc.latitude, longitude: loc.longitude, timezone: 'auto', forecast_days: String(hari),
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum',
    })}`);
    const c = d.current; const x = d.daily;
    if (!c || !x) throw new ApiError(502, 'Data prakiraan tidak tersedia.');
    return {
      source: 'Open-Meteo',
      data: {
        lokasi: `${loc.nama}, ${loc.provinsi ? `${loc.provinsi}, ` : ''}${loc.negara}`, zona_waktu: d.timezone,
        saat_ini: { suhu_c: c.temperature_2m, terasa_c: c.apparent_temperature, kelembapan_persen: c.relative_humidity_2m, angin_kmh: c.wind_speed_10m, cuaca: cuaca(c.weather_code) },
        harian: x.time.map((t, i) => ({
          tanggal: t, cuaca: cuaca(x.weather_code[i]), suhu_min_c: x.temperature_2m_min[i], suhu_maks_c: x.temperature_2m_max[i],
          peluang_hujan_persen: x.precipitation_probability_max[i], curah_hujan_mm: x.precipitation_sum[i],
        })),
      },
    };
  },

  iss: async () => {
    const d = await getJson('https://api.wheretheiss.at/v1/satellites/25544');
    return {
      source: 'wheretheiss.at',
      data: { latitude: d.latitude, longitude: d.longitude, ketinggian_km: d.altitude, kecepatan_kmh: d.velocity, visibilitas: d.visibility, waktu_unix: d.timestamp },
    };
  },

  'gempa-list': async (q) => {
    const type = oneOf(q, 'type', ['m5', 'dirasakan'], 'm5');
    const file = type === 'm5' ? 'gempaterkini' : 'gempadirasakan';
    const d = await getJson(`https://data.bmkg.go.id/DataMKG/TEWS/${file}.json`);
    const list = d?.Infogempa?.gempa;
    if (!Array.isArray(list)) throw new ApiError(502, 'Data BMKG tidak tersedia.');
    return {
      source: 'BMKG',
      data: list.map((g) => ({
        tanggal: g.Tanggal, jam: g.Jam, magnitude: g.Magnitude, kedalaman: g.Kedalaman, lokasi: g.Wilayah, koordinat: g.Coordinates,
        potensi: g.Potensi || '', dirasakan: g.Dirasakan || '', shakemap: bmkgShake(g.Shakemap),
      })),
    };
  },

  // ---------- Hiburan ----------
  trivia: async (q) => {
    const amount = num(q, 'amount', { def: 5, min: 1, max: 10, int: true });
    const params = { amount: String(amount), encode: 'url3986' };
    const difficulty = String(q.difficulty || '').toLowerCase();
    if (difficulty) { oneOf(q, 'difficulty', ['easy', 'medium', 'hard']); params.difficulty = difficulty; }
    const category = num(q, 'category', { min: 9, max: 32, int: true });
    if (category) params.category = String(category);
    const d = await getJson(`https://opentdb.com/api.php?${qs(params)}`);
    if (d.response_code === 5) throw new ApiError(429, 'Terlalu cepat. Tunggu beberapa detik lalu coba lagi.');
    if (d.response_code !== 0 || !Array.isArray(d.results)) throw new ApiError(404, 'Soal tidak ditemukan untuk filter tersebut.');
    return {
      source: 'Open Trivia DB',
      data: d.results.map((r) => {
        const benar = dec(r.correct_answer);
        return { kategori: dec(r.category), tingkat: r.difficulty, pertanyaan: dec(r.question), opsi: shuffle([benar, ...r.incorrect_answers.map(dec)]), jawaban_benar: benar };
      }),
    };
  },

  quote: async () => {
    const d = await getJson('https://zenquotes.io/api/random');
    const x = Array.isArray(d) ? d[0] : null;
    if (!x?.q) throw new ApiError(502, 'Kutipan tidak tersedia.');
    return { source: 'ZenQuotes (zenquotes.io)', data: { kutipan: x.q, penulis: x.a } };
  },

  fakta: async () => {
    const d = await getJson('https://uselessfacts.jsph.pl/api/v2/facts/random?language=en');
    if (!d?.text) throw new ApiError(502, 'Fakta tidak tersedia.');
    return { source: 'Useless Facts', data: { fakta: d.text, sumber: d.source_url || '' } };
  },

  saran: async () => {
    const d = await getJson('https://api.adviceslip.com/advice');
    if (!d?.slip?.advice) throw new ApiError(502, 'Saran tidak tersedia.');
    return { source: 'Advice Slip', data: { id: d.slip.id, saran: d.slip.advice } };
  },

  'tebak-nama': async (q) => {
    const name = str(q, 'name', { required: true, max: 40 }).split(/\s+/)[0];
    const [age, gender, nat] = await Promise.all([
      getJson(`https://api.agify.io/?${qs({ name })}`),
      getJson(`https://api.genderize.io/?${qs({ name })}`),
      getJson(`https://api.nationalize.io/?${qs({ name })}`),
    ]);
    return {
      source: 'agify.io, genderize.io, nationalize.io',
      data: {
        nama: name, perkiraan_umur: age.age ?? null, perkiraan_gender: gender.gender ?? null, peluang_gender: gender.probability ?? null,
        perkiraan_negara: (nat.country || []).slice(0, 3).map((c) => ({ kode: c.country_id, peluang: Number(c.probability.toFixed(3)) })),
        catatan: 'Hanya tebakan statistik berdasarkan nama, bukan fakta.',
      },
    };
  },

  'random-animal': async (q) => {
    const type = oneOf(q, 'type', ['dog', 'cat', 'fox', 'duck'], 'dog');
    let url = '';
    if (type === 'dog') url = (await getJson('https://dog.ceo/api/breeds/image/random')).message;
    if (type === 'cat') url = (await getJson('https://api.thecatapi.com/v1/images/search'))?.[0]?.url;
    if (type === 'fox') url = (await getJson('https://randomfox.ca/floof/')).image;
    if (type === 'duck') url = (await getJson('https://random-d.uk/api/v2/random')).url;
    if (!url) throw new ApiError(502, 'Gambar tidak tersedia.');
    return { source: { dog: 'dog.ceo', cat: 'TheCatAPI', fox: 'randomfox.ca', duck: 'random-d.uk' }[type], data: { tipe: type, url } };
  },

  pokemon: async (q) => {
    const name = str(q, 'name', { required: true, max: 40 }).toLowerCase();
    if (!/^[a-z0-9-]+$/.test(name)) throw new ApiError(400, 'Parameter "name" tidak valid. Contoh: pikachu atau 25.');
    const d = await getJson(`https://pokeapi.co/api/v2/pokemon/${enc(name)}`);
    return {
      source: 'PokeAPI',
      data: {
        id: d.id, nama: d.name, tinggi_m: d.height / 10, berat_kg: d.weight / 10, pengalaman_dasar: d.base_experience,
        tipe: d.types.map((t) => t.type.name),
        kemampuan: d.abilities.map((a) => ({ nama: a.ability.name, tersembunyi: a.is_hidden })),
        statistik: Object.fromEntries(d.stats.map((s) => [s.stat.name, s.base_stat])),
        gambar: d.sprites?.other?.['official-artwork']?.front_default || d.sprites?.front_default || '',
      },
    };
  },

  'anime-cari': async (q) => {
    const query = str(q, 'q', { required: true, max: 100 });
    const limit = num(q, 'limit', { def: 8, min: 1, max: 15, int: true });
    const jenis = oneOfOpt(q, 'jenis', ['tv', 'movie', 'ova', 'ona', 'special', 'music']);
    const p = { q: query, limit: String(limit) };
    if (jenis) p.type = jenis;
    const d = await jikanGet(`https://api.jikan.moe/v4/anime?${qs(p)}`);
    return { source: 'Jikan (MyAnimeList)', data: jikanList(d) };
  },

  'anime-detail': async (q) => {
    const id = num(q, 'id', { required: true, min: 1, int: true });
    const d = await jikanGet(`https://api.jikan.moe/v4/anime/${id}/full`);
    const a = d?.data;
    if (!a || typeof a !== 'object') throw new ApiError(404, 'Anime tidak ditemukan.');
    return {
      source: 'Jikan (MyAnimeList)',
      data: {
        ...jikanMap(a),
        judul_jepang: a.title_japanese || '', durasi: a.duration || '', rating_usia: a.rating || '', anggota: a.members ?? null, favorit: a.favorites ?? null,
        tayang: a.aired?.string || '', siaran: a.broadcast?.string || '', sumber_cerita: a.source || '', trailer: a.trailer?.url || '',
        lagu_pembuka: (a.theme?.openings || []).slice(0, 5), lagu_penutup: (a.theme?.endings || []).slice(0, 5),
        tema: (a.themes || []).map((g) => g.name),
      },
    };
  },

  'anime-top': async (q) => {
    const filter = oneOfOpt(q, 'filter', ['airing', 'upcoming', 'bypopularity', 'favorite']);
    const limit = num(q, 'limit', { def: 10, min: 1, max: 25, int: true });
    const p = { limit: String(limit) };
    if (filter) p.filter = filter;
    const d = await jikanGet(`https://api.jikan.moe/v4/top/anime?${qs(p)}`);
    return { source: 'Jikan (MyAnimeList)', data: jikanList(d) };
  },

  'anime-musim': async (q) => {
    const tahun = num(q, 'tahun', { min: 1960, max: 2100, int: true });
    const musim = oneOfOpt(q, 'musim', ['winter', 'spring', 'summer', 'fall']);
    const limit = num(q, 'limit', { def: 15, min: 1, max: 25, int: true });
    if (!!tahun !== !!musim) throw new ApiError(400, 'Isi "tahun" dan "musim" bersamaan, atau kosongkan keduanya untuk musim berjalan.');
    const path = tahun ? `${tahun}/${musim}` : 'now';
    const d = await jikanGet(`https://api.jikan.moe/v4/seasons/${path}?${qs({ limit: String(limit) })}`);
    return { source: 'Jikan (MyAnimeList)', data: jikanList(d) };
  },

  'anime-jadwal': async (q) => {
    const hariIni = (() => { const w = todayWIB(); return ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date(Date.UTC(w.y, w.m - 1, w.d)).getUTCDay()]; })();
    const hari = oneOf(q, 'hari', ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'], hariIni);
    const limit = num(q, 'limit', { def: 15, min: 1, max: 25, int: true });
    const d = await jikanGet(`https://api.jikan.moe/v4/schedules?${qs({ filter: hari, limit: String(limit) })}`);
    return { source: 'Jikan (MyAnimeList)', data: { hari, anime: jikanList(d) } };
  },

  'manga-cari': async (q) => {
    const query = str(q, 'q', { required: true, max: 100 });
    const limit = num(q, 'limit', { def: 8, min: 1, max: 15, int: true });
    const d = await jikanGet(`https://api.jikan.moe/v4/manga?${qs({ q: query, limit: String(limit) })}`);
    const seen = new Set();
    return {
      source: 'Jikan (MyAnimeList)',
      data: (Array.isArray(d?.data) ? d.data : []).filter((m) => m && !seen.has(m.mal_id) && seen.add(m.mal_id)).map((m) => ({
        id: m.mal_id, judul: m.title, judul_inggris: m.title_english || '', jenis: m.type || '', bab: m.chapters ?? null, volume: m.volumes ?? null,
        status: m.status || '', skor: m.score ?? null, peringkat: m.rank ?? null, penulis: (m.authors || []).map((x) => x.name), genre: (m.genres || []).map((x) => x.name),
        sinopsis: m.synopsis || '', gambar: m.images?.jpg?.image_url || '', url: m.url || '',
      })),
    };
  },

  'karakter-anime': async (q) => {
    const query = str(q, 'q', { required: true, max: 100 });
    const limit = num(q, 'limit', { def: 8, min: 1, max: 15, int: true });
    const d = await jikanGet(`https://api.jikan.moe/v4/characters?${qs({ q: query, limit: String(limit), order_by: 'favorites', sort: 'desc' })}`);
    return {
      source: 'Jikan (MyAnimeList)',
      data: (Array.isArray(d?.data) ? d.data : []).map((c) => ({
        id: c.mal_id, nama: c.name, nama_jepang: c.name_kanji || '', julukan: c.nicknames || [], favorit: c.favorites ?? null,
        tentang: (c.about || '').slice(0, 1200), gambar: c.images?.jpg?.image_url || '', url: c.url || '',
      })),
    };
  },

  'anime-rekomendasi': async (q) => {
    const id = num(q, 'id', { required: true, min: 1, int: true });
    const limit = num(q, 'limit', { def: 10, min: 1, max: 25, int: true });
    const d = await jikanGet(`https://api.jikan.moe/v4/anime/${id}/recommendations`);
    const list = (Array.isArray(d?.data) ? d.data : []).filter((r) => r?.entry).slice(0, limit);
    return { source: 'Jikan (MyAnimeList)', data: list.map((r) => ({ id: r.entry.mal_id, judul: r.entry.title, suara: r.votes ?? null, gambar: r.entry.images?.jpg?.image_url || '', url: r.entry.url || '' })) };
  },

  ghibli: async (q) => {
    const query = str(q, 'q', { max: 80 }).toLowerCase();
    const d = await getJson('https://ghibliapi.vercel.app/films');
    let list = Array.isArray(d) ? d : [];
    if (query) list = list.filter((f) => `${f.title} ${f.original_title} ${f.original_title_romanised}`.toLowerCase().includes(query));
    if (!list.length) throw new ApiError(404, 'Film tidak ditemukan.');
    return {
      source: 'Studio Ghibli API',
      data: list.map((f) => ({
        id: f.id, judul: f.title, judul_jepang: f.original_title || '', judul_romaji: f.original_title_romanised || '', sutradara: f.director, produser: f.producer,
        tahun: Number(f.release_date) || null, durasi_menit: Number(f.running_time) || null, skor_rt: Number(f.rt_score) || null, sinopsis: f.description || '', poster: f.image || '',
      })),
    };
  },

  koktail: async (q) => {
    const query = str(q, 'q', { required: true, max: 60 });
    const d = await getJson(`https://www.thecocktaildb.com/api/json/v1/1/search.php?${qs({ s: query })}`);
    const list = Array.isArray(d?.drinks) ? d.drinks : [];
    if (!list.length) throw new ApiError(404, 'Koktail tidak ditemukan.');
    return {
      source: 'TheCocktailDB',
      data: list.slice(0, 10).map((x) => {
        const bahan = [];
        for (let i = 1; i <= 15; i++) {
          const n = x[`strIngredient${i}`];
          if (n && String(n).trim()) bahan.push({ bahan: String(n).trim(), takaran: String(x[`strMeasure${i}`] || '').trim() });
        }
        return { id: x.idDrink, nama: x.strDrink, kategori: x.strCategory || '', beralkohol: x.strAlcoholic || '', gelas: x.strGlass || '', bahan, cara: x.strInstructions || '', gambar: x.strDrinkThumb || '' };
      }),
    };
  },

  'itunes-cari': async (q) => {
    const query = str(q, 'q', { required: true, max: 100 });
    const limit = num(q, 'limit', { def: 10, min: 1, max: 25, int: true });
    const jenis = oneOfOpt(q, 'jenis', ['song', 'album', 'musicVideo', 'podcast', 'movie', 'ebook', 'software']) || 'song';
    const negara = (str(q, 'negara', { max: 2 }) || 'ID').toUpperCase();
    if (!/^[A-Z]{2}$/.test(negara)) throw new ApiError(400, 'Parameter "negara" harus kode 2 huruf, mis. ID atau US.');
    const d = await getJson(`https://itunes.apple.com/search?${qs({ term: query, entity: jenis, limit: String(limit), country: negara })}`);
    return {
      source: 'iTunes Search API',
      data: (Array.isArray(d?.results) ? d.results : []).map((r) => ({
        judul: r.trackName || r.collectionName || r.artistName || '', artis: r.artistName || '', album: r.collectionName || '', genre: r.primaryGenreName || '',
        rilis: (r.releaseDate || '').slice(0, 10), harga: r.trackPrice ?? r.collectionPrice ?? null, mata_uang: r.currency || '',
        cuplikan: r.previewUrl || '', gambar: (r.artworkUrl100 || '').replace('100x100', '600x600'), url: r.trackViewUrl || r.collectionViewUrl || r.artistViewUrl || '',
      })),
    };
  },

  'docker-hub': async (q) => {
    const name = str(q, 'name', { required: true, max: 100 }).toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]*(\/[a-z0-9][a-z0-9._-]*)?$/.test(name)) throw new ApiError(400, 'Format "name" salah. Contoh: nginx atau bitnami/redis.');
    const path = name.includes('/') ? name : `library/${name}`;
    const d = await getJson(`https://hub.docker.com/v2/repositories/${path}`);
    return {
      source: 'Docker Hub',
      data: { nama: `${d.namespace}/${d.name}`, deskripsi: d.description || '', bintang: d.star_count ?? 0, diunduh: d.pull_count ?? 0, diperbarui: d.last_updated || '', dibuat: d.date_registered || '', pribadi: !!d.is_private, url: `https://hub.docker.com/${name.includes('/') ? 'r/' : '_/'}${name.replace(/^library\//, '')}` },
    };
  },

  buah: async (q) => {
    const name = str(q, 'name', { required: true, max: 40 }).toLowerCase();
    if (!/^[a-z -]+$/.test(name)) throw new ApiError(400, 'Parameter "name" harus nama buah dalam bahasa Inggris, mis. apple.');
    const d = await getJson(`https://www.fruityvice.com/api/fruit/${enc(name)}`);
    if (!d || !d.name) throw new ApiError(404, 'Buah tidak ditemukan.');
    const n = d.nutritions || {};
    return {
      source: 'Fruityvice',
      data: { nama: d.name, famili: d.family || '', genus: d.genus || '', ordo: d.order || '', per_100g: { kalori: n.calories ?? null, lemak: n.fat ?? null, gula: n.sugar ?? null, karbohidrat: n.carbohydrates ?? null, protein: n.protein ?? null } },
    };
  },

  'anime-info': async (q) => {
    const query = str(q, 'q', { required: true, max: 100 });
    const limit = num(q, 'limit', { def: 5, min: 1, max: 10, int: true });
    const d = await getJson(`https://kitsu.io/api/edge/anime?${qs({ 'filter[text]': query, 'page[limit]': String(limit) })}`, { headers: { Accept: 'application/vnd.api+json' } });
    const list = Array.isArray(d.data) ? d.data : [];
    return {
      source: 'Kitsu',
      data: list.map((a) => {
        const t = a.attributes || {};
        const rating = t.averageRating ? Number((Number(t.averageRating) / 10).toFixed(2)) : null;
        return {
          id: a.id, judul: t.canonicalTitle, judul_inggris: t.titles?.en || '', jenis: t.subtype, episode: t.episodeCount ?? null, status: t.status,
          skor: rating, tayang_perdana: t.startDate || '', tamat: t.endDate || '', sinopsis: t.synopsis || '', gambar: t.posterImage?.small || '', url: `https://kitsu.io/anime/${t.slug}`,
        };
      }),
    };
  },

  // ---------- Utilitas & Developer ----------
  shorturl: async (q) => {
    const url = str(q, 'url', { required: true, max: 2000 });
    let u;
    try { u = new URL(url); } catch { throw new ApiError(400, 'Parameter "url" bukan URL yang valid.'); }
    if (!/^https?:$/.test(u.protocol)) throw new ApiError(400, 'URL harus diawali http:// atau https://.');
    const d = await getJson(`https://is.gd/create.php?${qs({ format: 'json', url: u.href })}`, { allowError: true });
    if (d.errorcode) throw new ApiError(400, String(d.errormessage || 'Gagal memperpendek URL.'));
    return { source: 'is.gd', data: { asli: u.href, pendek: d.shorturl } };
  },

  'dns-lookup': async (q) => {
    const domain = str(q, 'domain', { required: true, max: 253 }).replace(/^https?:\/\//i, '').split(/[/?#]/)[0].toLowerCase();
    if (!/^(?=.{1,253}$)([a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?\.)+[a-z]{2,63}$/.test(domain)) throw new ApiError(400, 'Parameter "domain" tidak valid, mis. google.com.');
    const type = oneOf(q, 'type', ['a', 'aaaa', 'mx', 'txt', 'ns', 'cname', 'soa'], 'a').toUpperCase();
    const d = await getJson(`https://dns.google/resolve?${qs({ name: domain, type })}`);
    if (d.Status === 3) throw new ApiError(404, 'Domain tidak ditemukan (NXDOMAIN).');
    return {
      source: 'Google Public DNS',
      data: { domain, tipe: type, status: d.Status, jawaban: (d.Answer || []).map((a) => ({ nama: a.name, ttl: a.TTL, data: a.data })) },
    };
  },

  pypi: async (q) => {
    const name = str(q, 'name', { required: true, max: 100 });
    if (!/^[A-Za-z0-9._-]+$/.test(name)) throw new ApiError(400, 'Nama paket tidak valid.');
    const d = await getJson(`https://pypi.org/pypi/${enc(name)}/json`);
    const i = d.info || {};
    return {
      source: 'PyPI',
      data: {
        nama: i.name, versi: i.version, ringkasan: i.summary || '', penulis: i.author || '', lisensi: i.license || '', python: i.requires_python || '',
        halaman: i.package_url, beranda: i.home_page || i.project_urls?.Homepage || '', jumlah_rilis: Object.keys(d.releases || {}).length,
        diunggah: d.urls?.[0]?.upload_time || '',
      },
    };
  },
};
