-- =============================================================================
-- 05_seed.sql  —  Warehouse Management System  |  Demo / Seed Data
-- Ukrainian business context. Runs AFTER 01-04 on a fresh database.
-- Seed data satisfies all FK constraints and business rules.
-- Completed documents have matching stock entries.
-- =============================================================================

-- Disable audit trigger noise during seeding
SET app.current_user_id = '1';
SET app.current_ip = '127.0.0.1';

-- =============================================================================
-- ROLES  (3 standard roles)
-- =============================================================================
INSERT INTO role (name, description) VALUES
    ('admin',       'Повний доступ до системи'),
    ('accountant',  'Управління документами та звітами'),
    ('storekeeper', 'Управління операціями складу');

-- =============================================================================
-- USERS  (one per role)
-- Password for all users: 'password123'
-- BCrypt hash (work factor 12): $2a$12$2WeB5jUZZ.UrJEEnUkSzD.A3RVFzmji6qqNdWffx/4q.QmWpbirl.
-- =============================================================================
INSERT INTO app_user (username, password_hash, full_name, email, role_id, is_system) VALUES
    ('admin_user',
     '$2a$12$2WeB5jUZZ.UrJEEnUkSzD.A3RVFzmji6qqNdWffx/4q.QmWpbirl.',
     'Іван Адміністратор',
     'admin@wms.com',
     (SELECT id FROM role WHERE name = 'admin'),
     TRUE),

    ('accountant_user',
     '$2a$12$2WeB5jUZZ.UrJEEnUkSzD.A3RVFzmji6qqNdWffx/4q.QmWpbirl.',
     'Марія Бухгалтер',
     'accountant@wms.com',
     (SELECT id FROM role WHERE name = 'accountant'),
     FALSE),

    ('store_user',
     '$2a$12$2WeB5jUZZ.UrJEEnUkSzD.A3RVFzmji6qqNdWffx/4q.QmWpbirl.',
     'Петро Комірник',
     'store@wms.com',
     (SELECT id FROM role WHERE name = 'storekeeper'),
     FALSE);

-- =============================================================================
-- WAREHOUSES  (3 cities)
-- =============================================================================
INSERT INTO warehouse (name, address, city, manager_id) VALUES
    ('Склад №1 — Центральний',
     'вул. Промислова, 12',
     'Київ',
     (SELECT id FROM app_user WHERE username = 'store_user')),

    ('Склад №2 — Лівобережний',
     'вул. Бориспільська, 45',
     'Київ',
     (SELECT id FROM app_user WHERE username = 'store_user')),

    ('Склад №3 — Харківський',
     'вул. Індустріальна, 7',
     'Харків',
     NULL);

-- =============================================================================
-- STORAGE CELLS  (4-6 cells per warehouse)
-- =============================================================================

-- Warehouse 1 — 6 cells
INSERT INTO storage_cell (warehouse_id, name, max_capacity) VALUES
    ((SELECT id FROM warehouse WHERE name = 'Склад №1 — Центральний'), 'A-01', 200.000),
    ((SELECT id FROM warehouse WHERE name = 'Склад №1 — Центральний'), 'A-02', 200.000),
    ((SELECT id FROM warehouse WHERE name = 'Склад №1 — Центральний'), 'B-01', 300.000),
    ((SELECT id FROM warehouse WHERE name = 'Склад №1 — Центральний'), 'B-02', 300.000),
    ((SELECT id FROM warehouse WHERE name = 'Склад №1 — Центральний'), 'C-01', 500.000),
    ((SELECT id FROM warehouse WHERE name = 'Склад №1 — Центральний'), 'C-02', 500.000);

