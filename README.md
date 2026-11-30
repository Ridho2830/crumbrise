# Crumb Rise

Toko online berbasis PHP dan MySQL/MariaDB.

## Menyiapkan database MySQL di XAMPP

1. Jalankan **Apache** dan **MySQL** melalui XAMPP Control Panel.
2. Buka `http://localhost/phpmyadmin`, pilih **Import**, lalu impor file [`database.sql`](./database.sql). File tersebut membuat database `crumb_rise` dan tabel `customers`, `products`, `orders`, serta `order_items`.
3. Pengaturan koneksi ada di awal blok database pada `config.php`. Default XAMPP adalah host `127.0.0.1`, port `3306`, database `crumb_rise`, user `root`, tanpa password. Untuk kredensial lain, set environment variable `CRUMBRISE_DB_HOST`, `CRUMBRISE_DB_PORT`, `CRUMBRISE_DB_NAME`, `CRUMBRISE_DB_USER`, dan `CRUMBRISE_DB_PASS`.
4. Buka `http://localhost/E-Bussiness/`.

Gunakan phpMyAdmin untuk melihat dan mengelola data pelanggan serta pesanan. `database.sql` adalah file struktur database, bukan file berisi data pelanggan. Struktur tabel yang sudah ada tidak otomatis diubah oleh impor ulang; buat backup dan migrasi skema secara hati-hati.

## Halaman dan pemeliharaan

- Halaman utama menampilkan katalog; checkout ada di `checkout.html`; profil dan riwayat pelanggan ada di `akun.html`.
- `customers` menyimpan nama, nomor WhatsApp, hash password, dan waktu pendaftaran. `orders` terhubung ke pelanggan; `order_items` menyimpan rincian serta harga saat transaksi.
- Harga pesanan dihitung ulang di server. Daftar produk dikelola di `$PRODUCTS` pada `config.php` dan diselaraskan otomatis saat endpoint dipanggil; perubahan langsung pada tabel `products` akan ditimpa.
- Ekspor database secara berkala dari phpMyAdmin atau gunakan `mysqldump`. Simpan backup di luar folder publik dan batasi akses ke data pelanggan.
- Sebelum toko digunakan pelanggan, uji daftar/masuk/keluar, checkout ambil dan antar, konfirmasi pesanan, serta pemulihan database dari backup. Toko belum mengirim notifikasi atau menerima pembayaran online otomatis.
- Halaman menggunakan Tailwind CDN untuk kemudahan pengembangan. Untuk produksi, kompilasi CSS secara lokal agar tampilan tidak bergantung pada CDN.

Database SQLite dari versi sebelumnya tidak dihapus atau diimpor otomatis ke MySQL. Jika berisi data penting, backup dan migrasikan data tersebut secara terpisah sebelum menghapusnya.
