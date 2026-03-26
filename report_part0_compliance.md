# PART 0 -- REQUIREMENTS COMPLIANCE CHECK

## Структура БД

| Вимога | Потрiбно | Фактично | Статус |
|--------|----------|----------|--------|
| Таблиць | 8-12 | 15 | УВАГА: потребує обгрунтування у звiтi |
| Полiв макс на таблицю | 10 | 10 (product, document, app_user) | так |
| Тригерiв/процедур | 3-5 | 7 тригерних функцiй + 3 процедури = 10 | УВАГА: потребує обгрунтування у звiтi |
| Iндексiв | 3-5 | 5 | так |
| Ролей | 3+ | 3 (admin, accountant, storekeeper) | так |
| Таблиць з зовн. даних | 3-5 | 2 (category, product) | УВАГА: потребує обгрунтування у звiтi |
| Записiв зовн. джерел | 1000+ | 1095 (95 category + 1000 product) | так |
| Бiзнес-процесiв | 2-3 | 3 | так |
| Додаткова функцiя | 1 | 2 (аудит-лог + CSV-експорт) | так (з надлишком) |

### Обгрунтування перевищення 12 таблиць

15 таблиць замiсть 8-12. Обгрунтування для кожної додаткової:

- **refresh_token** -- необхiдна для безпечної ротацiї JWT-токенiв. Зберiгає хеш токена оновлення, термiн дiї та статус вiдкликання. Без неї неможливо реалiзувати механiзм автоматичного оновлення сесiї та примусового виходу.
- **log** -- необхiдна для реалiзацiї додаткової функцiї "Протокол дiй користувачiв". Зберiгає JSONB-деталi кожної операцiї INSERT/UPDATE/DELETE на 8 таблицях.
- **inventory_line** -- необхiдна як деталiзацiя iнвентаризацiї. Аналогiчно до document_detail для document: зберiгає рядки iнвентаризацiї з expected_qty, actual_qty та автоматично обчислюваним discrepancy.

### Кiлькiсть полiв по таблицях

| Таблиця | Полiв | Список полiв (якщо >= 9) |
|---------|-------|--------------------------|
| role | 3 | |
| app_user | 10 | id, username, password, full_name, email, role_id, is_deleted, created_at, is_system, phone |
| refresh_token | 7 | |
| warehouse | 6 | |
| storage_cell | 4 (+UNIQUE) | |
| category | 3 | |
| product | 10 | id, name, sku, barcode, unit, unit_volume, min_stock_level, category_id, description, is_deleted |
| batch | 6 | |
| stock | 4 (composite PK) | |
| counterparty | 9 | id, name, type, contact_person, phone, email, address, is_deleted, updated_at |
| document | 10 | id, type, status, date_created, closed_at, warehouse_src_id, warehouse_dst_id, counterparty_id, user_id, notes |
| document_detail | 7 | |
| inventory | 7 | |
| inventory_line | 7 (incl. GENERATED) | |
| log | 8 | |

Жодна таблиця не перевищує лiмiт 10 полiв.

### Тригери та процедури для звiту (5 найважливiших)

1. **fn_update_stock** / trg_update_stock -- ДЛЯ ЗВIТУ
2. **fn_audit_log** / trg_audit_log_* -- ДЛЯ ЗВIТУ
3. **sp_create_document** -- ДЛЯ ЗВIТУ
4. **sp_start_inventory** -- ДЛЯ ЗВIТУ
5. **sp_adjust_stock_from_inventory** -- ДЛЯ ЗВIТУ

## Системнi вимоги

| Вимога | Статус |
|--------|--------|
| 3-рiвнева архiтектура (PostgreSQL / ASP.NET Core / React) | так |
| Бiзнес-логiка на серверi (тригери + процедури) | так |
| JWT-аутентифiкацiя з ролями | так |
| Транзакцiї (sp_create_document) | так |
| Глобальна обробка помилок (middleware) | так |
| Серверна пагiнацiя | так |
| Дашборд з метриками та навiгацiєю | так |
| Фiльтрацiя за датами (документи/iнвентаризацiї) | так |
| Аналiтичнi звiти з дiаграмами | так |
| CSV-експорт | так |
| Аудит-лог (додаткова функцiя 1) | так |
| Аналiтичнi звiти з CSV (додаткова функцiя 2) | так |
