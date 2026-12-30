# Kesehatan endpoint

Tab **Kesehatan** di `/admin` menunjukkan endpoint mana yang masih hidup. Developer juga melihatnya di halaman docs: titik hijau di daftar, label **Hidup · 120 ms** di halaman detail, dan label/banner **Mati** bila gagal 2x berturut-turut.

## Cara kerja
1. Admin menekan **Cek semua** (atau **Cek** per baris / **Ulangi yang mati**). Panel mengirim contoh request tiap endpoint, diambil dari `exampleRequest` atau parameter wajib berikut `example` di file docs.
2. Server memanggil endpoint itu lewat HTTP ke dirinya sendiri dengan header internal `x-health-check` (HMAC dari `ADMIN_PASSWORD`/`ADMIN_SECRET`). Panggilan ini **tidak memakai kuota, tidak butuh login, dan tidak masuk statistik** `/status`.
3. Hasil disimpan di koleksi MongoDB `endpoint_health` (memori bila `URLDATABASE` kosong): status, waktu respons, pesan, terakhir hidup, jumlah gagal berturut-turut, dan 30 pemeriksaan terakhir.
4. Cron harian (`/api/health-cron`, lihat `vercel.json`) memeriksa ulang semua endpoint yang contohnya sudah tersimpan.

## Arti status
| Status | Artinya |
|---|---|
| Hidup | HTTP 2xx dan isinya wajar (JSON tanpa `status:false`, atau media tidak kosong) |
| Mati | Timeout, gagal tersambung, 5xx, 429, `status:false`, respons kosong, atau rute tidak ada di router |
| Perlu contoh | 400/401/403: contoh request di docs kurang lengkap. **Bukan** tanda endpoint mati |
| Dimatikan admin | Endpoint sedang berstatus Error di tab Endpoint; tidak dipanggil |
| Tidak dicek | Endpoint POST/upload file, atau parameter wajib tanpa contoh |

Agar endpoint ikut terpantau, lengkapi `exampleRequest` (dengan query) atau `example` pada parameter wajib di file docs.

## Setup
- **Cron harian:** isi env `CRON_SECRET` (teks acak panjang) di Vercel lalu deploy ulang. Vercel mengirimnya sebagai `Authorization: Bearer ...`. Tanpa env itu, cron ditolak (401) dan hanya pemeriksaan manual yang jalan.
- Jadwal di `vercel.json` sekali sehari (`0 3 * * *`, UTC) karena batas plan Hobby. Plan Pro boleh lebih sering.
- Pemeriksaan pertama harus manual (tekan **Cek semua**), karena cron hanya memeriksa ulang endpoint yang contohnya sudah tersimpan.

## Batasan
- Memeriksa lewat endpoint publik sendiri, jadi preview deployment yang diproteksi Vercel akan menjawab 401.
- Endpoint yang bergantung pada sumber luar bisa gagal sesaat. Karena itu label publik "Mati" baru muncul setelah 2x gagal berturut-turut, sedangkan admin selalu melihat status terbaru.