-- Warehouse 2 — 4 cells
INSERT INTO storage_cell (warehouse_id, name, max_capacity) VALUES
    ((SELECT id FROM warehouse WHERE name = 'Склад №2 — Лівобережний'), 'A-01', 250.000),
    ((SELECT id FROM warehouse WHERE name = 'Склад №2 — Лівобережний'), 'A-02', 250.000),
    ((SELECT id FROM warehouse WHERE name = 'Склад №2 — Лівобережний'), 'B-01', 400.000),
    ((SELECT id FROM warehouse WHERE name = 'Склад №2 — Лівобережний'), 'B-02', 400.000);

-- Warehouse 3 — 5 cells
INSERT INTO storage_cell (warehouse_id, name, max_capacity) VALUES
    ((SELECT id FROM warehouse WHERE name = 'Склад №3 — Харківський'), 'R-01', 350.000),
    ((SELECT id FROM warehouse WHERE name = 'Склад №3 — Харківський'), 'R-02', 350.000),
    ((SELECT id FROM warehouse WHERE name = 'Склад №3 — Харківський'), 'R-03', 350.000),
    ((SELECT id FROM warehouse WHERE name = 'Склад №3 — Харківський'), 'S-01', 600.000),
    ((SELECT id FROM warehouse WHERE name = 'Склад №3 — Харківський'), 'S-02', 600.000);

-- =============================================================================
-- CATEGORIES  (5)
-- =============================================================================
INSERT INTO category (name, description) VALUES
    ('Електроніка',         'Побутова та промислова електроніка'),
    ('Будматеріали',        'Будівельні та оздоблювальні матеріали'),
    ('Продукти харчування', 'Продовольчі товари та напої'),
    ('Хімія',               'Побутова та промислова хімія'),
    ('Офісне обладнання',   'Оргтехніка та приладдя для офісу');

-- =============================================================================
-- PRODUCTS  (15 — spread across 5 categories)
-- unit_volume in m³/unit; no updated_at, no description (10-field constraint)
-- =============================================================================
INSERT INTO product (name, sku, barcode, unit, unit_volume, min_stock_level, category_id, is_deleted) VALUES
    -- Electronics (3)
    ('Телевізор Samsung 55"',  'EL-TV-001', '4000001000001', 'pcs', 0.1500, 5,
     (SELECT id FROM category WHERE name = 'Електроніка'), FALSE),
    ('Ноутбук Lenovo IdeaPad', 'EL-NB-002', '4000001000002', 'pcs', 0.0050, 10,
     (SELECT id FROM category WHERE name = 'Електроніка'), FALSE),
    ('Смартфон Xiaomi 13',     'EL-PH-003', '4000001000003', 'pcs', 0.0005, 20,
     (SELECT id FROM category WHERE name = 'Електроніка'), FALSE),

    -- Construction (3)
    ('Цемент М400 (мішок 25кг)',   'BM-CE-001', '4000002000001', 'kg', 0.0200, 100,
     (SELECT id FROM category WHERE name = 'Будматеріали'), FALSE),
    ('Цегла будівельна (шт)',      'BM-BR-002', '4000002000002', 'pcs',0.0020, 500,
     (SELECT id FROM category WHERE name = 'Будматеріали'), FALSE),
    ('Арматура сталева Ø12 (пог.м)','BM-AR-003','4000002000003', 'm',  0.0001, 200,
     (SELECT id FROM category WHERE name = 'Будматеріали'), FALSE),

    -- Food (3)
    ('Борошно пшеничне в/с 25кг',  'PR-FL-001', '4000003000001', 'kg', 0.0180, 200,
     (SELECT id FROM category WHERE name = 'Продукти харчування'), FALSE),
    ('Олія соняшникова 1л',        'PR-OL-002', '4000003000002', 'l',  0.0012, 100,
     (SELECT id FROM category WHERE name = 'Продукти харчування'), FALSE),
    ('Цукор білий 1кг',            'PR-SG-003', '4000003000003', 'kg', 0.0008, 300,
     (SELECT id FROM category WHERE name = 'Продукти харчування'), FALSE),

    -- Chemicals (3)
    ('Пральний порошок Ariel 3кг', 'CH-WP-001', '4000004000001', 'pack', 0.0040, 50,
     (SELECT id FROM category WHERE name = 'Хімія'), FALSE),
    ('Засіб для миття посуду 1л',  'CH-DS-002', '4000004000002', 'l',   0.0011, 80,
     (SELECT id FROM category WHERE name = 'Хімія'), FALSE),
    ('Відбілювач Domestos 1л',     'CH-BL-003', '4000004000003', 'l',   0.0011, 60,
     (SELECT id FROM category WHERE name = 'Хімія'), FALSE),

    -- Office (3)
    ('Принтер HP LaserJet',        'OF-PR-001', '4000005000001', 'pcs', 0.0300, 5,
     (SELECT id FROM category WHERE name = 'Офісне обладнання'), FALSE),
    ('Папір А4 (пачка 500 арк)',   'OF-PA-002', '4000005000002', 'pack',0.0025, 50,
     (SELECT id FROM category WHERE name = 'Офісне обладнання'), FALSE),
    ('Картридж HP 85A',            'OF-CT-003', '4000005000003', 'pcs', 0.0006, 15,
     (SELECT id FROM category WHERE name = 'Офісне обладнання'), FALSE);

