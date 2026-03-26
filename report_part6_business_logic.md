# PART 6 -- БIЗНЕС-ЛОГIКА

## 6.1 Тригери

### 1. fn_update_stock / trg_update_stock -- ДЛЯ ЗВIТУ

- **Назва функцiї:** fn_update_stock()
- **Назва тригера:** trg_update_stock
- **Таблиця + подiя:** document, BEFORE UPDATE OF status
- **Умова WHEN:** немає (перевiрка всерединi тiла функцiї)
- **Що перевiряє:** При переходi статусу draft->completed перевiряє наявнiсть залишку для outbound/transfer/write_off (SELECT FOR UPDATE для запобiгання конкурентних змiн) та вiльний об'єм комiрки для inbound/transfer (через подання v_cell_load). При скасуваннi завершеного документа виконує зворотнi операцiї.
- **Що змiнює:** Таблиця stock (INSERT/UPDATE/DELETE залежно вiд типу документа). Встановлює NEW.closed_at = NOW() безпосередньо на рядку (BEFORE trigger), що уникає повторного спрацювання аудит-тригера.
- **Опис:** Центральний тригер системи, що забезпечує цiлiснiсть складського облiку. Для inbound виконує UPSERT (INSERT ON CONFLICT DO UPDATE), для outbound/write_off зменшує або видаляє залишок, для transfer виконує обидвi операцiї. Використовує блокування рядкiв (SELECT FOR UPDATE) для захисту вiд конкурентних операцiй. Пiдтримує скасування завершених документiв шляхом зворотних операцiй над залишками.

### 2. fn_complete_inventory / trg_complete_inventory

- **Назва функцiї:** fn_complete_inventory()
- **Назва тригера:** trg_complete_inventory
- **Таблиця + подiя:** inventory, AFTER UPDATE OF status
- **Що перевiряє:** NEW.status = 'completed' AND OLD.status <> 'completed'
- **Що змiнює:** inventory.date_completed = NOW()
- **Опис:** Автоматично встановлює часову мiтку завершення iнвентаризацiї при змiнi статусу на completed. Простий допомiжний тригер для забезпечення коректного облiку часу завершення процесу.

### 3. fn_audit_log / trg_audit_log_* -- ДЛЯ ЗВIТУ

- **Назва функцiї:** fn_audit_log()
- **Назва тригерiв:** trg_audit_log_document, trg_audit_log_document_detail, trg_audit_log_inventory, trg_audit_log_inventory_line, trg_audit_log_stock, trg_audit_log_product, trg_audit_log_batch, trg_audit_log_user
- **Таблицi + подiя:** 8 таблиць, AFTER INSERT OR UPDATE OR DELETE
- **Що змiнює:** INSERT у таблицю log
- **Опис:** Унiверсальна функцiя аудиту, що записує кожну змiну даних у журнал. Зберiгає повний знiмок рядка до (old) та пiсля (new) змiни як JSONB. Для таблицi stock з композитним ключем формує record_id як "batch_id-cell_id". Зчитує iдентифiкатор користувача та IP-адресу з сесiйних змiнних PostgreSQL (SET LOCAL app.current_user_id, app.current_ip).

### 4. fn_auto_updated_at / trg_auto_updated_at_*

- **Назва функцiї:** fn_auto_updated_at()
- **Назва тригерiв:** trg_auto_updated_at_counterparty, trg_auto_updated_at_stock
- **Таблицi + подiя:** counterparty, stock -- BEFORE UPDATE
- **Що змiнює:** NEW.updated_at = NOW()
- **Опис:** Автоматично оновлює часову мiтку updated_at при кожнiй модифiкацiї запису. Застосовується лише до таблиць, що мають поле updated_at.

### 5. fn_check_cell_capacity / trg_check_cell_capacity -- ДЛЯ ЗВIТУ

- **Назва функцiї:** fn_check_cell_capacity()
- **Назва тригера:** trg_check_cell_capacity
- **Таблиця + подiя:** storage_cell, BEFORE UPDATE OF max_capacity
- **Що перевiряє:** Нова max_capacity >= поточне завантаження комiрки (через v_cell_load)
- **Опис:** Запобiгає зменшенню мiсткостi комiрки нижче поточного рiвня заповнення. Гарантує фiзичну консистентнiсть даних.

### 6. fn_check_cell_delete / trg_check_cell_delete

- **Назва функцiї:** fn_check_cell_delete()
- **Назва тригера:** trg_check_cell_delete
- **Таблиця + подiя:** storage_cell, BEFORE DELETE
- **Що перевiряє:** Вiдсутнiсть активних залишкiв у комiрцi (stock WHERE quantity > 0)
- **Опис:** Забороняє видалення комiрки, якщо в нiй є товар з додатнiм залишком.

### 7. fn_sync_reservation_detail + fn_sync_reservation_doc -- ДЛЯ ЗВIТУ

- **Назви функцiй:** fn_sync_reservation_detail(), fn_sync_reservation_doc()
- **Назви тригерiв:** trg_sync_reservation_detail (AFTER INSERT/UPDATE/DELETE ON document_detail), trg_sync_reservation_doc_upd (AFTER UPDATE OF status ON document), trg_sync_reservation_doc_del (BEFORE DELETE ON document)
- **Що змiнює:** batch.reserved_quantity
- **Опис:** Пiдтримує механiзм резервування товару для чернеток вихiдних та трансферних документiв. При додаваннi рядка до чернетки збiльшує reserved_quantity вiдповiдної партiї, при видаленнi -- зменшує. Перевiряє, що сума резервiв не перевищує фiзичний залишок. При змiнi статусу документа або його видаленнi звiльняє всi резерви.

