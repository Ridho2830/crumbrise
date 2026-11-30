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
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: GET, POST');
    out(['error' => 'Metode permintaan tidak diizinkan.'], 405);
}

$d = body();
$methodValue = $d['method'] ?? '';
$payValue = $d['pay'] ?? '';
$method = is_string($methodValue) && in_array($methodValue, ['ambil', 'antar'], true) ? $methodValue : null;
$pay = is_string($payValue) && in_array($payValue, ['qris', 'cash'], true) ? $payValue : null;
$addr = is_string($d['address'] ?? null) ? trim($d['address']) : '';
if (!$method || !$pay) out(['error' => 'Pilih cara menerima pesanan dan cara bayar dulu.'], 422);
if ($method === 'antar' && mb_strlen($addr) < 10) {
    out(['error' => 'Alamat antar belum lengkap. Tulis nama jalan, nomor rumah, dan patokan.'], 422);
}
if ($method === 'antar' && ($d['delivery_area'] ?? '') !== 'mataram') {
    out(['error' => 'Ongkir Rp10.000 berlaku untuk wilayah Kota Mataram. Hubungi admin untuk alamat di luar kota.'], 422);
}

$requested = [];
$items = $d['items'] ?? null;
if (!is_array($items) || !$items) out(['error' => 'Keranjang masih kosong.'], 422);
foreach ($items as $item) {
    if (!is_array($item) || !is_string($item['id'] ?? null) || $item['id'] === '' || !isset($item['qty'])) {
        out(['error' => 'Rincian keranjang tidak valid. Muat ulang halaman dan coba lagi.'], 422);
    }
    $productId = $item['id'];
    $rawQuantity = $item['qty'];
    if (!is_int($rawQuantity) && !(is_string($rawQuantity) && ctype_digit($rawQuantity))) {
        out(['error' => 'Jumlah produk harus berupa bilangan bulat.'], 422);
    }
    $quantity = (int)$rawQuantity;
    if ($quantity < 1 || $quantity > 50) out(['error' => 'Jumlah produk harus antara 1 dan 50.'], 422);
    $requested[$productId] = ($requested[$productId] ?? 0) + $quantity;
    if ($requested[$productId] > 50) out(['error' => 'Jumlah produk maksimal 50 per jenis.'], 422);
}

$lines = [];
$subtotal = 0;
$q = $db->prepare('SELECT * FROM products WHERE id=?');
foreach ($requested as $productId => $n) {
    $q->execute([$productId]);
    $p = $q->fetch();
    if (!$p) out(['error' => 'Ada produk yang sudah tidak tersedia. Perbarui keranjang dan coba lagi.'], 422);
    $lines[] = [$p, $n];
    $subtotal += $p['price'] * $n;
}
$deliveryFee = $method === 'antar' ? CRUMBRISE_DELIVERY_FEE : 0;
$total = $subtotal + $deliveryFee;
$status = $pay === 'qris' ? 'Menunggu pembayaran QRIS' : 'Menunggu konfirmasi';

try {
    $db->beginTransaction();
    $db->prepare('INSERT INTO orders(user_id,method,address,pickup,pay,note,total,delivery_fee,status) VALUES(?,?,?,?,?,?,?,?,?)')
       ->execute([
           $u['id'], $method, $method === 'antar' ? mb_substr($addr, 0, 300) : '',
           mb_substr(is_string($d['pickup'] ?? null) ? trim($d['pickup']) : 'Secepatnya', 0, 40), $pay,
           mb_substr(is_string($d['note'] ?? null) ? trim($d['note']) : '', 0, 200), $total, $deliveryFee, $status,
       ]);
    $id = $db->lastInsertId();
    $ins = $db->prepare('INSERT INTO order_items VALUES(?,?,?,?,?)');
    foreach ($lines as [$p, $n]) $ins->execute([$id, $p['id'], $p['name'], $p['price'], $n]);
    $db->commit();
} catch (PDOException $e) {
    if ($db->inTransaction()) $db->rollBack();
    error_log('Crumb Rise order creation failed: ' . $e->getMessage());
    out(['error' => 'Pesanan belum tersimpan karena masalah database. Coba lagi atau hubungi toko.'], 500);
}

out([
    'id' => (int)$id,
    'subtotal' => $subtotal,
    'deliveryFee' => $deliveryFee,
    'total' => $total,
]);
