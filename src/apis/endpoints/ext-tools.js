import { ext } from '../ext-meta.js';

export default [
  ext({
    slug: 'shorturl', name: 'Pemendek URL', category: 'Tools', icon: 'Link',
    description: 'Perpendek link panjang menjadi link is.gd.',
    params: [['url', 'string', true, 'URL lengkap (http/https).', 'https://example.com/halaman/yang/sangat/panjang']],
    example: { source: 'is.gd', data: { asli: 'https://example.com/halaman/yang/sangat/panjang', pendek: 'https://is.gd/abc123' } },
    fields: [['data.pendek', 'string', 'URL pendek.']],
  }),
  ext({
    slug: 'dns-lookup', name: 'DNS Lookup', category: 'Tools', icon: 'Network',
    description: 'Cek record DNS sebuah domain: A, AAAA, MX, TXT, NS, CNAME, atau SOA.',
    params: [
      ['domain', 'string', true, 'Nama domain.', 'google.com'],
      ['type', 'string', false, 'a, aaaa, mx, txt, ns, cname, soa. Default a.', 'mx'],
    ],
    example: { source: 'Google Public DNS', data: { domain: 'google.com', tipe: 'MX', status: 0, jawaban: [{ nama: 'google.com.', ttl: 300, data: '10 smtp.google.com.' }] } },
    fields: [['data.jawaban', 'array', 'Record yang ditemukan.']],
  }),
  ext({
    slug: 'pypi', name: 'Info Paket PyPI', category: 'Tools', icon: 'Package',
    description: 'Info paket Python di PyPI: versi terbaru, ringkasan, lisensi, dan jumlah rilis.',
    params: [['name', 'string', true, 'Nama paket.', 'requests']],
    example: { source: 'PyPI', data: { nama: 'requests', versi: '2.32.3', ringkasan: 'Python HTTP for Humans.', penulis: 'Kenneth Reitz', lisensi: 'Apache-2.0', python: '>=3.8', halaman: 'https://pypi.org/project/requests/', jumlah_rilis: 150, diunggah: '2026-05-29T15:37:47' } },
    fields: [['data.versi', 'string', 'Versi terbaru.']],
  }),
  ext({
    slug: 'uuid', name: 'Generator UUID', category: 'Tools', icon: 'Fingerprint',
    description: 'Buat UUID v4 acak yang aman secara kriptografi.',
    params: [['jumlah', 'number', false, 'Jumlah UUID (1\u201350). Default 1.', 3]],
    example: { source: 'crypto.randomUUID (v4)', data: ['3b241101-e2bb-4255-8caf-4136c566a962'] },
    fields: [['data', 'array', 'Daftar UUID.']],
  }),
  ext({
    slug: 'password', name: 'Generator Password', category: 'Tools', icon: 'KeyRound',
    description: 'Buat password acak yang kuat (aman secara kriptografi). Tidak disimpan di server.',
    params: [
      ['panjang', 'number', false, 'Panjang password (8\u2013128). Default 16.', 20],
      ['simbol', 'boolean', false, 'Sertakan simbol? Default true.', 'true'],
      ['jumlah', 'number', false, 'Jumlah password (1\u201320). Default 1.', 1],
    ],
    example: { source: 'crypto.randomInt', data: { panjang: 20, simbol: true, password: ['k9#Tq2Zr!vL8mXw@Pb4d'] } },
    fields: [['data.password', 'array', 'Daftar password.']],
  }),
  ext({
    slug: 'hash', name: 'Hash Teks', category: 'Tools', icon: 'Hash',
    description: 'Hitung hash MD5, SHA-1, SHA-256, SHA-384, atau SHA-512 dari teks.',
    params: [
      ['text', 'string', true, 'Teks yang di-hash (maks 5000 karakter).', 'halo dunia'],
      ['algo', 'string', false, 'md5, sha1, sha256, sha384, sha512. Default sha256.', 'sha256'],
    ],
    example: { source: 'crypto.createHash', data: { algoritma: 'sha256', hex: 'e3b0c442...', base64: '47DEQpj8...' } },
    fields: [['data.hex', 'string', 'Hash dalam hex.'], ['data.base64', 'string', 'Hash dalam Base64.']],
  }),
  ext({
    slug: 'base64', name: 'Base64 Encode/Decode', category: 'Tools', icon: 'Binary',
    description: 'Encode teks ke Base64 atau decode Base64 kembali ke teks (UTF-8).',
    params: [
      ['text', 'string', true, 'Teks atau string Base64 (maks 5000 karakter).', 'halo dunia'],
      ['mode', 'string', false, 'encode atau decode. Default encode.', 'encode'],
    ],
    example: { source: 'Buffer', data: { mode: 'encode', hasil: 'aGFsbyBkdW5pYQ==', urlsafe: 'aGFsbyBkdW5pYQ' } },
    fields: [['data.hasil', 'string', 'Hasil encode/decode.']],
  }),
  ext({
    slug: 'warna', name: 'Konversi Warna', category: 'Tools', icon: 'Palette',
    description: 'Ubah warna antar HEX, RGB, dan HSL, plus warna teks yang kontras dan rasio kontrasnya (WCAG).',
    params: [['color', 'string', true, 'HEX (ff8800 atau #f80) atau RGB (255,136,0).', 'ff8800']],
    example: { source: 'lokal', data: { hex: '#ff8800', rgb: 'rgb(255, 136, 0)', hsl: 'hsl(32, 100%, 50%)', komponen: { r: 255, g: 136, b: 0, h: 32, s: 100, l: 50 }, luminansi: 0.3887, teks_kontras: '#000000', rasio_kontras: 8.77 } },
    fields: [['data.teks_kontras', 'string', 'Warna teks yang terbaca di atas warna ini.']],
  }),
  ext({
    slug: 'konversi-satuan', name: 'Konversi Satuan', category: 'Tools', icon: 'Ruler',
    description: 'Konversi panjang (mm cm m km inch ft yd mi), massa (mg g kg ton oz lb), volume (ml l gal cup), waktu (ms s menit jam hari minggu), kecepatan (mps kmh mph knot), luas (m2 km2 ha acre ft2), dan suhu (c f k).',
    params: [
      ['value', 'number', true, 'Nilai yang dikonversi.', 100],
      ['from', 'string', true, 'Satuan asal.', 'km'],
      ['to', 'string', true, 'Satuan tujuan (harus satu kategori).', 'mi'],
    ],
    example: { source: 'lokal', data: { kategori: 'panjang', dari: 'km', ke: 'mi', nilai: 100, hasil: 62.1371192237 } },
    fields: [['data.hasil', 'number', 'Hasil konversi.']],
  }),
  ext({
    slug: 'bmi', name: 'Kalkulator BMI', category: 'Tools', icon: 'Scale',
    description: 'Hitung indeks massa tubuh (BMI), kategorinya, dan kisaran berat ideal. Hanya perkiraan umum, bukan diagnosis.',
    params: [
      ['berat', 'number', true, 'Berat badan dalam kg.', 65],
      ['tinggi', 'number', true, 'Tinggi badan dalam cm.', 170],
    ],
    example: { source: 'lokal (kategori WHO)', data: { berat_kg: 65, tinggi_cm: 170, bmi: 22.5, kategori: 'Normal', berat_ideal_kg: { min: 53.5, maks: 72 } } },
    fields: [['data.bmi', 'number', 'Nilai BMI.'], ['data.kategori', 'string', 'Kurus, Normal, Gemuk, atau Obesitas.']],
  }),
  ext({
    slug: 'umur', name: 'Hitung Umur & Weton', category: 'Tools', icon: 'Cake',
    description: 'Hitung umur tepat (tahun, bulan, hari), hari lahir, weton Jawa, dan berapa hari lagi ulang tahun.',
    params: [['lahir', 'string', true, 'Tanggal lahir YYYY-MM-DD.', '2000-08-17']],
    example: { source: 'lokal (WIB)', data: { lahir: '2000-08-17', umur: { tahun: 26, bulan: 4, hari: 3 }, total_hari: 9621, hari_lahir: 'Kamis', weton: 'Kamis Kliwon', ulang_tahun_berikutnya_hari_lagi: 240 } },
    fields: [['data.umur', 'object', 'Umur dalam tahun, bulan, hari.'], ['data.weton', 'string', 'Hari + pasaran Jawa.']],
  }),
  ext({
    slug: 'terbilang', name: 'Terbilang Angka', category: 'Tools', icon: 'Calculator',
    description: 'Ubah angka menjadi tulisan bahasa Indonesia (maks 15 digit, mendukung desimal dan negatif). Cocok untuk kwitansi.',
    params: [['angka', 'string', true, 'Angka, mis. 1250000 atau 12.5.', '1250000']],
    example: { source: 'lokal', data: { angka: '1250000', terbilang: 'satu juta dua ratus lima puluh ribu', rupiah: 'satu juta dua ratus lima puluh ribu rupiah' } },
    fields: [['data.terbilang', 'string', 'Angka dalam kata.'], ['data.rupiah', 'string', 'Terbilang + kata "rupiah".']],
  }),
  ext({
    slug: 'lorem', name: 'Lorem Ipsum', category: 'Tools', icon: 'Type',
    description: 'Buat teks dummy Lorem Ipsum untuk desain dan prototipe.',
    params: [['paragraf', 'number', false, 'Jumlah paragraf (1\u201310). Default 3.', 2]],
    example: { source: 'lokal', data: { paragraf: 2, paragraf_teks: ['Lorem ipsum dolor sit amet.', 'Sed do eiusmod tempor.'], teks: 'Lorem ipsum dolor sit amet.\n\nSed do eiusmod tempor.' } },
    fields: [['data.teks', 'string', 'Seluruh teks, dipisah baris kosong.']],
  }),
];
