# Crumb Rise

Toko online sederhana berbasis PHP dan SQLite.

## Menjalankan secara lokal

1. Aktifkan Apache/PHP di XAMPP, lalu buka `http://localhost/E-Bussiness/`.
2. Pastikan PHP mengaktifkan ekstensi `PDO_SQLite` dan dapat menulis ke folder `htdocs/data`.
3. Struktur tabel ada di [`database.sql`](./database.sql). Tabel dibuat otomatis saat endpoint pertama kali dipanggil.

File database aktif berada di `C:\XAMPP\htdocs\data\crumbrise.sqlite` (di luar folder aplikasi, dilindungi `.htaccess`). Buka file `.sqlite` dengan DB Browser for SQLite untuk melihat atau mengelola data pelanggan dan pesanan. `database.sql` berisi struktur tabel, bukan data pelanggan. Buat backup sebelum mengubah data atau skema.

Halaman utama menampilkan katalog; checkout ada di `checkout.html`; profil dan riwayat pelanggan ada di `akun.html`. Akun lama pada tabel `users` disalin ke tabel `customers` saat aplikasi diperbarui, dengan ID dan hash password tetap dipertahankan.

## Data dan pemeliharaan

- Tabel `customers` menyimpan nama, nomor WhatsApp, hash password, dan waktu pendaftaran. `orders` terhubung ke pelanggan; `order_items` menyimpan rincian/harga saat transaksi.
- Harga pesanan dihitung ulang di server. Gunakan akun pelanggan terpisah untuk menguji pendaftaran, checkout, dan riwayat pesanan.
- Buat cadangan berkala dari `htdocs/data/crumbrise.sqlite`. Untuk backup konsisten ketika toko sedang digunakan, gunakan SQLite Online Backup API atau hentikan penulisan sebentar sebelum menyalin file.
- Jangan menaruh cadangan database di folder publik. Batasi akses ke server dan data pelanggan, serta tinjau permintaan pelanggan terkait data pribadi melalui WhatsApp toko.
- Sebelum toko digunakan pelanggan: uji alur di ponsel, daftar/masuk/keluar, ambil dan antar, konfirmasi pesanan, serta pemulihan database dari backup. Toko belum mengirim notifikasi atau menerima pembayaran online otomatis.
- Halaman menggunakan Tailwind CDN untuk kemudahan pengembangan. Untuk deployment produksi, kompilasi CSS secara lokal agar tampilan tidak bergantung pada CDN.

Daftar produk saat ini dikelola di `$PRODUCTS` pada `config.php`. Ubah data produk di sana; data katalog SQLite diselaraskan otomatis saat endpoint dipanggil. `database.sql` dipakai untuk membuat struktur tabel baru; perubahan kolom pada database yang sudah ada memerlukan migrasi tersendiri.
