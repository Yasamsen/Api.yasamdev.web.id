// Endpoint yang dihitung langsung di server (tanpa layanan eksternal, jadi cepat & stabil).
import crypto from 'node:crypto';
import { ASMAUL_HUSNA } from './asmaulhusna.js';
import { ApiError, str, num, oneOf, todayWIB } from './core.js';

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const PASARAN = ['Legi', 'Pahing', 'Pon', 'Wage', 'Kliwon'];
const round = (n, p = 2) => Number(n.toFixed(p));

// ---------- terbilang ----------
const SATUAN = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
function terbilangInt(n) {
  if (n < 12) return SATUAN[n];
  if (n < 20) return `${terbilangInt(n - 10)} belas`;
  if (n < 100) return `${terbilangInt(Math.floor(n / 10))} puluh${n % 10 ? ` ${terbilangInt(n % 10)}` : ''}`;
  if (n < 200) return `seratus${n - 100 ? ` ${terbilangInt(n - 100)}` : ''}`;
  if (n < 1000) return `${terbilangInt(Math.floor(n / 100))} ratus${n % 100 ? ` ${terbilangInt(n % 100)}` : ''}`;
  if (n < 2000) return `seribu${n - 1000 ? ` ${terbilangInt(n - 1000)}` : ''}`;
  const tiers = [[1e12, 'triliun'], [1e9, 'miliar'], [1e6, 'juta'], [1e3, 'ribu']];
  for (const [v, name] of tiers) {
    if (n >= v) return `${terbilangInt(Math.floor(n / v))} ${name}${n % v ? ` ${terbilangInt(n % v)}` : ''}`;
  }
  return '';
}

// ---------- konversi satuan ----------
const UNITS = {
  panjang: { mm: 0.001, cm: 0.01, m: 1, km: 1000, inch: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344 },
  massa: { mg: 1e-6, g: 0.001, kg: 1, ton: 1000, oz: 0.028349523125, lb: 0.45359237 },
  volume: { ml: 0.001, l: 1, gal: 3.785411784, cup: 0.2365882365 },
  waktu: { ms: 0.001, s: 1, menit: 60, jam: 3600, hari: 86400, minggu: 604800 },
  kecepatan: { mps: 1, kmh: 1000 / 3600, mph: 0.44704, knot: 0.5144444444 },
  luas: { m2: 1, km2: 1e6, ha: 1e4, acre: 4046.8564224, ft2: 0.09290304 },
};
const TEMPS = ['c', 'f', 'k'];
function toKelvin(v, u) { return u === 'c' ? v + 273.15 : u === 'f' ? (v - 32) * 5 / 9 + 273.15 : v; }
function fromKelvin(v, u) { return u === 'c' ? v - 273.15 : u === 'f' ? (v - 273.15) * 9 / 5 + 32 : v; }

// ---------- warna ----------
function parseColor(input) {
  const s = input.trim().toLowerCase();
  let m = /^#?([0-9a-f]{3})$/.exec(s);
  if (m) return m[1].split('').map((c) => parseInt(c + c, 16));
  m = /^#?([0-9a-f]{6})$/.exec(s);
  if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  m = /^(?:rgb\()?\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*\)?$/.exec(s);
  if (m) {
    const rgb = [m[1], m[2], m[3]].map(Number);
    if (rgb.every((x) => x <= 255)) return rgb;
  }
  return null;
}
function rgbToHsl([r, g, b]) {
  const R = r / 255; const G = g / 255; const B = b / 255;
  const max = Math.max(R, G, B); const min = Math.min(R, G, B); const l = (max + min) / 2;
  let h = 0; let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === R) h = (G - B) / d + (G < B ? 6 : 0);
    else if (max === G) h = (B - R) / d + 2;
    else h = (R - G) / d + 4;
    h *= 60;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}
const luminance = ([r, g, b]) => {
  const f = (c) => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};

