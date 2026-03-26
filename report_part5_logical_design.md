# PART 5 -- ЛОГIЧНЕ ПРОЕКТУВАННЯ БД

## 5.1 Домени даних

| Тип даних | Де використовується | Обгрунтування |
|-----------|---------------------|---------------|
| SERIAL (INT) | PK усiх таблиць крiм stock | Автоiнкрементний лiчильник для сурогатних ключiв |
| VARCHAR(N) | name, username, email, address, notes | Обмеження довжини вiдповiдно до бiзнес-потреб |
| DECIMAL(10,2) | purchase_price, price_per_unit | Грошовi суми з точнiстю до копiйок |
| DECIMAL(10,3) | quantity, min_stock_level, max_capacity, expected_qty, actual_qty | Кiлькiсть з точнiстю до 0.001 (грами, мiлiлiтри) |
| DECIMAL(10,4) | unit_volume | Об'єм одиницi товару в куб. метрах з пiдвищеною точнiстю |
| DECIMAL(12,3) | reserved_quantity | Збiльшена розряднiсть для акумульованих резервiв |
| BOOLEAN | is_deleted, is_revoked, is_system | Прапорцi стану: soft delete, вiдкликання токенiв |
| TIMESTAMP | created_at, updated_at, action_time, date_started, expires_at | Часовi вiдмiтки подiй без часового поясу |
| DATE | manufacture_date, expiry_date | Дати без часу для термiнiв придатностi |
| JSONB | log.details | Структурованi деталi аудиту {old, new} з iндексацiєю |
| ENUM user_role | role.name seed | admin, accountant, storekeeper |
| ENUM counterparty_type | counterparty.type | supplier, customer |
| ENUM document_type | document.type | inbound, outbound, transfer, write_off |
| ENUM document_status | document.status | draft, completed, cancelled |
| ENUM inventory_status | inventory.status | in_progress, completed, cancelled |
| ENUM action_type | log.action_type | INSERT, UPDATE, DELETE |
| ENUM product_unit | product.unit | pcs, kg, l, m, pack, m3 |

## 5.2 Повнi визначення таблиць

### role -- Роль

| Поле | Тип | NOT NULL | DEFAULT | PK/FK | Обмеження | Призначення |
|------|-----|----------|---------|-------|-----------|-------------|
| id | SERIAL | так | auto | PK | | Iдентифiкатор |
| name | VARCHAR(50) | так | | | UNIQUE | Назва ролi |
| description | VARCHAR(200) | нi | | | | Опис ролi |

### app_user -- Користувач

| Поле | Тип | NOT NULL | DEFAULT | PK/FK | Обмеження | Призначення |
|------|-----|----------|---------|-------|-----------|-------------|
| id | SERIAL | так | auto | PK | | Iдентифiкатор |
| username | VARCHAR(50) | так | | | UNIQUE | Логiн |
| password | VARCHAR(255) | так | | | | BCrypt-хеш пароля |
| full_name | VARCHAR(100) | так | | | | ПIБ |
| email | VARCHAR(100) | так | | | UNIQUE | Електронна пошта |
| role_id | INT | так | | FK->role.id | ON DELETE RESTRICT | Роль |
| is_deleted | BOOLEAN | так | FALSE | | | Soft delete |
| created_at | TIMESTAMP | так | NOW() | | | Дата створення |
| is_system | BOOLEAN | так | FALSE | | | Системний користувач |
| phone | VARCHAR(20) | нi | | | | Телефон |

### refresh_token -- Токен оновлення

| Поле | Тип | NOT NULL | DEFAULT | PK/FK | Обмеження | Призначення |
|------|-----|----------|---------|-------|-----------|-------------|
| id | SERIAL | так | auto | PK | | Iдентифiкатор |
| user_id | INT | так | | FK->app_user.id | ON DELETE RESTRICT | Власник токена |
| token_hash | VARCHAR(512) | так | | | | SHA256-хеш |
| expires_at | TIMESTAMP | так | | | | Термiн дiї |
| is_revoked | BOOLEAN | так | FALSE | | | Статус вiдкликання |
| device_info | VARCHAR(200) | нi | | | | User-Agent |
| created_at | TIMESTAMP | так | NOW() | | | Дата створення |

### warehouse -- Склад / storage_cell -- Комiрка / category -- Категорiя

(Визначення вiдповiдають 01_schema.sql, рядки 59-86)

### product -- Товар (10 полiв)

| Поле | Тип | NOT NULL | DEFAULT | PK/FK | Обмеження |
|------|-----|----------|---------|-------|-----------|
| id | SERIAL | так | auto | PK | |
| name | VARCHAR(150) | так | | | |
| sku | VARCHAR(50) | так | | | UNIQUE |
| barcode | VARCHAR(50) | нi | | | UNIQUE |
| unit | product_unit | так | | | |
| unit_volume | DECIMAL(10,4) | так | | | CHECK > 0 |
| min_stock_level | DECIMAL(10,3) | так | 0 | | |
| category_id | INT | так | | FK->category.id | ON DELETE RESTRICT |
| description | VARCHAR(300) | нi | | | |
| is_deleted | BOOLEAN | так | FALSE | | |

### stock -- Запас (композитний PK)

