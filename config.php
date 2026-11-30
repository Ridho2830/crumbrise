<?php
// Crumb Rise - konfigurasi dan fungsi bantu untuk endpoint PHP.
session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_start();
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store, private');

function out($data, $code = 200) {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}
function body() {
    $decoded = json_decode(file_get_contents('php://input'), true);
    return is_array($decoded) ? $decoded : [];
}
// Ubah 0812-3456-7890 / +62812... menjadi 62812...; kembalikan null jika tidak masuk akal
function phone($p) {
    if (!is_string($p) && !is_numeric($p)) return null;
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
    ['p4', 'Cold Milkbun',          'Roti',      'Favorit sepanjang masa', 'Roti susu dingin yang lembut.',                      25000, '🥛', 'milkbun.jpg'],
];

$dir = __DIR__ . '/../data';
if (!is_dir($dir)) {
    if (!mkdir($dir, 0750, true) && !is_dir($dir)) {
        out(['error' => 'Folder database tidak dapat dibuat. Periksa izin folder penyimpanan.'], 500);
    }
}
// Protect the SQLite file if the data directory is served by Apache.
if (!is_file("$dir/.htaccess") && file_put_contents("$dir/.htaccess", "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n") === false) {
    out(['error' => 'Database tidak dapat diamankan. Periksa izin folder penyimpanan.'], 500);
}

try {
    $db = new PDO('sqlite:' . $dir . '/crumbrise.sqlite');
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $db->exec('PRAGMA foreign_keys = ON');
    $schema = file_get_contents(__DIR__ . '/database.sql');
    if ($schema === false || trim($schema) === '') {
        throw new RuntimeException('File database.sql tidak ditemukan atau kosong.');
    }
    $db->exec($schema);
    // Keep existing customer accounts and order IDs when upgrading the old schema.
    $hasLegacyUsers = $db->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='users'")->fetchColumn();
    if ($hasLegacyUsers) {
        $db->exec('INSERT OR IGNORE INTO customers(id,name,phone,pass,created) SELECT id,name,phone,pass,created FROM users');
    }
    // Samakan tabel produk dengan daftar di atas
    $db->beginTransaction();
    $db->exec('DELETE FROM products');
    $ins = $db->prepare('INSERT INTO products VALUES(?,?,?,?,?,?,?,?)');
    foreach ($PRODUCTS as $p) $ins->execute($p);
    $db->commit();
} catch (Throwable $e) {
    error_log('Crumb Rise database initialization failed: ' . $e->getMessage());
    out(['error' => 'Database belum bisa dibuka. Pastikan PHP mendukung SQLite dan folder "data" bisa ditulis.'], 500);
}

function me() {
    global $db;
    if (empty($_SESSION['uid'])) return null;
    $q = $db->prepare('SELECT id,name,phone FROM customers WHERE id=?');
    $q->execute([$_SESSION['uid']]);
    return $q->fetch() ?: null;
}