## 6.2 Процедури

### sp_create_document -- ДЛЯ ЗВIТУ

- **Назва:** sp_create_document
- **Параметри:** p_type document_type, p_warehouse_src_id INT, p_warehouse_dst_id INT, p_counterparty_id INT, p_user_id INT, p_notes VARCHAR, p_details JSONB
- **Повертає:** INT (id створеного документа)
- **Транзакцiйнiсть:** так -- весь документ створюється атомарно, при помилцi валiдацiї RAISE EXCEPTION вiдкочує транзакцiю
- **Що робить:** Атомарно створює заголовок документа та всi рядки деталiзацiї. Виконує валiдацiю за типом: inbound потребує warehouse_dst_id та counterparty_id, outbound -- warehouse_src_id та counterparty_id, transfer -- обидва склади, write_off -- warehouse_src_id та notes. Перевiряє iснування кожного batch_id та cell_id. Для внутрiшнього переміщення перевiряє, що cell_src != cell_dst.
- **Звiдки викликається:** DocumentService.CreateAsync -> DocumentController.Create (POST /api/documents)

### sp_start_inventory -- ДЛЯ ЗВIТУ

- **Назва:** sp_start_inventory
- **Параметри:** p_warehouse_id INT, p_user_id INT, p_notes VARCHAR, p_cell_ids INT[] DEFAULT NULL, p_category_ids INT[] DEFAULT NULL, p_product_ids INT[] DEFAULT NULL
- **Повертає:** INT (id створеної iнвентаризацiї)
- **Транзакцiйнiсть:** так
- **Що робить:** Створює сесiю iнвентаризацiї та заповнює рядки (inventory_line) з поточних залишкiв (stock). Кожен рядок отримує expected_qty = stock.quantity. Пiдтримує часткову iнвентаризацiю через необов'язковi фiльтри: p_cell_ids (конкретнi комiрки), p_category_ids (категорiї товарiв), p_product_ids (конкретнi товари). Фiльтри комбiнуються логiкою AND.
- **Звiдки викликається:** InventoryService.StartAsync -> InventoryController.Start (POST /api/inventories)

### sp_adjust_stock_from_inventory

- **Назва:** sp_adjust_stock_from_inventory
- **Параметри:** p_inventory_id INT
- **Повертає:** VOID
- **Транзакцiйнiсть:** так
- **Що робить:** Коригує залишки на основi результатiв iнвентаризацiї. Для кожного рядка inventory_line з discrepancy != 0 оновлює stock.quantity = actual_qty. Кожне коригування додатково записується в таблицю log з позначкою source = 'inventory_adjustment'.
- **Звiдки викликається:** InventoryService.CompleteAsync -> InventoryController.Complete (PATCH /api/inventories/{id}/complete)

## 6.3 Подання (Views)

### v_cell_load

- **Поля:** cell_id, warehouse_id, cell_name, max_capacity, current_load, free_capacity
- **Джерела:** storage_cell LEFT JOIN stock LEFT JOIN batch LEFT JOIN product
- **Що обчислює:** Поточне об'ємне завантаження кожної комiрки як SUM(stock.quantity * product.unit_volume). Вiльна мiсткiсть обчислюється як max_capacity - current_load. LEFT JOIN забезпечує вiдображення порожнiх комiрок з current_load = 0.
- **Де в UI:** Сторiнка деталей складу (WarehouseDetailPage), тригер trg_update_stock, звiт завантаженостi комiрок

### v_product_stock

- **Поля:** product_id, product_name, sku, unit, min_stock_level, warehouse_id, warehouse_name, total_quantity, is_low_stock, is_expired
- **Джерела:** stock JOIN batch JOIN product JOIN storage_cell JOIN warehouse
- **Що обчислює:** Агреговану кiлькiсть залишку кожного товару на кожному складi. Прапорець is_low_stock встановлюється, коли total_quantity <= min_stock_level. Прапорець is_expired перевiряє наявнiсть прострочених партiй з додатнiм залишком. Автоматично виключає видаленi товари (is_deleted = FALSE).
- **Де в UI:** Дашборд (вiджет низького запасу), сторiнка залишкiв, звiти

### v_cell_content

- **Поля:** cell_id, product_id, product_name, batch_id, quantity, total_volume
- **Джерела:** stock JOIN batch JOIN product
- **Що обчислює:** Детальний вмiст кожної комiрки: якi товари та партiї зберiгаються, їхня кiлькiсть та загальний об'єм (quantity * unit_volume).
- **Де в UI:** Сторiнка iнвентаризацiї складу, карта комiрок

## 6.4 Iндекси (5 для звiту)

| N | Назва | Таблиця | Поля | Тип | Типовий запит |
|---|-------|---------|------|-----|---------------|
| 1 | idx_document_filter | document | date_created, type, status | Composite B-tree | Фiльтрацiя списку документiв за перiодом, типом та статусом одночасно |
| 2 | idx_document_detail_doc | document_detail | document_id | B-tree | Завантаження рядкiв деталiзацiї при вiдкриттi документа (JOIN parent->child) |
| 3 | idx_stock_cell | stock | cell_id | B-tree | Подання v_cell_load: JOIN stock з storage_cell для обчислення завантаженостi |
| 4 | idx_batch_product | batch | product_id | B-tree | Подання v_product_stock: JOIN batch з product для агрегацiї залишкiв за товаром |
| 5 | idx_batch_expiry | batch | expiry_date | Partial B-tree (WHERE expiry_date IS NOT NULL) | Дашборд: вiджет партiй з наближенням термiну придатностi. Iндексує лише рядки з датою закiнчення |