| Поле | Тип | NOT NULL | DEFAULT | PK/FK | Обмеження |
|------|-----|----------|---------|-------|-----------|
| batch_id | INT | так | | PK, FK->batch.id | ON DELETE RESTRICT |
| cell_id | INT | так | | PK, FK->storage_cell.id | ON DELETE RESTRICT |
| quantity | DECIMAL(10,3) | так | | | CHECK >= 0 |
| updated_at | TIMESTAMP | так | NOW() | | |

### document -- Складський документ (10 полiв)

| Поле | Тип | NOT NULL | DEFAULT | PK/FK | Обмеження |
|------|-----|----------|---------|-------|-----------|
| id | SERIAL | так | auto | PK | |
| type | document_type | так | | | |
| status | document_status | так | 'draft' | | |
| date_created | TIMESTAMP | так | NOW() | | |
| closed_at | TIMESTAMP | нi | | | |
| warehouse_src_id | INT | нi | | FK->warehouse.id | ON DELETE RESTRICT |
| warehouse_dst_id | INT | нi | | FK->warehouse.id | ON DELETE RESTRICT |
| counterparty_id | INT | нi | | FK->counterparty.id | ON DELETE RESTRICT |
| user_id | INT | так | | FK->app_user.id | ON DELETE RESTRICT |
| notes | VARCHAR(300) | нi | | | |

### inventory_line -- Рядок iнвентаризацiї

| Поле | Тип | NOT NULL | DEFAULT | PK/FK | Обмеження |
|------|-----|----------|---------|-------|-----------|
| id | SERIAL | так | auto | PK | |
| inventory_id | INT | так | | FK->inventory.id | ON DELETE CASCADE |
| batch_id | INT | так | | FK->batch.id | ON DELETE RESTRICT |
| cell_id | INT | так | | FK->storage_cell.id | ON DELETE RESTRICT |
| expected_qty | DECIMAL(10,3) | так | | | |
| actual_qty | DECIMAL(10,3) | нi | | | |
| discrepancy | DECIMAL(10,3) | нi | | | GENERATED ALWAYS AS (actual_qty - expected_qty) STORED |

## 5.3 Типи ENUM

| Назва | Значення | Таблиця.поле | Мета |
|-------|----------|-------------|------|
| user_role | admin, accountant, storekeeper | role.name (seed) | Визначення ролi для RBAC |
| counterparty_type | supplier, customer | counterparty.type | Розрiзнення постачальникiв та покупцiв |
| document_type | inbound, outbound, transfer, write_off | document.type | Тип складської операцiї |
| document_status | draft, completed, cancelled | document.status | Стан життєвого циклу документа |
| inventory_status | in_progress, completed, cancelled | inventory.status | Стан iнвентаризацiї |
| action_type | INSERT, UPDATE, DELETE | log.action_type | Тип операцiї в аудит-логу |
| product_unit | pcs, kg, l, m, pack, m3 | product.unit | Одиниця вимiру товару |

## 5.4 Обмеження

| Таблиця | Тип | Визначення | Мета |
|---------|-----|------------|------|
| product | CHECK | unit_volume > 0 | Об'єм має бути додатнiм |
| product | CHECK | purchase_price >= 0 | Цiна не може бути вiд'ємною |
| stock | CHECK | quantity >= 0 | Залишок не може бути вiд'ємним |
| document_detail | CHECK | quantity > 0 | Кiлькiсть у рядку має бути додатньою |
| document_detail | CHECK | price_per_unit > 0 | Цiна за одиницю має бути додатньою |
| storage_cell | CHECK | max_capacity > 0 | Мiсткiсть комiрки має бути додатньою |
| storage_cell | UNIQUE | (warehouse_id, name) | Назва комiрки унiкальна в межах складу |
| app_user | UNIQUE | username, email | Унiкальнiсть логiна та пошти |
| product | UNIQUE | sku, barcode | Унiкальнiсть артикулу та штрих-коду |
| category | UNIQUE | name | Унiкальнiсть назви категорiї |
| document_detail | ON DELETE CASCADE | document_id -> document | Рядки видаляються з документом |
| inventory_line | ON DELETE CASCADE | inventory_id -> inventory | Рядки видаляються з iнвентаризацiєю |

## 5.5 Ключi

| Таблиця | Ключ | Тип | Посилається на | ON DELETE |
|---------|------|-----|----------------|-----------|
| stock | (batch_id, cell_id) | Composite PK + FK | batch.id, storage_cell.id | RESTRICT |
| app_user | role_id | FK | role.id | RESTRICT |
| refresh_token | user_id | FK | app_user.id | RESTRICT |
| warehouse | manager_id | FK | app_user.id | - |
| storage_cell | warehouse_id | FK | warehouse.id | RESTRICT |
| product | category_id | FK | category.id | RESTRICT |
| batch | product_id | FK | product.id | RESTRICT |
| counterparty | - | - | - | - |
| document | warehouse_src_id, warehouse_dst_id | FK | warehouse.id | RESTRICT |
| document | counterparty_id | FK | counterparty.id | RESTRICT |
| document | user_id | FK | app_user.id | RESTRICT |
| document_detail | document_id | FK | document.id | CASCADE |
| document_detail | batch_id | FK | batch.id | RESTRICT |
| inventory | warehouse_id | FK | warehouse.id | RESTRICT |
| inventory_line | inventory_id | FK | inventory.id | CASCADE |
