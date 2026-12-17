# Tanda Tangan Digital Dokumen (SHA-256 + ECDSA P-256)

## Deploy ke Vercel (tanpa database)
1. Unggah semua isi folder ini ke repositori GitHub baru.
2. Di vercel.com: Add New > Project > pilih repositori > Deploy. Tidak perlu environment variable.

## Jalankan di laptop (Node.js 20.9+)
    npm install
    npm run dev
Buka http://localhost:3000

## Direktori kunci publik
Tanpa konfigurasi, direktori disimpan di localStorage (hanya terlihat di browser itu).
Agar terlihat semua pengguna (opsional): jalankan `supabase/schema.sql` di Supabase, isi
`NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` di Vercel, lalu Redeploy.

## Keamanan
Kunci privat tidak pernah dikirim ke server. Semua hashing, signing, dan verifikasi berjalan di browser.

## Skenario pengujian
1. Normal: dokumen asli dan kunci publik pemiliknya, hasil VALID.
2. Dokumen ditambah satu spasi, hasil TIDAK VALID.
3. Kunci publik orang lain, hasil TIDAK VALID.
