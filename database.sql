-- Crumb Rise MySQL schema.
-- Import this file with phpMyAdmin or the MySQL command line.

CREATE DATABASE IF NOT EXISTS `crumb_rise`
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE `crumb_rise`;

CREATE TABLE IF NOT EXISTS customers (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(60) NOT NULL,
    phone VARCHAR(15) NOT NULL,
    pass VARCHAR(255) NOT NULL,
    created DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_customers_phone (phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(40) NOT NULL,
    name VARCHAR(100) NOT NULL,
    cat VARCHAR(60) NOT NULL,
    tag VARCHAR(80) NOT NULL,
    descr TEXT NOT NULL,
    price INT UNSIGNED NOT NULL,
    emoji VARCHAR(16) NOT NULL DEFAULT '',
    img VARCHAR(255) NOT NULL DEFAULT '',
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS orders (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id INT UNSIGNED NOT NULL,
    method VARCHAR(10) NOT NULL,
    address VARCHAR(300) NOT NULL DEFAULT '',
    pickup VARCHAR(40) NOT NULL DEFAULT '',
    pay VARCHAR(20) NOT NULL,
    note VARCHAR(200) NOT NULL DEFAULT '',
    total BIGINT UNSIGNED NOT NULL,
    delivery_fee INT UNSIGNED NOT NULL DEFAULT 0,
    status VARCHAR(80) NOT NULL DEFAULT 'Menunggu konfirmasi',
    created DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_orders_customer_created (user_id, created),
    CONSTRAINT fk_orders_customer
        FOREIGN KEY (user_id) REFERENCES customers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_items (
    order_id INT UNSIGNED NOT NULL,
    product_id VARCHAR(40) NOT NULL,
    name VARCHAR(100) NOT NULL,
    price INT UNSIGNED NOT NULL,
    qty INT UNSIGNED NOT NULL,
    PRIMARY KEY (order_id, product_id),
    CONSTRAINT chk_order_items_qty CHECK (qty > 0),
    CONSTRAINT fk_order_items_order
        FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