// ---------- zodiak & shio ----------
const ZODIAK = [
  ['Capricorn', 'Bumi', 12, 22, 1, 19], ['Aquarius', 'Udara', 1, 20, 2, 18], ['Pisces', 'Air', 2, 19, 3, 20],
  ['Aries', 'Api', 3, 21, 4, 19], ['Taurus', 'Bumi', 4, 20, 5, 20], ['Gemini', 'Udara', 5, 21, 6, 20],
  ['Cancer', 'Air', 6, 21, 7, 22], ['Leo', 'Api', 7, 23, 8, 22], ['Virgo', 'Bumi', 8, 23, 9, 22],
  ['Libra', 'Udara', 9, 23, 10, 22], ['Scorpio', 'Air', 10, 23, 11, 21], ['Sagitarius', 'Api', 11, 22, 12, 21],
];
function zodiakOf(m, d) {
  return ZODIAK.find(([, , m1, d1, m2, d2]) => (m === m1 && d >= d1) || (m === m2 && d <= d2)) || ZODIAK[0];
}
const SHIO = ['Tikus', 'Kerbau', 'Macan', 'Kelinci', 'Naga', 'Ular', 'Kuda', 'Kambing', 'Monyet', 'Ayam', 'Anjing', 'Babi'];

function parseYmd(text, name) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!m) throw new ApiError(400, `Parameter "${name}" harus berformat YYYY-MM-DD, mis. 2000-08-17.`);
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) throw new ApiError(400, `Tanggal pada "${name}" tidak valid.`);
  return { y, m: mo, d, ms: t.getTime() };
}

const LOREM = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'.split(' ');