-- =============================================================================
-- COUNTERPARTIES  (5 — mix of suppliers and customers)
-- =============================================================================
INSERT INTO counterparty (name, type, contact_person, phone, email, address) VALUES
    ('ТОВ "Техно-Постач"',
     'supplier', 'Олексій Гнатенко', '+380441234567',
     'supply@techno-postach.ua', 'вул. Науки, 12, Київ'),

    ('ПП "АгроПром"',
     'supplier', 'Надія Коваленко', '+380572345678',
     'info@agroprom.ua', 'вул. Польова, 3, Харків'),

    ('ТОВ "БудКомпанія"',
     'supplier', 'Дмитро Чумак', '+380443456789',
     'bud@budcompany.ua', 'пр. Перемоги, 55, Київ'),

    ('АТ "Фуршет Рітейл"',
     'customer', 'Ольга Семенченко', '+380674567890',
     'orders@furshet.ua', 'вул. Хрещатик, 1, Київ'),

    ('ФОП Мельниченко В.В.',
     'customer', 'Василь Мельниченко', '+380505678901',
     'v.melnychenko@gmail.com', 'вул. Гагаріна, 22, Харків');

-- =============================================================================
-- BATCHES  (10 batches)
-- =============================================================================
INSERT INTO batch (product_id, purchase_price, manufacture_date, expiry_date) VALUES
    -- Batch 1: Samsung TVs
    ((SELECT id FROM product WHERE sku = 'EL-TV-001'),
     12500.00, '2025-06-01', NULL),

    -- Batch 2: Lenovo Laptops
    ((SELECT id FROM product WHERE sku = 'EL-NB-002'),
     22000.00, '2025-09-01', NULL),

    -- Batch 3: Xiaomi Phones
    ((SELECT id FROM product WHERE sku = 'EL-PH-003'),
     8500.00, '2025-10-15', NULL),

    -- Batch 4: Cement
    ((SELECT id FROM product WHERE sku = 'BM-CE-001'),
     95.00, '2025-01-15', '2026-01-15'),

    -- Batch 5: Bricks
    ((SELECT id FROM product WHERE sku = 'BM-BR-002'),
     6.50, '2024-03-01', NULL),

    -- Batch 6: Flour (expiring soon)
    ((SELECT id FROM product WHERE sku = 'PR-FL-001'),
     25.00, '2025-08-01', '2026-04-01'),

    -- Batch 7: Sunflower Oil
    ((SELECT id FROM product WHERE sku = 'PR-OL-002'),
     58.00, '2025-07-01', '2026-07-01'),

    -- Batch 8: Washing Powder
    ((SELECT id FROM product WHERE sku = 'CH-WP-001'),
     210.00, '2025-05-01', '2027-05-01'),

    -- Batch 9: Printer Paper
    ((SELECT id FROM product WHERE sku = 'OF-PA-002'),
     105.00, '2025-01-01', NULL),

    -- Batch 10: HP Cartridges
    ((SELECT id FROM product WHERE sku = 'OF-CT-003'),
     480.00, '2025-04-01', '2028-04-01');

