# Aplikasi Tanda Tangan Digital Dokumen (SHA-256 + ECDSA)

## Arsitektur keamanan
- Pembangkitan kunci, hashing, signing, dan verifikasi berjalan di browser (`window.crypto.subtle`).
- Kunci privat (d) hanya ada di memori browser dan berkas unduhan. Supabase hanya menerima nama, identitas, kunci publik, dan fingerprint.
- Signing: pengirim menghitung e = SHA-256(dokumen) dan menghasilkan (r, s) dengan ECDSA P-256.
- Verifikasi: penerima menghitung e', lalu memakai (r, s) dan Q untuk menghitung sebuah titik pada kurva; valid jika koordinat x titik itu (mod n) sama dengan r.
- `referenceDigestHex` hanya pembanding visual.

### Batasan
- Direktori terbuka tanpa login: siapa pun bisa mendaftar dengan nama orang lain. Cocokkan fingerprint lewat saluran tepercaya.
- Nama dan timestamp di `.sig.json` tidak ikut ditandatangani.
- Berkas kunci privat tidak dilindungi kata sandi.

## Instalasi lokal (Node.js 20.9+)
    npx create-next-app@16 ttd-digital --typescript --tailwind --app --no-src-dir --import-alias "@/*" --eslint
    cd ttd-digital
    npm install @supabase/supabase-js lucide-react
Salin isi ZIP ke folder proyek (timpa berkas yang sama), ubah `.env.local.example` menjadi `.env.local`, isi nilainya, lalu `npm run dev`.

## Supabase
1. Buat proyek di supabase.com, jalankan `supabase/schema.sql` di SQL Editor.
2. Salin Project URL dan anon (atau publishable) key ke `.env.local`.
3. Opsional, agar direktori diperbarui otomatis: `alter publication supabase_realtime add table public.public_keys;`

## Vercel
Push ke GitHub, import di Vercel, isi kedua environment variable, lalu Deploy. `.env.local` jangan di-commit.

## Skenario pengujian
### 1. Normal
1. Di `/`, buat kunci Alice, unduh kunci privat, publikasikan kunci publik.
2. Di `/sign`, unggah `surat.txt` dan kunci privat, lalu unduh `.sig.json`.
3. Di `/verify`, unggah `surat.txt`, `.sig.json`, pilih Alice. Hasil: VALID, kedua hash sama.

### 2. Manipulasi dokumen (avalanche effect)
1. Tambahkan satu spasi pada `surat.txt`, simpan.
2. Verifikasi ulang dengan `.sig.json` lama. Hasil: TIDAK VALID, hash berbeda jauh.

### 3. Kunci publik salah
1. Buat dan publikasikan kunci Eve.
2. Verifikasi dokumen asli Alice, tetapi pilih Eve. Hasil: TIDAK VALID (hash tetap sama) dan muncul peringatan fingerprint.
