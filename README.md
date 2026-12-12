# LAPORAN BLK MEULABOH (LBM) BY MUJAHIID

Aplikasi pengelolaan dokumen laporan BLK dan generator SK Penyelenggara berbasis Next.js, PostgreSQL, dan Drizzle ORM.

## Kebutuhan

- Node.js 20.9 atau lebih baru
- npm
- PostgreSQL yang dapat diakses dari lingkungan aplikasi

## Menjalankan secara lokal

1. Pasang dependensi:

   ```bash
   npm install
   ```

2. Salin `.env.example` menjadi `.env.local`, lalu isi `DATABASE_URL` dengan connection string PostgreSQL.

3. Buat tabel database:

   ```bash
   npm run db:push
   ```

4. Jalankan aplikasi:

   ```bash
   npm run dev
   ```

Data contoh awal dibuat otomatis ketika workspace pertama kali dibuka pada database yang masih kosong.

## Deploy ke Vercel

1. Buat project Vercel tersendiri untuk repository private `mujamila007-alt/DOKUMEN-LAPORAN-BLK`. Jangan gunakan project `mujaprime-biz-id`.
2. Tambahkan environment variable `DATABASE_URL` pada environment Production, Preview, dan Development. Gunakan connection string PostgreSQL yang sesuai untuk serverless deployment dan mengaktifkan TLS.
3. Jalankan `npm run db:push` satu kali terhadap database produksi sebelum membuka aplikasi.
4. Jalankan pemeriksaan:

   ```bash
   npm run lint
   npm run typecheck
   npm run build
   ```

## Catatan keamanan sebelum produksi

Repository ini bersifat private, tetapi hal tersebut tidak otomatis membuat website private. Pada versi saat ini, halaman dan endpoint API dokumen belum menerapkan autentikasi aplikasi. Jangan masukkan dokumen internal atau data sensitif ke deployment publik sebelum proteksi akses untuk halaman dan seluruh endpoint API diterapkan.
