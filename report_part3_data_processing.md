# PART 3 -- ВИМОГИ ДО ОБРОБКИ ДАНИХ

## 3.1 Оцiнка обсягу даних

### Довiдниковi таблицi

| Таблиця | Тип | Обсяг зараз | Приріст/рiк | Частота оновлення |
|---------|-----|-------------|-------------|-------------------|
| role | довiдник | 3 | 0 | нiколи |
| warehouse | довiдник | 5 | 1-2 | рiдко (щомiсяця) |
| category | довiдник | 95 | 10-20 | рiдко |
| product | довiдник | 1000 | 200-500 | помiрно (щотижня) |
| counterparty | довiдник | 50 | 20-50 | помiрно |
| storage_cell | довiдник | 50 | 10-30 | рiдко |

### Транзакцiйнi таблицi

| Таблиця | Тип | Обсяг зараз | Приріст/рiк | Частота оновлення |
|---------|-----|-------------|-------------|-------------------|
| document | транзакцiйна | 78 | 2000-5000 | щоденно |
| document_detail | транзакцiйна | 210 | 5000-15000 | щоденно |
| batch | транзакцiйна | 104 | 1000-3000 | щоденно |
| stock | транзакцiйна | 111 | динамiчна (UPSERT/DELETE) | щоденно |
| inventory | транзакцiйна | 3 | 50-100 | щотижня |
| inventory_line | транзакцiйна | 64 | 2000-5000 | щотижня |

### Журнальнi/службовi таблицi

| Таблиця | Тип | Обсяг зараз | Приріст/рiк | Частота оновлення |
|---------|-----|-------------|-------------|-------------------|
| log | журнальна | 1017 | 50000-100000 | щоденно (автоматично) |
| refresh_token | службова | 3 | динамiчна (ротацiя) | при кожному входi |
| app_user | службова | 8 | 5-10 | рiдко |

## 3.2 Критичнi запити

**1. Поточнi залишки** -- найбiльш частий запит у системi. Виконує JOIN чотирьох таблиць: stock -> batch -> product та stock -> storage_cell. Додатково фiльтрує за warehouse_id через storage_cell.warehouse_id. Використовує iндекс idx_stock_cell для з'єднання stock з storage_cell та idx_batch_product для з'єднання batch з product.

**2. Завантаженiсть комiрки** -- реалiзовано як подання v_cell_load. Обчислює current_load = SUM(stock.quantity * product.unit_volume) та free_capacity = max_capacity - current_load. Використовується тригером trg_update_stock для перевiрки вiльного об'єму при завершеннi документiв та на сторiнцi деталей складу для вiзуалiзацiї заповненостi.

**3. Аналiтика за датами** -- запит до document + document_detail з фiльтрацiєю за дiапазоном date_created. Використовує складений iндекс idx_document_filter(date_created, type, status) для ефективної фiльтрацiї документiв за типом, статусом та перiодом одночасно. Застосовується на сторiнках документiв та звiтiв "Iсторiя документiв".

## 3.3 Контроль доступу за ролями

### admin (Адмiнiстратор)

- **Може читати:** всi таблицi, всi сторiнки, журнал аудиту, всi звiти
- **Може змiнювати:** користувачi (CRUD), склади (CRUD), комiрки (CRUD), товари, категорiї, контрагенти, документи (всi типи), iнвентаризацiї, iнiцiалiзацiя даних
- **Заборонено:** немає обмежень

### accountant (Бухгалтер)

- **Може читати:** товари, категорiї, контрагенти, склади (всi), документи, звiти (всi), дашборд
- **Може змiнювати:** товари (CRUD), категорiї (CRUD), контрагенти (CRUD), документи (створення, редагування чернеток)
- **Заборонено:** управлiння користувачами, управлiння складами/комiрками, завершення/скасування документiв, iнвентаризацiї, журнал аудиту, адмiн-панель

### storekeeper (Комiрник)

- **Може читати:** товари, категорiї, контрагенти, склади (лише призначений), документи (лише свого складу), звiти (лише stock-summary), дашборд (обмежений)
- **Може змiнювати:** документи (створення/завершення/скасування для свого складу), iнвентаризацiї (для свого складу)
- **Заборонено:** управлiння користувачами, управлiння складами, CRUD товарiв, CRUD контрагентiв, журнал аудиту, адмiн-панель, звiти cell-utilization та document-history

## 3.4 Форми вводу та виводу

### Форми вводу

| Форма | Поля |
|-------|------|
| Вхiд до системи | username, password |
| Створення користувача | username, password, fullName, email, roleId |
| Створення складу | name, address, city, managerId |
| Створення комiрки | warehouseId, name, maxCapacity |
| Створення товару | name, sku, barcode, unit, unitVolume, minStockLevel, categoryId, description |
| Створення категорiї | name, description |
| Створення контрагента | name, type, contactPerson, phone, email, address |
| Створення документа | type, warehouseSrcId, warehouseDstId, counterpartyId, notes, details[] |
| Рядок документа (iснуючий) | batchId, cellSrcId, cellDstId, quantity, pricePerUnit |
| Рядок документа (inbound) | productId, purchasePrice, manufactureDate, expiryDate, cellDstId, quantity |
| Створення iнвентаризацiї | warehouseId, notes, cellIds[], categoryIds[] |
| Оновлення рядка iнвентаризацiї | actualQty |
| Створення партiї | productId, purchasePrice, manufactureDate, expiryDate |
| Змiна профiлю | fullName, email, phone |
| Змiна пароля | currentPassword, newPassword |

### Форми виводу

| Сторiнка/компонент | Стовпцi/данi |
|--------------------|--------------|
| Список товарiв (ProductsPage) | name, sku, barcode, unit, category, totalStock, isLowStock, дiї |
| Деталi товару | name, sku, barcode, unit, unitVolume, minStockLevel, category, batches[], stockByWarehouse |
| Список складiв (WarehousesPage) | name, city, address, manager, cellCount, totalLoad (картки) |
| Деталi складу | cells[] з capacity bars, stock table, cell-load chart |
| Список документiв (DocumentsPage) | id, type, status, dateCreated, warehouseSrc/Dst, counterparty, author, totalItems, totalAmount |
| Деталi документа | header info, detail lines (batch, cells, quantity, price), complete/cancel actions |
| Список iнвентаризацiй | id, warehouse, dateStarted, dateCompleted, status, author, totalLines, discrepancyCount |
| Деталi iнвентаризацiї | lines[] (product, batch, cell, expected_qty, actual_qty, discrepancy) |
| Дашборд | warehouseCount, productCount, todayDocuments, activeInventories, expiringBatches[], recentDocuments[], lowStockItems[] |
| Журнал аудиту (LogsPage) | user, actionType, tableName, recordId, actionTime, ipAddress, details (JSON diff) |
| Звiт залишкiв | product, category, warehouse, cell, batch, quantity, totalValue |
| Звiт завантаженостi | warehouse, cell, maxCapacity, currentLoad, freeCapacity, utilizationPercent |
| Звiт iсторiї документiв | date, type, status, warehouses, counterparty, product, quantity, amount |
| Контрагенти | name, type, contactPerson, phone, email, address |
| Категорiї | name, description, productCount |
