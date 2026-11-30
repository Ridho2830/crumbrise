<?php
// Daftar menu untuk ditampilkan di halaman
require __DIR__ . '/config.php';
out(['products' => $db->query('SELECT * FROM products ORDER BY rowid')->fetchAll()]);