-- =============================================================================
-- STOCK  (manually inserting the "completed" state for all inbound documents)
--
-- The seed creates completed inbound documents below.
-- Because trg_update_stock fires on status changes, we do NOT pre-insert stock
-- here — instead we insert draft docs, then update their status to 'completed',
-- which triggers the stock management trigger automatically.
--
-- We use direct SQL (not sp_create_document) to avoid transaction isolation
-- issues with PL/pgSQL returning values in psql.
-- =============================================================================

-- Helper: capture user_id for audit
SELECT id INTO TEMP seed_admin FROM app_user WHERE username = 'admin_user';
SELECT id INTO TEMP seed_store FROM app_user WHERE username = 'store_user';
SELECT id INTO TEMP seed_acnt  FROM app_user WHERE username = 'accountant_user';

-- ─────────────────────────────────────────────────────────────────────────────
-- DOCUMENT 1  — Inbound: Electronics to Warehouse 1 / Cell A-01
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO document (type, status, date_created, warehouse_dst_id, counterparty_id, user_id, notes)
VALUES (
    'inbound', 'draft', NOW() - INTERVAL '30 days',
    (SELECT id FROM warehouse WHERE name = 'Склад №1 — Центральний'),
    (SELECT id FROM counterparty WHERE name = 'ТОВ "Техно-Постач"'),
    (SELECT id FROM app_user WHERE username = 'accountant_user'),
    'Отримання партії електроніки від Техно-Постач'
);

INSERT INTO document_detail (document_id, batch_id, cell_src_id, cell_dst_id, quantity, price_per_unit)
VALUES
    ((SELECT MAX(id) FROM document),
     (SELECT id FROM batch WHERE product_id = (SELECT id FROM product WHERE sku='EL-TV-001') LIMIT 1),
     NULL,
     (SELECT sc.id FROM storage_cell sc JOIN warehouse w ON w.id=sc.warehouse_id WHERE w.name='Склад №1 — Центральний' AND sc.name='A-01'),
     20, 12500.00),

    ((SELECT MAX(id) FROM document),
     (SELECT id FROM batch WHERE product_id = (SELECT id FROM product WHERE sku='EL-NB-002') LIMIT 1),
     NULL,
     (SELECT sc.id FROM storage_cell sc JOIN warehouse w ON w.id=sc.warehouse_id WHERE w.name='Склад №1 — Центральний' AND sc.name='A-01'),
     15, 22000.00);

UPDATE document SET status = 'completed' WHERE id = (SELECT MAX(id) FROM document);

-- ─────────────────────────────────────────────────────────────────────────────
-- DOCUMENT 2  — Inbound: Building materials to Warehouse 1 / Cell B-01
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO document (type, status, date_created, warehouse_dst_id, counterparty_id, user_id, notes)
VALUES (
    'inbound', 'draft', NOW() - INTERVAL '25 days',
    (SELECT id FROM warehouse WHERE name = 'Склад №1 — Центральний'),
    (SELECT id FROM counterparty WHERE name = 'ТОВ "БудКомпанія"'),
    (SELECT id FROM app_user WHERE username = 'accountant_user'),
    'Будматеріали: цемент та цегла'
);

