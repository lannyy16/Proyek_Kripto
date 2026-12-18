# Tanda Tangan Digital Dokumen (SHA-256 + ECDSA P-256)

Kriptografi berjalan di browser (Web Crypto API). Supabase hanya menyimpan direktori kunci publik.

## 1. Supabase
1. Buat proyek di supabase.com (New project, pilih region terdekat, simpan password database).
2. Buka SQL Editor > New query, tempel isi `supabase/schema.sql`, klik Run.
3. Buka Project Settings > API Keys (atau Data API), salin Project URL dan anon / publishable key.
4. Opsional (agar direktori diperbarui otomatis): `alter publication supabase_realtime add table public.public_keys;`

## 2. Jalankan di laptop (Node.js 20.9+)
    npm install
Salin `.env.local.example` menjadi `.env.local`, isi URL dan key, lalu:
    npm run dev
Buka http://localhost:3000

## 3. Deploy ke Vercel
1. Push ke GitHub (`.env.local` tidak ikut karena ada di .gitignore).
2. Vercel > Add New > Project > Import repositori.
3. Buka Environment Variables, isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Klik Deploy. Jika variable diisi setelah deploy, lakukan Redeploy.

Tanpa kedua variable, aplikasi memakai localStorage browser sebagai direktori.

## Skenario pengujian
1. Normal: dokumen asli dan kunci publik pemiliknya, hasil VALID.
2. Dokumen ditambah satu spasi, hasil TIDAK VALID.
3. Kunci publik orang lain, hasil TIDAK VALID.

## Format berkas
- Kunci: JWK (.json) atau PEM (.pem; PKCS#8 untuk privat, SPKI untuk publik).
- Tanda tangan (.sig.json, versi 2.0): `signature` (r, s) atas isi dokumen dan `metadataSignature` atas nama dokumen, penanda tangan, waktu, dan hash. Berkas versi 1.0 tanpa `metadataSignature` tetap bisa diverifikasi.
- Hasil verifikasi menampilkan diagnosis: integritas hash, autentikasi ECDSA, dan keutuhan metadata.
