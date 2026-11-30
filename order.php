<?php
// GET  = riwayat pesanan milik pengguna yang sedang masuk
// POST = buat pesanan baru (harga selalu dihitung ulang dari database, bukan dari browser)
require __DIR__ . '/config.php';

$u = me();
if (!$u) out(['error' => 'Silakan masuk dulu untuk memesan.'], 401);

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $o = $db->prepare('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC LIMIT 30');
    $o->execute([$u['id']]);
    $rows = $o->fetchAll();
    $it = $db->prepare('SELECT name,price,qty FROM order_items WHERE order_id=?');
    foreach ($rows as &$r) {
        $it->execute([$r['id']]);
        $r['items'] = $it->fetchAll();
    }
    out(['orders' => $rows]);
}

$d = body();
$method = in_array($d['method'] ?? '', ['ambil', 'antar'], true) ? $d['method'] : null;
$pay = in_array($d['pay'] ?? '', ['transfer', 'tunai'], true) ? $d['pay'] : null;
$addr = trim($d['address'] ?? '');
if (!$method || !$pay) out(['error' => 'Pilih cara menerima pesanan dan cara bayar dulu.'], 422);
if ($method === 'antar' && mb_strlen($addr) < 10) {
    out(['error' => 'Alamat antar belum lengkap. Tulis nama jalan, nomor rumah, dan patokan.'], 422);
}

$lines = [];
$total = 0;
$q = $db->prepare('SELECT * FROM products WHERE id=?');
foreach ((array)($d['items'] ?? []) as $i) {
    if (!is_array($i)) continue;
    $n = (int)($i['qty'] ?? 0);
    $q->execute([(string)($i['id'] ?? '')]);
    $p = $q->fetch();
    if (!$p || $n < 1 || $n > 50) continue;
    $lines[] = [$p, $n];
    $total += $p['price'] * $n;
}
if (!$lines) out(['error' => 'Keranjang masih kosong.'], 422);

$db->beginTransaction();
$db->prepare('INSERT INTO orders(user_id,method,address,pickup,pay,note,total) VALUES(?,?,?,?,?,?,?)')
   ->execute([
       $u['id'], $method, $method === 'antar' ? mb_substr($addr, 0, 300) : '',
       mb_substr(trim($d['pickup'] ?? 'Secepatnya'), 0, 40), $pay,
       mb_substr(trim($d['note'] ?? ''), 0, 200), $total,
   ]);
$id = $db->lastInsertId();
$ins = $db->prepare('INSERT INTO order_items VALUES(?,?,?,?,?)');
foreach ($lines as [$p, $n]) $ins->execute([$id, $p['id'], $p['name'], $p['price'], $n]);
$db->commit();

out(['id' => (int)$id, 'total' => $total]);