INSERT INTO document_detail (document_id, batch_id, cell_src_id, cell_dst_id, quantity, price_per_unit)
VALUES
    ((SELECT MAX(id) FROM document),
     (SELECT id FROM batch WHERE product_id = (SELECT id FROM product WHERE sku='BM-CE-001') LIMIT 1),
     NULL,
     (SELECT sc.id FROM storage_cell sc JOIN warehouse w ON w.id=sc.warehouse_id WHERE w.name='Склад №1 — Центральний' AND sc.name='B-01'),
     500, 95.00),

    ((SELECT MAX(id) FROM document),
     (SELECT id FROM batch WHERE product_id = (SELECT id FROM product WHERE sku='BM-BR-002') LIMIT 1),
     NULL,
     (SELECT sc.id FROM storage_cell sc JOIN warehouse w ON w.id=sc.warehouse_id WHERE w.name='Склад №1 — Центральний' AND sc.name='B-01'),
     1000, 6.50);

UPDATE document SET status = 'completed' WHERE id = (SELECT MAX(id) FROM document);

-- ─────────────────────────────────────────────────────────────────────────────
-- DOCUMENT 3  — Inbound: Food + Chemicals to Warehouse 2 / Cell A-01
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO document (type, status, date_created, warehouse_dst_id, counterparty_id, user_id, notes)
VALUES (
    'inbound', 'draft', NOW() - INTERVAL '20 days',
    (SELECT id FROM warehouse WHERE name = 'Склад №2 — Лівобережний'),
    (SELECT id FROM counterparty WHERE name = 'ПП "АгроПром"'),
    (SELECT id FROM app_user WHERE username = 'accountant_user'),
    'Продукти та побутова хімія від АгроПром'
);

INSERT INTO document_detail (document_id, batch_id, cell_src_id, cell_dst_id, quantity, price_per_unit)
VALUES
    ((SELECT MAX(id) FROM document),
     (SELECT id FROM batch WHERE product_id = (SELECT id FROM product WHERE sku='PR-FL-001') LIMIT 1),
     NULL,
     (SELECT sc.id FROM storage_cell sc JOIN warehouse w ON w.id=sc.warehouse_id WHERE w.name='Склад №2 — Лівобережний' AND sc.name='A-01'),
     300, 25.00),

    ((SELECT MAX(id) FROM document),
     (SELECT id FROM batch WHERE product_id = (SELECT id FROM product WHERE sku='PR-OL-002') LIMIT 1),
     NULL,
     (SELECT sc.id FROM storage_cell sc JOIN warehouse w ON w.id=sc.warehouse_id WHERE w.name='Склад №2 — Лівобережний' AND sc.name='A-01'),
     200, 58.00),

    ((SELECT MAX(id) FROM document),
     (SELECT id FROM batch WHERE product_id = (SELECT id FROM product WHERE sku='CH-WP-001') LIMIT 1),
     NULL,
     (SELECT sc.id FROM storage_cell sc JOIN warehouse w ON w.id=sc.warehouse_id WHERE w.name='Склад №2 — Лівобережний' AND sc.name='A-02'),
     120, 210.00);

UPDATE document SET status = 'completed' WHERE id = (SELECT MAX(id) FROM document);

-- ─────────────────────────────────────────────────────────────────────────────
-- DOCUMENT 4  — Inbound: Office supplies to Warehouse 1 / Cell C-01
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO document (type, status, date_created, warehouse_dst_id, counterparty_id, user_id, notes)
VALUES (
    'inbound', 'draft', NOW() - INTERVAL '15 days',
    (SELECT id FROM warehouse WHERE name = 'Склад №1 — Центральний'),
    (SELECT id FROM counterparty WHERE name = 'ТОВ "Техно-Постач"'),
    (SELECT id FROM app_user WHERE username = 'store_user'),
    'Офісне обладнання та витратні матеріали'
);

INSERT INTO document_detail (document_id, batch_id, cell_src_id, cell_dst_id, quantity, price_per_unit)
VALUES
    ((SELECT MAX(id) FROM document),
     (SELECT id FROM batch WHERE product_id = (SELECT id FROM product WHERE sku='OF-PA-002') LIMIT 1),
     NULL,
     (SELECT sc.id FROM storage_cell sc JOIN warehouse w ON w.id=sc.warehouse_id WHERE w.name='Склад №1 — Центральний' AND sc.name='C-01'),
     200, 105.00),

    ((SELECT MAX(id) FROM document),
     (SELECT id FROM batch WHERE product_id = (SELECT id FROM product WHERE sku='OF-CT-003') LIMIT 1),
     NULL,
     (SELECT sc.id FROM storage_cell sc JOIN warehouse w ON w.id=sc.warehouse_id WHERE w.name='Склад №1 — Центральний' AND sc.name='C-01'),
     80, 480.00);

