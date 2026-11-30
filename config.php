<?php
// Crumb Rise - konfigurasi & fungsi bantu yang dipakai semua file di folder api/
session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax']);
session_start();
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function out($data, $code = 200) {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}
function body() {
    return json_decode(file_get_contents('php://input'), true) ?: [];
}
// Ubah 0812-3456-7890 / +62812... menjadi 62812...; kembalikan null jika tidak masuk akal
function phone($p) {
    $p = preg_replace('/\D/', '', (string)$p);
    if (strpos($p, '0') === 0) $p = '62' . substr($p, 1);
    return (strpos($p, '62') === 0 && strlen($p) >= 10 && strlen($p) <= 15) ? $p : null;
}

/* ===== DAFTAR PRODUK =====
   Edit di sini untuk menambah/mengubah menu. Perubahan otomatis tersimpan.
   Format: id (unik), nama, kategori, label kecil, deskripsi, harga, emoji, foto.
   Foto: taruh file di folder assets/img/ lalu isi misalnya 'assets/img/milkbun.jpg'.
   Jika foto kosong, emoji yang ditampilkan. */
$PRODUCTS = [
    ['p1', 'Scoopable Cookies',     'Cookies',   'Best seller',            'Cookies lembut yang dipanggang setiap hari.',        13000, '🍪', ''],
    ['p2', 'Sourdough Choco',       'Sourdough', 'Pecinta cokelat',        'Sourdough cookies dengan cokelat yang melimpah.',    20000, '🍫', ''],
    ['p3', 'Sourdough Cranberry',   'Sourdough', 'Segar & gurih',          'Sourdough cookies cranberry dengan sentuhan keju.',  23000, '🍒', ''],
    ['p4', 'Cold Milkbun',          'Roti',      'Favorit sepanjang masa', 'Roti susu dingin yang lembut.',                      25000, '🥛', ''],
];

$dir = __DIR__ . '/../data';
if (!is_dir($dir)) {
    mkdir($dir, 0755, true);
    // Kunci folder data supaya file database tidak bisa diunduh lewat browser
    file_put_contents("$dir/.htaccess", "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
}

try {
    $db = new PDO('sqlite:' . $dir . '/crumbrise.sqlite');
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $db->exec("
        CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT, phone TEXT UNIQUE, pass TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS products(id TEXT PRIMARY KEY, name TEXT, cat TEXT, tag TEXT, descr TEXT, price INTEGER, emoji TEXT, img TEXT);
        CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, user_id INTEGER, method TEXT, address TEXT, pickup TEXT, pay TEXT, note TEXT, total INTEGER, status TEXT DEFAULT 'Menunggu konfirmasi', created TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS order_items(order_id INTEGER, product_id TEXT, name TEXT, price INTEGER, qty INTEGER);
    ");
    // Samakan tabel produk dengan daftar di atas
    $db->beginTransaction();
    $db->exec('DELETE FROM products');
    $ins = $db->prepare('INSERT INTO products VALUES(?,?,?,?,?,?,?,?)');
    foreach ($PRODUCTS as $p) $ins->execute($p);
    $db->commit();
} catch (Throwable $e) {
    out(['error' => 'Database belum bisa dibuka. Pastikan PHP mendukung SQLite dan folder "data" bisa ditulis.'], 500);
}

function me() {
    global $db;
    if (empty($_SESSION['uid'])) return null;
    $q = $db->prepare('SELECT id,name,phone FROM users WHERE id=?');
    $q->execute([$_SESSION['uid']]);
    return $q->fetch() ?: null;
}
