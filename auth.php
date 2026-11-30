<?php
// Daftar, masuk, keluar, dan cek sesi pelanggan.
require __DIR__ . '/config.php';

$a = $_GET['a'] ?? '';

function startSession($id) {
    session_regenerate_id(true);
    $_SESSION['uid'] = (int)$id;
    out(['user' => me()]);
}

if ($a === 'me') {
    if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
        header('Allow: GET');
        out(['error' => 'Metode permintaan tidak diizinkan.'], 405);
    }
    out(['user' => me()]);
}

if ($a === 'logout') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        header('Allow: POST');
        out(['error' => 'Metode permintaan tidak diizinkan.'], 405);
    }
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
    }
    session_destroy();
    out(['ok' => true]);
}

if ($a === 'register' || $a === 'login') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        header('Allow: POST');
        out(['error' => 'Metode permintaan tidak diizinkan.'], 405);
    }
    $d = body();
}

if ($a === 'register') {
    $name = is_string($d['name'] ?? null) ? trim($d['name']) : '';
    $phone = phone($d['phone'] ?? '');
    $pw = is_string($d['password'] ?? null) ? $d['password'] : '';
    if (mb_strlen($name) < 2) out(['error' => 'Isi nama minimal 2 huruf.'], 422);
    if (!$phone) out(['error' => 'Nomor WhatsApp belum benar. Contoh: 0812 3456 7890'], 422);
    if (strlen($pw) < 6 || strlen($pw) > 72) out(['error' => 'Password harus minimal 6 karakter dan maksimal 72 byte.'], 422);
    $q = $db->prepare('SELECT 1 FROM customers WHERE phone=?');
    $q->execute([$phone]);
    if ($q->fetch()) out(['error' => 'Nomor ini sudah terdaftar. Silakan masuk.'], 409);
    $db->prepare('INSERT INTO customers(name,phone,pass) VALUES(?,?,?)')
       ->execute([mb_substr($name, 0, 60), $phone, password_hash($pw, PASSWORD_DEFAULT)]);
    startSession($db->lastInsertId());
}

if ($a === 'login') {
    $phone = phone($d['phone'] ?? '');
    $q = $db->prepare('SELECT id,pass FROM customers WHERE phone=?');
    $q->execute([$phone]);
    $u = $q->fetch();
    $pw = is_string($d['password'] ?? null) ? $d['password'] : '';
    if (!$u || !password_verify($pw, $u['pass'])) {
        out(['error' => 'Nomor atau password salah. Coba periksa lagi.'], 401);
    }
    startSession($u['id']);
}

out(['error' => 'Permintaan tidak dikenal.'], 400);