UPDATE document SET status = 'completed' WHERE id = (SELECT MAX(id) FROM document);

-- ─────────────────────────────────────────────────────────────────────────────
-- DOCUMENT 5  — Outbound: Electronics sold to customer (Warehouse 1 / Cell A-01)
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO document (type, status, date_created, warehouse_src_id, counterparty_id, user_id, notes)
VALUES (
    'outbound', 'draft', NOW() - INTERVAL '10 days',
    (SELECT id FROM warehouse WHERE name = 'Склад №1 — Центральний'),
    (SELECT id FROM counterparty WHERE name = 'АТ "Фуршет Рітейл"'),
    (SELECT id FROM app_user WHERE username = 'store_user'),
    'Відвантаження телевізорів'
);

INSERT INTO document_detail (document_id, batch_id, cell_src_id, cell_dst_id, quantity, price_per_unit)
VALUES
    ((SELECT MAX(id) FROM document),
     (SELECT id FROM batch WHERE product_id = (SELECT id FROM product WHERE sku='EL-TV-001') LIMIT 1),
     (SELECT sc.id FROM storage_cell sc JOIN warehouse w ON w.id=sc.warehouse_id WHERE w.name='Склад №1 — Центральний' AND sc.name='A-01'),
     NULL,
     5, 15000.00);

UPDATE document SET status = 'completed' WHERE id = (SELECT MAX(id) FROM document);

-- ─────────────────────────────────────────────────────────────────────────────
-- DOCUMENT 6  — Transfer (DRAFT): move laptops from Warehouse 1 to Warehouse 2
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO document (type, status, date_created, warehouse_src_id, warehouse_dst_id, user_id, notes)
VALUES (
    'transfer', 'draft', NOW() - INTERVAL '2 days',
    (SELECT id FROM warehouse WHERE name = 'Склад №1 — Центральний'),
    (SELECT id FROM warehouse WHERE name = 'Склад №2 — Лівобережний'),
    (SELECT id FROM app_user WHERE username = 'store_user'),
    'Переміщення ноутбуків на Лівобережний склад'
);

INSERT INTO document_detail (document_id, batch_id, cell_src_id, cell_dst_id, quantity, price_per_unit)
VALUES
    ((SELECT MAX(id) FROM document),
     (SELECT id FROM batch WHERE product_id = (SELECT id FROM product WHERE sku='EL-NB-002') LIMIT 1),
     (SELECT sc.id FROM storage_cell sc JOIN warehouse w ON w.id=sc.warehouse_id WHERE w.name='Склад №1 — Центральний' AND sc.name='A-01'),
     (SELECT sc.id FROM storage_cell sc JOIN warehouse w ON w.id=sc.warehouse_id WHERE w.name='Склад №2 — Лівобережний' AND sc.name='B-01'),
     5, 22000.00);
-- Stays in 'draft' status — NOT completed

-- =============================================================================
-- INVENTORY  — completed, with some discrepancies (Warehouse 1)
-- =============================================================================

-- Create inventory session (manually to avoid stored procedure complexity with seed)
INSERT INTO inventory (warehouse_id, date_started, status, user_id, notes)
VALUES (
    (SELECT id FROM warehouse WHERE name = 'Склад №1 — Центральний'),
    NOW() - INTERVAL '5 days',
    'in_progress',
    (SELECT id FROM app_user WHERE username = 'store_user'),
    'Планова інвентаризація Склад №1'
);

