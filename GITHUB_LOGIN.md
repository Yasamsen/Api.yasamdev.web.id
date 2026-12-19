# Login GitHub

Login GitHub berjalan berdampingan dengan login Google. Minimal salah satu penyedia harus aktif.

## 1. Buat GitHub OAuth App
GitHub → Settings → Developer settings → OAuth Apps → New OAuth App

| Kolom | Isi |
|---|---|
| Homepage URL | `https://api.yasamdev.web.id` |
| Authorization callback URL | `https://api.yasamdev.web.id/api/auth/github/callback` |

Setelah dibuat, salin **Client ID** dan buat **Client secret**.

## 2. Environment variable (Vercel → Settings → Environment Variables)
| Nama | Wajib | Keterangan |
|---|---|---|
| `GITHUB_CLIENT_ID` | ya | Client ID OAuth App. |
| `GITHUB_CLIENT_SECRET` | ya | Client secret. Hanya dipakai di server, jangan masuk ke frontend. |
| `GITHUB_REDIRECT_URI` | tidak | Isi hanya bila callback berbeda dari `https://<host>/api/auth/github/callback`. |

`URLDATABASE` dan `USER_SECRET` / `ADMIN_SECRET` / `ADMIN_PASSWORD` tetap dipakai seperti login Google. Setelah mengisi variabel, **redeploy**.
Tombol "Lanjut dengan GitHub" muncul otomatis di jendela login begitu kedua variabel terisi.

## Cara kerja
1. Tombol membuka `GET /api/auth/github/start`: server menyimpan `state` acak di cookie (HttpOnly, 10 menit) lalu mengarahkan ke GitHub (scope `read:user user:email`).
2. GitHub kembali ke `GET /api/auth/github/callback`. Server mencocokkan `state` dengan cookie, menukar `code` dengan token (memakai client secret), membaca profil dan email utama, lalu **mencabut token GitHub** (tidak disimpan).
3. Server mengarahkan ke `/?gh_ticket=...`. Tiket itu sekali pakai dan berlaku 60 detik. Website menukarnya lewat `POST /api/auth/github/exchange` dan langsung menghapus parameter dari URL. Token sesi tidak pernah muncul di URL.

## Aturan akun
- Wajib punya **email utama yang sudah terverifikasi** di GitHub.
- Jika email itu sama dengan akun yang sudah ada (mis. akun Google), GitHub **ditautkan ke akun tersebut**: API key, kuota, dan status blokir tetap satu. Satu orang tidak mendapat dua kuota, dan akun yang diblokir tidak bisa masuk lewat GitHub.
- Jika belum ada akun dengan email itu, dibuat akun baru dengan id `gh:<id GitHub>`.
- Koleksi baru di MongoDB: `auth_tickets` (tiket sekali pakai, otomatis terhapus lewat TTL). Indeks unik `githubId` pada `users` dibuat otomatis.
