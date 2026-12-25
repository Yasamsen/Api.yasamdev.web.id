# Tambah endpoint dari panel admin

Tab **Tambah endpoint** di `/admin` memasukkan endpoint baru tanpa membuka editor. Isi **nama file** dan dua kode; server menulisnya ke repo GitHub, lalu Vercel deploy otomatis. (Filesystem Vercel read-only, jadi perubahan harus lewat commit.)

| Input | Ditaruh di | Isi |
|---|---|---|
| Nama file, mis. `TikTok` atau `TikTok.js` | — | dipakai untuk kedua file |
| 1. Kode endpoint | `api/_ext/NAMA.js` | `export const namaExt = { 'slug': async (q) => ({ source, data }) }` |
| 2. Kode pemanggil / docs | `src/apis/endpoints/NAMA.js` | `export default { slug, name, description, category, method, endpoint, parameters, ... }` |

Registrasi otomatis: server menyisipkan satu baris di `api/_ext/handler.js` tepat di atas penanda `// AUTO-ENTRY` (jangan hapus penanda itu):

```js
['NAMA', () => import('./NAMA.js'), 'namaExt'],
```

Setiap modul dimuat dengan `try/catch`, jadi modul yang rusak hanya dilewati (tercatat di log) dan tidak menjatuhkan endpoint lain. Rute dari modul ini dipasang paling akhir, sehingga slug yang sama **menggantikan** rute bawaan (itu cara `tiktok.js` bekerja).

## Setup (sekali)
1. Buat **fine-grained personal access token** di GitHub, khusus repo ini: *Contents: Read and write* dan *Pull requests: Read and write*.
2. Simpan di Vercel sebagai env `GITHUB_PUBLISH_TOKEN` (Production), lalu deploy ulang. Opsional: `GITHUB_REPO` (default `Yasamsen/Api.yasamdev.web.id`) dan `GITHUB_BASE_BRANCH` (default `main`).

## Cara menerbitkan
- **Buat Pull Request dulu** (default): cabang `admin/endpoint-<nama>-<kode>` + PR. Vercel membuat preview; merge bila sudah beres.
- **Langsung ke cabang utama**: commit langsung dan deploy otomatis, tanpa tinjauan.

## Pemeriksaan otomatis
Sintaks kedua kode dicek (`node --check`) sebelum menyentuh GitHub; nama file valid dan bukan file inti; file/slug yang sudah ada ditolak kecuali **Timpa** dicentang; nama yang hanya beda huruf besar/kecil dari file lama (mis. `TikTok` vs `tiktok`) ditolak supaya tidak jadi file ganda.

## Keamanan
Kode yang ditempel berjalan di server produksi dengan akses ke environment dan database. Fitur ini hanya bisa dipakai setelah login admin; tetap jaga `ADMIN_PASSWORD` dan token GitHub, dan tempel hanya kode yang dipercaya.
