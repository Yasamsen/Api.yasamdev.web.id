# Tambah endpoint dari panel admin

Tab **Tambah endpoint** di `/admin` memasukkan endpoint baru tanpa membuka editor. Isi **nama file** dan dua kode; server menyisipkannya ke `api/index.js` dan membuat file docs, lewat commit ke GitHub. Vercel lalu deploy otomatis. (Filesystem Vercel read-only, jadi perubahan harus lewat commit.)

| Input | Masuk ke | Isi |
|---|---|---|
| Nama file, mis. `TikTok` atau `TikTok.js` | — | nama file docs; juga label blok di `index.js` |
| 1. Kode endpoint | `api/index.js` | `async function handleNamaEndpoint(req, res) { ... }` + `case "slug": return handleNamaEndpoint(req, res);` |
| 2. Kode docs | `src/apis/endpoints/NAMA.js` | `export default { slug, name, description, category, method, endpoint, icon, parameters, responseExample, responseFields, exampleRequest }` |

## Format input 1
- ESM. Tanpa `export` dan tanpa `require()` / `module.exports`.
- Baris `import ... from "paket"` (satu baris) disisipkan otomatis di bagian import `index.js`.
- Minimal satu fungsi bernama `handle...`. Beri prefix unik pada fungsi bantu (mis. `tiktokFetch`) supaya tidak bentrok dengan fungsi lain.
- Baris `case "slug": return handleX(req, res);` ditulis di dalam kode. Kalau hanya ada satu fungsi `handle*` dan satu slug di docs, baris case dibuat otomatis.
- Respons: sukses `{ status: true, source, data }`, gagal `{ status: false, message, error }`.
- Paket npm baru **tidak** terpasang otomatis; tambahkan sendiri ke `package.json`.

## Penanda di `api/index.js` (jangan dihapus)
- `// AUTO-IMPORT-INSERT` — import baru disisipkan tepat di atasnya.
- `// AUTO-HANDLERS-INSERT` — fungsi handler disisipkan tepat di atasnya.
- `// AUTO-CASE-INSERT` — baris case disisipkan tepat di bawahnya (di awal `switch (routeKey)`), sehingga slug baru menang atas yang lama.

Setiap tambahan dibungkus `// >>> AUTO-ENDPOINT:NAMA` … `// <<< AUTO-ENDPOINT:NAMA` (dan `AUTO-CASE:NAMA`), jadi mudah dicari dan diganti lewat opsi **Timpa**.

## Setup (sekali)
1. Buat **fine-grained personal access token** GitHub, khusus repo ini: *Contents: Read and write* dan *Pull requests: Read and write*.
2. Simpan di Vercel sebagai env `GITHUB_PUBLISH_TOKEN` (Production), lalu deploy ulang. Opsional: `GITHUB_REPO` (default `Yasamsen/Api.yasamdev.web.id`) dan `GITHUB_BASE_BRANCH` (default `main`).

## Cara menerbitkan
- **Buat Pull Request dulu** (default): cabang `admin/endpoint-<nama>-<kode>` + PR. Vercel membuat preview; merge bila sudah beres.
- **Langsung ke cabang utama**: commit langsung dan deploy otomatis, tanpa tinjauan.

## Menimpa yang sudah ada (default: aktif)
Kotak **Timpa jika sudah ada** tercentang secara default. Artinya:
- **Fungsi bernama sama** di `index.js` (milik endpoint asli maupun hasil panel) dibuang, lalu diganti yang baru. Batas fungsi lama dicari dengan pemindai yang memperhatikan string, template, komentar, dan regex, lalu **diverifikasi dua kali** (penutup harus `}` di kolom 0 dan sama dengan `}` kolom 0 pertama). Kalau batasnya tidak pasti, fungsi **tidak ditimpa** dan muncul error, bukan ditebak.
- **Case ber-slug sama** di `switch (routeKey)` dibuang kalau bentuknya sederhana (`case "x": return fn(req, res);`). Yang berkelompok (`case "a": case "b": ...`) tidak diubah; case baru tetap di paling atas sehingga yang menang.
- **Slug milik modul `api/_ext`** (yang dicek lebih dulu dari `switch`) ditambahkan ke `AUTO_OVERRIDE_EXT` supaya case baru benar-benar dipakai. Modul ext lama tetap ada tetapi dilewati.
- **Docs** `src/apis/endpoints/NAMA.js` diganti.
- Hasilnya dilaporkan di kartu hasil dan di deskripsi PR: apa yang ditimpa, dan peringatan (mis. fungsi lama yang tak terpakai lagi). Fungsi helper bersama yang ditimpa menampilkan jumlah pemanggilnya di tempat lain, jadi periksa sebelum merge.
- Hilangkan centang **Timpa** kalau ingin penolakan (409) saat ada yang bentrok.

Penanda tambahan di `api/index.js`: `// AUTO-OVERRIDE-INSERT` (di dalam `AUTO_OVERRIDE_EXT`). Jangan dihapus.

## Pemeriksaan otomatis
- Sintaks docs dicek, dan **seluruh `index.js` hasil gabungan** dicek dengan `node --check` (termasuk deklarasi ganda) sebelum menulis ke GitHub.
- Nama file valid dan bukan file inti. Docs yang sudah ada ditolak kecuali **Timpa**; nama beda huruf besar/kecil dari file lama (`TikTok` vs `tiktok`) ditolak.
- Nama fungsi atau slug yang bentrok ditolak (dengan saran prefix). Case yang memanggil fungsi yang tidak ada ditolak.
- Kalau `index.js` berubah saat penulisan, muncul pesan "coba lagi".

**Yang tidak terdeteksi:** error saat berjalan (mis. variabel salah ketik di dalam fungsi). Karena itu mode Pull Request dengan preview Vercel lebih aman.

## Keamanan
Kode yang ditempel berjalan di server produksi dengan akses ke environment dan database, dan ia masuk ke satu file yang melayani semua endpoint. Fitur ini hanya bisa dipakai setelah login admin; jaga `ADMIN_PASSWORD` dan token GitHub, dan tempel hanya kode yang dipercaya.
