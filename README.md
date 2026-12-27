# Gallery of Us

Arsip kenangan pribadi berbasis React dengan garis waktu foto/video, soundtrack Spotify atau audio sendiri, dan panel admin terlindungi.

## Stack

- React 19 untuk halaman publik dan panel admin
- Vite untuk build production
- Tailwind CSS 4 sebagai fondasi visual system
- GSAP dan `@gsap/react` untuk benang garis waktu, interaksi, loading, dan animasi admin
- Lucide React untuk ikon
- Node.js API tanpa framework di `app-handler.js`
- Vercel Blob atau Google Cloud untuk media dan metadata

## Fitur

- Garis waktu dari kenangan pertama sampai hari ini: foto digantung di satu benang, dan jarak antar foto mengikuti jarak waktunya
- Foto bisa dibalik: ceritanya tertulis di belakang seperti kartu pos, dengan prangko dari fotonya
- Tanggal momen per chapter di admin; kalau kosong, dipakai tanggal upload
- Tampilan foto penuh yang bisa di-swipe atau digeser dengan keyboard ke seluruh kenangan
- Beberapa foto/video dalam satu chapter, termasuk menambah momen baru ke chapter lama
- Spotify search di admin dan Spotify Embed di halaman utama
- Player audio untuk file upload atau direct audio URL
- Upload, edit, featured memory, dan hapus memori
- Draft deskripsi AI dari judul dan foto yang dipilih di panel admin
- Kompresi gambar di browser sebelum upload
- Sinkronisasi langsung antara tab admin dan halaman publik
- Admin hanya dapat dibuka melalui shortcut dan cookie entry sementara
- Spotify Embed dimuat hanya setelah tombol play ditekan

## Development

Install dependency dan jalankan aplikasi:

```bash
npm install
npm start
```

`npm start` otomatis menjalankan build Vite lalu membuka server di:

```text
http://localhost:3000
```

Panel admin dibuka dari halaman utama dengan `Ctrl + Alt + A`. Password lokal default adalah `galleryofus`; gunakan `ADMIN_PASSWORD` untuk menggantinya.

Perintah lain:

```bash
npm run build
npm test
```

## Environment

```text
ADMIN_PASSWORD=password-admin-kamu
ADMIN_SESSION_SECRET=random-secret-yang-panjang
SPOTIFY_CLIENT_ID=client-id-aplikasi-spotify
SPOTIFY_CLIENT_SECRET=client-secret-aplikasi-spotify
OPENAI_API_KEY=api-key-openai-kamu
BLOB_STORE_ID=store-id-kamu
BLOB_READ_WRITE_TOKEN=token-blob-kamu
```

Client Secret Spotify dan token Blob hanya digunakan server. Jangan commit nilai rahasia ke repository.

Environment opsional:

```text
FRONTEND_ORIGIN=https://domain-kamu.com
OPENAI_VISION_MODEL=gpt-5.6-sol
OPENAI_REASONING_EFFORT=medium
BLOB_DATA_PREFIX=data
BLOB_UPLOAD_PREFIX=uploads
DISABLE_LOCAL_SEED=true
```

## Batas Upload

- Maksimal 12 file dalam sekali upload
- Maksimal 24 foto/video dalam satu chapter
- Maksimal total 3 MB dari browser setelah kompresi
- Gambar besar dikecilkan dan dikonversi ke WebP otomatis sebelum upload
- Audio upload maksimal 3 MB
- Audio URL harus berupa file `.mp3`, `.m4a`, `.ogg`, atau `.wav`

## Struktur

- `index.html` entry Vite halaman publik
- `admin.html` entry Vite panel admin
- `src/home/` komponen garis waktu, tampilan foto penuh, dan music player
- `src/admin/` komponen dashboard admin
- `src/components/` komponen bersama
- `src/lib/` client API dan utilitas media
- `src/lib/timeline.js` urutan, tanggal, dan jarak waktu antar kenangan
- `src/home/MemoryPolaroid.jsx` foto yang bisa dibalik, `src/home/SewingKit.jsx` kain perca dan alat jahitnya
- `src/lib/thread-path.js` bentuk benang yang melewati setiap foto
- `src/lib/motion.js` integrasi GSAP dengan cleanup React dan dukungan `prefers-reduced-motion`
- `src/styles.css` Tailwind dan visual system
- `vite.config.mjs` build multi-page dan pemindahan admin ke area terlindungi
- `app-handler.js` API, autentikasi, Spotify, dan storage
- `public/` hasil build dan upload lokal
- `protected/admin.html` hasil build admin yang dilayani setelah shortcut
- `data/` seed dan fallback development

## Deploy Vercel

`vercel.json` menjalankan `npm run build`. Halaman publik ditempatkan di `public/`, sedangkan HTML admin dipindahkan ke `protected/` dan tetap melalui pemeriksaan cookie oleh server.

Set semua environment production di Vercel Project Settings, lalu deploy. Jika Blob masih kosong, aplikasi memakai seed dari `data/gallery.json` dan `data/settings.json` sampai perubahan pertama disimpan dari admin.
