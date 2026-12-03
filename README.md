# Crumb Rise

Toko online bakery Crumb Rise (cookies, sourdough, roti susu dingin — Kota Mataram) dengan arsitektur **Vercel (Static + Serverless Functions)** dan **Supabase (PostgreSQL)**.

## Struktur Project

```text
crumbrise/
├── api/                 # Vercel Serverless Functions (/api/*)
│   ├── products.js      # GET /api/products
│   ├── auth.js          # GET/POST /api/auth?a=me|register|login|logout|profile
│   ├── order.js         # GET/POST /api/order (& ?a=track)
│   └── admin.js         # GET/POST /api/admin?a=me|login|logout|orders|status
├── lib/                 # Helper server-side (Supabase client, signed cookie, rate limit)
├── public/              # Aset statis frontend (disajikan oleh Vercel CDN)
│   ├── index.html       # Katalog & beranda
│   ├── checkout.html    # Checkout (pesan langsung / pakai akun)
│   ├── akun.html        # Profil, alamat tersimpan & riwayat pesanan
│   ├── lacak.html       # Lacak pesanan tanpa login
│   ├── admin.html       # Panel admin (juga bisa diakses di /admin)
│   ├── App.js
│   ├── style.css
│   ├── fonts/
│   └── img/
├── supabase/
│   └── schema.sql       # Skema PostgreSQL, seed produk, RPC & RLS untuk Supabase
├── vercel.json          # Konfigurasi outputDirectory, security headers & rewrite
├── package.json
└── .env.example
```

## 1. Setup Database di Supabase

1. Buat project baru di [Supabase](https://supabase.com/).
2. Buka **SQL Editor** → **New query**, lalu salin dan jalankan seluruh isi file [`supabase/schema.sql`](./supabase/schema.sql).
   - File ini membuat tabel `customers`, `products`, `orders`, `order_items`, `rate_limits`, mengisi 4 produk awal, menambahkan fungsi atomik `create_order` dan statistik `get_admin_stats` (zona waktu WITA / `Asia/Makassar`), serta mengaktifkan **Row Level Security (RLS)**.
3. Buka **Project Settings → API** dan catat:
   - **Project URL** (`SUPABASE_URL`)
   - **service_role secret key** (`SUPABASE_SERVICE_ROLE_KEY`) — hanya dipakai di backend Vercel, jangan pernah ditaruh di kode frontend.

## 2. Deploy ke Vercel

1. Push repo ini ke GitHub/GitLab/Bitbucket.
2. Import project di [Vercel](https://vercel.com/new) (Framework Preset: **Other** — biarkan Build Command kosong, karena `outputDirectory: "public"` sudah diatur di `vercel.json`).
3. Di **Environment Variables**, tambahkan 4 variabel berikut (lihat contoh di [`.env.example`](./.env.example)):
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SESSION_SECRET` — string acak minimal 32 karakter (mis. hasil `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
   - `CRUMBRISE_ADMIN_PASS` — kata sandi kuat untuk masuk ke `/admin`
4. Klik **Deploy**.

## 3. Menjalankan Secara Lokal

```bash
npm install
cp .env.example .env.local   # lalu isi nilai Supabase & secret kamu
npx vercel dev
```

Buka `http://localhost:3000` (dan panel admin di `http://localhost:3000/admin`).

## Catatan Operasional

- **Pembayaran QRIS**: memakai gambar merchant `public/QRIS PEMBAYARAN.jpeg`, pelanggan memasukkan nominal secara manual dan mengonfirmasi ke WhatsApp admin (`+62 817-1739-8587`, Instagram `@crumb.rise`).
- **Ongkir**: Rp10.000 untuk wilayah Kota Mataram (`DELIVERY_FEE` di `lib/helpers.js`).
- **Mengubah menu/harga**: ubah langsung baris pada tabel `products` di Supabase Table Editor. Harga pesanan selalu dihitung ulang di server dari tabel `products`.
- **Backup**: manfaatkan backup berkala dari Supabase Dashboard.
