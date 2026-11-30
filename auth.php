<?php
// Daftar, masuk, keluar, dan cek siapa yang sedang masuk. Dipanggil dengan ?a=register|login|logout|me
require __DIR__ . '/config.php';

$a = $_GET['a'] ?? '';
$d = body();

function startSession($id) {
    session_regenerate_id(true);
    $_SESSION['uid'] = (int)$id;
    out(['user' => me()]);
}

if ($a === 'me') out(['user' => me()]);

if ($a === 'logout') {
    $_SESSION = [];
    session_destroy();
    out(['ok' => true]);
}

if ($a === 'register') {
    $name = trim($d['name'] ?? '');
    $phone = phone($d['phone'] ?? '');
    $pw = (string)($d['password'] ?? '');
    if (mb_strlen($name) < 2) out(['error' => 'Isi nama minimal 2 huruf.'], 422);
    if (!$phone) out(['error' => 'Nomor WhatsApp belum benar. Contoh: 0812 3456 7890'], 422);
    if (strlen($pw) < 6) out(['error' => 'Password minimal 6 karakter.'], 422);
    $q = $db->prepare('SELECT 1 FROM users WHERE phone=?');
    $q->execute([$phone]);
    if ($q->fetch()) out(['error' => 'Nomor ini sudah terdaftar. Silakan masuk.'], 409);
    $db->prepare('INSERT INTO users(name,phone,pass) VALUES(?,?,?)')
       ->execute([mb_substr($name, 0, 60), $phone, password_hash($pw, PASSWORD_DEFAULT)]);
    startSession($db->lastInsertId());
}

if ($a === 'login') {
    $phone = phone($d['phone'] ?? '');
    $q = $db->prepare('SELECT id,pass FROM users WHERE phone=?');
    $q->execute([$phone]);
    $u = $q->fetch();
    if (!$u || !password_verify((string)($d['password'] ?? ''), $u['pass'])) {
        out(['error' => 'Nomor atau password salah. Coba periksa lagi.'], 401);
    }
    startSession($u['id']);
}

out(['error' => 'Permintaan tidak dikenal.'], 400);
