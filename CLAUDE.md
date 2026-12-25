# SamApi (api.yasamdev.web.id) — catatan proyek

Catatan ini merangkum arsitektur dan keputusan dari sesi kerja bersama Claude, supaya sesi berikutnya langsung nyambung. Terakhir disinkronkan dengan `main` pada 25 Des 2026 (setelah PR #11).

## Arsitektur singkat
- **Hosting:** Vercel, proyek `api`. Satu fungsi `api/index.js` (`maxDuration` 60 dtk) melayani semua `/api/*` lewat rewrite di `vercel.json`. File/folder berawalan `_` di `api/` bukan fungsi sendiri.
- **Frontend:** Vite + Tailwind, JS biasa, router hash. Docs endpoint otomatis dibaca dari `src/apis/endpoints/**/*.js` (satu file boleh mengekspor satu objek atau array) lewat `src/apis/registry.js`.
- **Auth & kuota:** login Google dan GitHub (`/api/auth/github/start|callback|exchange`), token sesi `x-user-token`, API key per user `sam_...`, kuota harian (`USER_DAILY_LIMIT`, reset WIB). Urutan di handler: `userGate` → `adminGate` → statistik → `translateHook` → rute. Panduan setup: `GITHUB_LOGIN.md`, `GOOGLE_LOGIN.md`.
- **Admin:** `/admin` (`src/admin.js`). Konfigurasi di MongoDB koleksi `admin_config` (endpoint: error/kunci/batas/`translate`; kunci; `settings.translate`).
- **Terjemahan respons:** `api/_translate.js`. Saklar global (default mati) + per endpoint + `?bahasa=en|id` per permintaan. Hanya string deskriptif pada respons sukses; kunci bernama/URL/kode dilewati (lihat `SKIP_KEY`). Teks kitab suci (`teks`, `arab`, `latin`, `terjemahan`) tidak diterjemahkan. Parameter `lang` JANGAN dipakai untuk ini (sudah dipakai text-to-speech).

## Endpoint tambahan ("ext")
Kode di `api/_ext/`: `core.js` (helper: `getJson`, `str`, `num`, `oneOf`, `ApiError`), `remote.js` (sumber API publik), `local.js` (hitungan lokal), `more.js`, `tiktok.js`, `handler.js` (pengarah + cache memori). Docs di `src/apis/endpoints/ext-*.js` memakai `ext()` dari `src/apis/ext-meta.js`.

Menambah endpoint ext:
1. Tambah handler `(q) => ({ source, data })` di `remote.js`/`local.js`/`more.js` (error pakai `ApiError(status, pesan)`).
2. Tambah dokumentasi dengan slug yang sama di `ext-*.js`.
3. Jika hasil boleh di-cache, isi TTL (detik) di tabel `TTL` pada `handler.js`. Jangan cache di CDN: itu melewati login dan kuota.
4. Opsional: petakan slug ke kategori di `SLUGS` pada `src/categories.js` (kalau tidak, dipetakan dari label kategori di docs).
5. Parameter pilihan opsional: pakai `oneOfOpt` (di `remote.js`), bukan `oneOf` dengan default kosong — `oneOf` menolak nilai kosong dengan 400.
6. Cek kekonsistenan: setiap handler punya docs dengan slug sama, dan tidak ada slug yang bentrok dengan `case` di `api/index.js`.

Status terakhir: 63 endpoint ext (43 remote, 13 lokal, 7 di `more.js`) dengan docs yang cocok satu-satu.

## Yang ditambahkan lewat obrolan Claude (urut waktu)
- Login GitHub (PR #1) dan 40 endpoint ext awal yang kini memakai login + kuota + panel admin (PR #2, #3).
- Saklar terjemahan respons ke Bahasa Indonesia di halaman admin (PR #4).
- `alkitab` (HelloAO), `hadits` (gading.dev), `asmaul-husna` (data lokal) (PR #5). `alkitab` mencoba semua terjemahan Indonesia lalu BSB sebagai cadangan (PR #6).
- Anime (Jikan/MyAnimeList): `anime-cari`, `anime-detail`, `anime-top`, `anime-musim`, `anime-jadwal` (PR #6); penyaringan 18+ dihapus atas permintaan pemilik, timeout Jikan 20 dtk + 1x ulang (PR #7).
- `manga-cari`, `karakter-anime`, `anime-rekomendasi`, `ghibli`, `koktail`, `itunes-cari`, `docker-hub`, `buah` (PR #8).
- Dikerjakan di luar obrolan itu: gelombang 2 (`ayat-harian`, `doa-harian`, `surat-info`, `anime-gambar`, `anime-gif`, `anime-trending`, `foto-negara`) dan audio MP3 untuk `tiktok` (PR #10, #11).

## Catatan kejujuran
- Nama field sumber luar (HelloAO, gading.dev, Jikan, Ghibli, CocktailDB, iTunes, Docker Hub, Fruityvice) ditulis dari dokumentasi/pengetahuan, diuji hanya dengan sumber tiruan, belum dengan respons asli. Jika ada endpoint kosong atau 502 setelah deploy, cek bentuk respons asli dulu.
- Layanan terjemahan (Google gtx, cadangan MyMemory) tidak resmi dan bisa membatasi IP Vercel; jika gagal, pengguna menerima teks asli.
- Endpoint konten dewasa baru tidak ditambahkan lewat sesi Claude (keputusan di sisi Claude karena usia karakter di sumber tidak bisa dipastikan). Endpoint 18+ lama tidak diubah.

## Kebiasaan kerja
- Jangan push langsung ke `main`; pakai cabang fitur dan buka PR (`pull/new/<cabang>`).
- Jangan tulis secret (client secret OAuth, token) di repo atau chat; env ada di Vercel (production).
- Commit dari Claude diakhiri baris `Co-Authored-By` dan `Claude-Session`.