export const local = {
  uuid: (q) => {
    const jumlah = num(q, 'jumlah', { def: 1, min: 1, max: 50, int: true });
    return { source: 'crypto.randomUUID (v4)', data: Array.from({ length: jumlah }, () => crypto.randomUUID()) };
  },

  password: (q) => {
    const panjang = num(q, 'panjang', { def: 16, min: 8, max: 128, int: true });
    const jumlah = num(q, 'jumlah', { def: 1, min: 1, max: 20, int: true });
    const simbol = String(q.simbol ?? 'true').toLowerCase() !== 'false';
    const sets = ['abcdefghijklmnopqrstuvwxyz', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '0123456789', ...(simbol ? ['!@#$%^&*()-_=+[]{}?'] : [])];
    const all = sets.join('');
    const make = () => {
      for (let tries = 0; tries < 100; tries += 1) {
        let p = '';
        for (let i = 0; i < panjang; i += 1) p += all[crypto.randomInt(all.length)];
        if (sets.every((s) => [...s].some((c) => p.includes(c)))) return p;
      }
      return Array.from({ length: panjang }, () => all[crypto.randomInt(all.length)]).join('');
    };
    return { source: 'crypto.randomInt', data: { panjang, simbol, password: Array.from({ length: jumlah }, make) } };
  },

  hash: (q) => {
    const text = String(q.text ?? '');
    if (!text) throw new ApiError(400, 'Parameter "text" wajib diisi.');
    if (text.length > 5000) throw new ApiError(400, 'Parameter "text" terlalu panjang (maks 5000 karakter).');
    const algo = oneOf(q, 'algo', ['md5', 'sha1', 'sha256', 'sha384', 'sha512'], 'sha256');
    const h = crypto.createHash(algo).update(text, 'utf8');
    const buf = h.digest();
    return { source: 'crypto.createHash', data: { algoritma: algo, hex: buf.toString('hex'), base64: buf.toString('base64') } };
  },

  base64: (q) => {
    const text = String(q.text ?? '');
    if (!text) throw new ApiError(400, 'Parameter "text" wajib diisi.');
    if (text.length > 5000) throw new ApiError(400, 'Parameter "text" terlalu panjang (maks 5000 karakter).');
    const mode = oneOf(q, 'mode', ['encode', 'decode'], 'encode');
    if (mode === 'encode') {
      const b = Buffer.from(text, 'utf8');
      return { source: 'Buffer', data: { mode, hasil: b.toString('base64'), urlsafe: b.toString('base64url') } };
    }
    const clean = text.replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/_-]*={0,2}$/.test(clean)) throw new ApiError(400, 'Teks bukan Base64 yang valid.');
    return { source: 'Buffer', data: { mode, hasil: Buffer.from(clean.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8') } };
  },

  warna: (q) => {
    const rgb = parseColor(str(q, 'color', { required: true, max: 40 }));
    if (!rgb) throw new ApiError(400, 'Warna tidak valid. Contoh: ff8800, #f80, atau 255,136,0.');
    const [h, s, l] = rgbToHsl(rgb);
    const L = luminance(rgb);
    const cw = 1.05 / (L + 0.05); const cb = (L + 0.05) / 0.05;
    return {
      source: 'lokal',
      data: {
        hex: `#${rgb.map((c) => c.toString(16).padStart(2, '0')).join('')}`, rgb: `rgb(${rgb.join(', ')})`, hsl: `hsl(${h}, ${s}%, ${l}%)`,
        komponen: { r: rgb[0], g: rgb[1], b: rgb[2], h, s, l }, luminansi: round(L, 4),
        teks_kontras: cw >= cb ? '#ffffff' : '#000000', rasio_kontras: round(Math.max(cw, cb)),
      },
    };
  },

  'konversi-satuan': (q) => {
    const value = num(q, 'value', { required: true });
    const from = str(q, 'from', { required: true, max: 12 }).toLowerCase();
    const to = str(q, 'to', { required: true, max: 12 }).toLowerCase();
    if (TEMPS.includes(from) && TEMPS.includes(to)) {
      return { source: 'lokal', data: { kategori: 'suhu', dari: from, ke: to, nilai: value, hasil: round(fromKelvin(toKelvin(value, from), to), 4) } };
    }
    for (const [kategori, table] of Object.entries(UNITS)) {
      if (from in table && to in table) {
        return { source: 'lokal', data: { kategori, dari: from, ke: to, nilai: value, hasil: Number(((value * table[from]) / table[to]).toPrecision(12)) } };
      }
    }
    const semua = [...TEMPS, ...Object.values(UNITS).flatMap((t) => Object.keys(t))];
    throw new ApiError(400, `Satuan tidak dikenali atau beda kategori. Satuan tersedia: ${semua.join(', ')}.`);
  },

  bmi: (q) => {
    const berat = num(q, 'berat', { required: true, min: 2, max: 500 });
    const tinggi = num(q, 'tinggi', { required: true, min: 50, max: 260 });
    const m = tinggi / 100;
    const v = berat / (m * m);
    const kategori = v < 18.5 ? 'Kurus' : v < 25 ? 'Normal' : v < 30 ? 'Gemuk (kelebihan berat badan)' : 'Obesitas';
    return {
      source: 'lokal (kategori WHO)',
      data: {
        berat_kg: berat, tinggi_cm: tinggi, bmi: round(v, 1), kategori,
        berat_ideal_kg: { min: round(18.5 * m * m, 1), maks: round(24.9 * m * m, 1) },
        catatan: 'Hanya perkiraan umum untuk orang dewasa, bukan diagnosis medis.',
      },
    };
  },

  umur: (q) => {
    const b = parseYmd(str(q, 'lahir', { required: true, max: 10 }), 'lahir');
    const t = todayWIB();
    const todayMs = Date.UTC(t.y, t.m - 1, t.d);
    if (b.ms > todayMs) throw new ApiError(400, 'Tanggal lahir tidak boleh di masa depan.');
    let years = t.y - b.y; let months = t.m - b.m; let days = t.d - b.d;
    if (days < 0) { months -= 1; days += new Date(Date.UTC(t.y, t.m - 1, 0)).getUTCDate(); }
    if (months < 0) { years -= 1; months += 12; }
    let next = Date.UTC(t.y, b.m - 1, b.d);
    if (next < todayMs) next = Date.UTC(t.y + 1, b.m - 1, b.d);
    const hariSejakEpoch = Math.floor(b.ms / 86400000);
    const hari = HARI[new Date(b.ms).getUTCDay()];
    const pasaran = PASARAN[(((hariSejakEpoch + 3) % 5) + 5) % 5];
    return {
      source: 'lokal (WIB)',
      data: {
        lahir: q.lahir, umur: { tahun: years, bulan: months, hari: days }, total_hari: Math.round((todayMs - b.ms) / 86400000),
        hari_lahir: hari, weton: `${hari} ${pasaran}`, ulang_tahun_berikutnya_hari_lagi: Math.round((next - todayMs) / 86400000),
      },
    };
  },

  zodiak: (q) => {
    const b = parseYmd(str(q, 'lahir', { required: true, max: 10 }), 'lahir');
    const [nama, unsur] = zodiakOf(b.m, b.d);
    return {
      source: 'lokal',
      data: {
        lahir: q.lahir, zodiak: nama, unsur, shio: SHIO[(((b.y - 4) % 12) + 12) % 12],
        catatan: 'Shio dihitung berdasarkan tahun Masehi, belum memperhitungkan pergantian Tahun Baru Imlek.',
      },
    };
  },

  terbilang: (q) => {
    const raw = str(q, 'angka', { required: true, max: 30 }).replace(/\s/g, '').replace(/,/g, '.');
    const m = /^(-)?(\d{1,15})(?:\.(\d{1,10}))?$/.exec(raw);
    if (!m) throw new ApiError(400, 'Parameter "angka" harus berupa angka, maks 15 digit, mis. 1250000 atau 12.5.');
    const n = Number(m[2]);
    let teks = n === 0 ? 'nol' : terbilangInt(n);
    if (m[3]) teks += ` koma ${[...m[3]].map((c) => (c === '0' ? 'nol' : SATUAN[Number(c)])).join(' ')}`;
    if (m[1] && (n !== 0 || m[3])) teks = `minus ${teks}`;
    return { source: 'lokal', data: { angka: raw, terbilang: teks, rupiah: `${teks} rupiah` } };
  },

  lorem: (q) => {
    const paragraf = num(q, 'paragraf', { def: 3, min: 1, max: 10, int: true });
    const word = () => LOREM[crypto.randomInt(LOREM.length)];
    const sentence = () => {
      const s = Array.from({ length: 6 + crypto.randomInt(9) }, word).join(' ');
      return `${s[0].toUpperCase()}${s.slice(1)}.`;
    };
    const paragraphs = Array.from({ length: paragraf }, () => Array.from({ length: 3 + crypto.randomInt(4) }, sentence).join(' '));
    return { source: 'lokal', data: { paragraf, paragraf_teks: paragraphs, teks: paragraphs.join('\n\n') } };
  },

  'asmaul-husna': (q) => {
    const bentuk = (a, i) => ({ nomor: i + 1, arab: a[0], latin: a[1], arti: a[2] });
    const nomor = num(q, 'nomor', { min: 1, max: 99, int: true });
    if (nomor) return { source: 'Data lokal', data: { asma: bentuk(ASMAUL_HUSNA[nomor - 1], nomor - 1) } };
    const cari = str(q, 'cari', { max: 40 }).toLowerCase();
    let list = ASMAUL_HUSNA.map(bentuk);
    if (cari) {
      list = list.filter((a) => a.latin.toLowerCase().includes(cari) || a.arti.toLowerCase().includes(cari));
      if (!list.length) throw new ApiError(404, 'Tidak ada nama yang cocok.');
    }
    return { source: 'Data lokal', data: { jumlah: list.length, asma: list } };
  },

  'jam-dunia': (q) => {
    if (String(q.list ?? '').toLowerCase() === 'true') {
      const zones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
      return { source: 'Intl', data: { jumlah: zones.length, zona: zones } };
    }
    const tz = str(q, 'tz', { def: 'Asia/Jakarta', max: 60 });
    let parts;
    let hari;
    try {
      const now = new Date();
      parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
        timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZoneName: 'longOffset',
      }).formatToParts(now).map((p) => [p.type, p.value]));
      hari = new Intl.DateTimeFormat('id-ID', { timeZone: tz, weekday: 'long' }).format(now);
    } catch {
      throw new ApiError(400, 'Zona waktu tidak valid. Contoh: Asia/Jakarta, Asia/Makassar, America/New_York.');
    }
    const offset = (parts.timeZoneName || 'GMT').replace('GMT', '') || '+00:00';
    return {
      source: 'Intl',
      data: { zona: tz, tanggal: `${parts.year}-${parts.month}-${parts.day}`, jam: `${parts.hour}:${parts.minute}:${parts.second}`, hari, offset_utc: offset },
    };
  },
};