-- Inventory lines — snapshot of current stock in Warehouse 1
-- Cell A-01: TV batch (15 left after outbound), Laptop batch (15)
INSERT INTO inventory_line (inventory_id, batch_id, cell_id, expected_qty, actual_qty)
VALUES
    ((SELECT MAX(id) FROM inventory),
     (SELECT id FROM batch WHERE product_id = (SELECT id FROM product WHERE sku='EL-TV-001') LIMIT 1),
     (SELECT sc.id FROM storage_cell sc JOIN warehouse w ON w.id=sc.warehouse_id WHERE w.name='Склад №1 — Центральний' AND sc.name='A-01'),
     15, 15),       -- no discrepancy

    ((SELECT MAX(id) FROM inventory),
     (SELECT id FROM batch WHERE product_id = (SELECT id FROM product WHERE sku='EL-NB-002') LIMIT 1),
     (SELECT sc.id FROM storage_cell sc JOIN warehouse w ON w.id=sc.warehouse_id WHERE w.name='Склад №1 — Центральний' AND sc.name='A-01'),
     15, 14),       -- discrepancy: -1 (one laptop missing)

    ((SELECT MAX(id) FROM inventory),
     (SELECT id FROM batch WHERE product_id = (SELECT id FROM product WHERE sku='BM-CE-001') LIMIT 1),
     (SELECT sc.id FROM storage_cell sc JOIN warehouse w ON w.id=sc.warehouse_id WHERE w.name='Склад №1 — Центральний' AND sc.name='B-01'),
     500, 498),     -- discrepancy: -2

    ((SELECT MAX(id) FROM inventory),
     (SELECT id FROM batch WHERE product_id = (SELECT id FROM product WHERE sku='OF-PA-002') LIMIT 1),
     (SELECT sc.id FROM storage_cell sc JOIN warehouse w ON w.id=sc.warehouse_id WHERE w.name='Склад №1 — Центральний' AND sc.name='C-01'),
     200, 200);     -- no discrepancy

-- Mark inventory completed — this fires trg_complete_inventory (sets date_completed)
UPDATE inventory SET status = 'completed' WHERE id = (SELECT MAX(id) FROM inventory);

-- Adjust stock from inventory discrepancies
SELECT sp_adjust_stock_from_inventory((SELECT MAX(id) FROM inventory));

-- =============================================================================
-- CLEAN UP TEMP TABLES
-- =============================================================================
DROP TABLE IF EXISTS seed_admin;
DROP TABLE IF EXISTS seed_store;
DROP TABLE IF EXISTS seed_acnt;

-- =============================================================================
-- VERIFICATION QUERIES  (optional — uncomment to confirm seed integrity)
-- =============================================================================
-- SELECT table_name, COUNT(*) FROM (
--   SELECT 'role'          AS table_name, COUNT(*) FROM role           UNION ALL
--   SELECT 'app_user',                      COUNT(*) FROM app_user         UNION ALL
--   SELECT 'warehouse',                   COUNT(*) FROM warehouse      UNION ALL
--   SELECT 'storage_cell',                COUNT(*) FROM storage_cell   UNION ALL
--   SELECT 'category',                    COUNT(*) FROM category       UNION ALL
--   SELECT 'product',                     COUNT(*) FROM product        UNION ALL
--   SELECT 'batch',                       COUNT(*) FROM batch          UNION ALL
--   SELECT 'stock',                       COUNT(*) FROM stock          UNION ALL
--   SELECT 'counterparty',                COUNT(*) FROM counterparty   UNION ALL
--   SELECT 'document',                    COUNT(*) FROM document       UNION ALL
--   SELECT 'document_detail',             COUNT(*) FROM document_detail UNION ALL
--   SELECT 'inventory',                   COUNT(*) FROM inventory      UNION ALL
--   SELECT 'inventory_line',              COUNT(*) FROM inventory_line UNION ALL
--   SELECT 'log',                         COUNT(*) FROM log
-- ) t GROUP BY table_name;
