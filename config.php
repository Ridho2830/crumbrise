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

const CRUMBRISE_DELIVERY_FEE = 10000;

$dbHost = getenv('CRUMBRISE_DB_HOST') ?: '127.0.0.1';
$dbPort = getenv('CRUMBRISE_DB_PORT') ?: '3306';
$dbName = getenv('CRUMBRISE_DB_NAME') ?: 'crumb_rise';
$dbUser = getenv('CRUMBRISE_DB_USER') ?: 'root';
$dbPassword = getenv('CRUMBRISE_DB_PASS');
if ($dbPassword === false) $dbPassword = '';

try {
    $db = new PDO(
        "mysql:host=$dbHost;port=$dbPort;dbname=$dbName;charset=utf8mb4",
        $dbUser,
        $dbPassword,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );
    $hasDeliveryFee = $db->query(
        "SELECT COUNT(*) FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'delivery_fee'"
    )->fetchColumn();
    if (!$hasDeliveryFee) {
        $db->exec('ALTER TABLE orders ADD COLUMN delivery_fee INT UNSIGNED NOT NULL DEFAULT 0 AFTER total');
    }
    $db->beginTransaction();
    $db->exec('DELETE FROM products');
    $ins = $db->prepare('INSERT INTO products(id,name,cat,tag,descr,price,emoji,img) VALUES(?,?,?,?,?,?,?,?)');
    foreach ($PRODUCTS as $p) $ins->execute($p);
    $db->commit();
} catch (Throwable $e) {
    if (isset($db) && $db->inTransaction()) $db->rollBack();
    error_log('Crumb Rise database initialization failed: ' . $e->getMessage());
    out(['error' => 'Koneksi MySQL belum siap. Periksa konfigurasi database dan pastikan database.sql sudah diimpor.'], 500);
}

function me() {
    global $db;
    if (empty($_SESSION['uid'])) return null;
    $q = $db->prepare('SELECT id,name,phone FROM customers WHERE id=?');
    $q->execute([$_SESSION['uid']]);
    return $q->fetch() ?: null;
}
