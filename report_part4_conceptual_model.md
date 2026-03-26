# PART 4 -- КОНЦЕПТУАЛЬНА МОДЕЛЬ

## 4.1 Опис сутностей

| Таблиця | Українська назва | Тип | Призначення | Ключовi атрибути |
|---------|-----------------|-----|-------------|-----------------|
| role | Роль | довiдник | Зберiгає ролi користувачiв для рольового розмежування доступу | id, name, description |
| app_user | Користувач | службова | Облiковi записи з хешованим паролем (BCrypt). Назва app_user замiсть user через зарезервоване слово PostgreSQL | id, username, password, full_name, role_id |
| refresh_token | Токен оновлення | службова | Зберiгає SHA256-хеш токена оновлення для безпечної ротацiї JWT-сесiй та можливостi примусового виходу | id, user_id, token_hash, expires_at, is_revoked |
| warehouse | Склад | довiдник | Фiзична складська локацiя у мережi. Мiсткiсть обчислюється динамiчно як сума max_capacity комiрок | id, name, address, city, manager_id |
| storage_cell | Комiрка зберiгання | довiдник | Окреме мiсце зберiгання з обмеженням obj'ему. UNIQUE(warehouse_id, name) запобiгає дублюванню | id, warehouse_id, name, max_capacity |
| category | Категорiя | довiдник | Класифiкацiя товарiв. Завантажується автоматично з USDA API або з fallback CSV | id, name, description |
| product | Товар | довiдник | Товарна позицiя з унiкальними SKU та barcode. Soft delete для збереження iсторичних посилань | id, name, sku, unit, unit_volume, category_id |
| batch | Партiя товару | транзакцiйна | Партiя одного товару з власною цiною та термiном придатностi. Незмiнна пiсля створення | id, product_id, purchase_price, expiry_date |
| stock | Запас | транзакцiйна | Поточний залишок конкретної партiї в конкретнiй комiрцi. Композитний PK (batch_id, cell_id) замiсть сурогатного id | batch_id, cell_id, quantity, updated_at |
| counterparty | Контрагент | довiдник | Постачальник або покупець. Тип визначається ENUM counterparty_type | id, name, type, contact_person |
| document | Складський документ | транзакцiйна | Заголовок складської операцiї з типом та статусною моделлю. closed_at замiнює окремi completed_at/cancelled_at | id, type, status, date_created, user_id |
| document_detail | Рядок документа | транзакцiйна | Деталiзацiя операцiї: яку партiю, з якої комiрки, в яку, скiльки, за якою цiною | id, document_id, batch_id, quantity, price_per_unit |
| inventory | Iнвентаризацiя | транзакцiйна | Сесiя iнвентаризацiї складу. Пiдтримує часткову iнвентаризацiю за комiрками або категорiями | id, warehouse_id, status, user_id |
| inventory_line | Рядок iнвентаризацiї | транзакцiйна | Порiвняння облiкового та фактичного залишку. discrepancy -- GENERATED ALWAYS STORED стовпець | id, inventory_id, batch_id, expected_qty, actual_qty |
| log | Журнал аудиту | журнальна | Автоматичний запис INSERT/UPDATE/DELETE подiй на 8 таблицях. Деталi зберiгаються як JSONB {old, new} | id, action_type, table_name, record_id, details |

### Обгрунтування назви app_user

Таблиця названа app_user замiсть user, оскiльки "user" є зарезервованим словом у PostgreSQL. Використання зарезервованого слова вимагало б постiйного екранування подвiйними лапками ("user"), що ускладнює SQL-запити та збiльшує ризик помилок.

### Обгрунтування композитного PK для stock

Таблиця stock використовує композитний первинний ключ (batch_id, cell_id) замiсть сурогатного id. Це гарантує, що одна партiя може мати лише один запис залишку в одній комiрцi. UPSERT (INSERT ON CONFLICT DO UPDATE) природно працює з цим ключем при прибуттi товару.

## 4.2 Зв'язки

| Entity A | Entity B | Тип | FK | ON DELETE | Опис |
|----------|----------|-----|-----|-----------|------|
| app_user | role | багато-до-одного | app_user.role_id -> role.id | RESTRICT | Кожен користувач має одну роль |
| refresh_token | app_user | багато-до-одного | refresh_token.user_id -> app_user.id | RESTRICT | Токени оновлення належать користувачу |
| warehouse | app_user | багато-до-одного | warehouse.manager_id -> app_user.id | - (nullable) | Склад може мати менеджера |
| storage_cell | warehouse | багато-до-одного | storage_cell.warehouse_id -> warehouse.id | RESTRICT | Комiрка належить складу |
| product | category | багато-до-одного | product.category_id -> category.id | RESTRICT | Товар належить категорiї |
| batch | product | багато-до-одного | batch.product_id -> product.id | RESTRICT | Партiя належить товару |
| stock | batch | багато-до-одного | stock.batch_id -> batch.id | RESTRICT | Залишок посилається на партiю |
| stock | storage_cell | багато-до-одного | stock.cell_id -> storage_cell.id | RESTRICT | Залишок знаходиться у комiрцi |
| document | warehouse (src) | багато-до-одного | document.warehouse_src_id -> warehouse.id | RESTRICT | Склад-джерело документа |
| document | warehouse (dst) | багато-до-одного | document.warehouse_dst_id -> warehouse.id | RESTRICT | Склад-призначення документа |
| document | counterparty | багато-до-одного | document.counterparty_id -> counterparty.id | RESTRICT | Контрагент документа |
| document | app_user | багато-до-одного | document.user_id -> app_user.id | RESTRICT | Автор документа |
| document_detail | document | багато-до-одного | document_detail.document_id -> document.id | CASCADE | Рядки видаляються разом з документом |
| document_detail | batch | багато-до-одного | document_detail.batch_id -> batch.id | RESTRICT | Рядок посилається на партiю |
| document_detail | storage_cell (src) | багато-до-одного | document_detail.cell_src_id -> storage_cell.id | - (nullable) | Комiрка-джерело |
| document_detail | storage_cell (dst) | багато-до-одного | document_detail.cell_dst_id -> storage_cell.id | - (nullable) | Комiрка-призначення |
| inventory | warehouse | багато-до-одного | inventory.warehouse_id -> warehouse.id | RESTRICT | Iнвентаризацiя проводиться на складi |
| inventory | app_user | багато-до-одного | inventory.user_id -> app_user.id | - | Автор iнвентаризацiї |
| inventory_line | inventory | багато-до-одного | inventory_line.inventory_id -> inventory.id | CASCADE | Рядки видаляються разом з iнвентаризацiєю |
| inventory_line | batch | багато-до-одного | inventory_line.batch_id -> batch.id | RESTRICT | Рядок посилається на партiю |
| inventory_line | storage_cell | багато-до-одного | inventory_line.cell_id -> storage_cell.id | RESTRICT | Рядок посилається на комiрку |
| log | app_user | багато-до-одного | log.user_id -> app_user.id | - (nullable) | Автор дiї (NULL для тригерних подiй) |

## 4.3 ER-дiаграма (Mermaid)

```mermaid
erDiagram
    role {
        SERIAL id PK
        VARCHAR50 name "UNIQUE NOT NULL"
        VARCHAR200 description
    }
    app_user {
        SERIAL id PK
        VARCHAR50 username "UNIQUE NOT NULL"
        VARCHAR255 password "NOT NULL"
        VARCHAR100 full_name "NOT NULL"
        VARCHAR100 email "UNIQUE NOT NULL"
        INT role_id FK
        BOOLEAN is_deleted "DEFAULT FALSE"
        TIMESTAMP created_at "DEFAULT NOW()"
        BOOLEAN is_system "DEFAULT FALSE"
        VARCHAR20 phone
    }
    refresh_token {
        SERIAL id PK
        INT user_id FK
        VARCHAR512 token_hash "NOT NULL"
        TIMESTAMP expires_at "NOT NULL"
        BOOLEAN is_revoked "DEFAULT FALSE"
        VARCHAR200 device_info
        TIMESTAMP created_at "DEFAULT NOW()"
    }
    warehouse {
        SERIAL id PK
        VARCHAR100 name "NOT NULL"
        VARCHAR200 address "NOT NULL"
        VARCHAR100 city "NOT NULL"
        INT manager_id FK
        BOOLEAN is_deleted "DEFAULT FALSE"
    }
    storage_cell {
        SERIAL id PK
        INT warehouse_id FK
        VARCHAR50 name "NOT NULL"
        DECIMAL10_3 max_capacity "CHECK > 0"
    }
    category {
        SERIAL id PK
        VARCHAR100 name "UNIQUE NOT NULL"
        VARCHAR200 description
    }
    product {
        SERIAL id PK
        VARCHAR150 name "NOT NULL"
        VARCHAR50 sku "UNIQUE NOT NULL"
        VARCHAR50 barcode "UNIQUE"
        product_unit unit "NOT NULL"
        DECIMAL10_4 unit_volume "CHECK > 0"
        DECIMAL10_3 min_stock_level "DEFAULT 0"
        INT category_id FK
        VARCHAR300 description
        BOOLEAN is_deleted "DEFAULT FALSE"
    }
    batch {
        SERIAL id PK
        INT product_id FK
        DECIMAL10_2 purchase_price "CHECK >= 0"
        DATE manufacture_date
        DATE expiry_date
        DECIMAL12_3 reserved_quantity "DEFAULT 0"
        TIMESTAMP created_at "DEFAULT NOW()"
    }
    stock {
        INT batch_id PK_FK
        INT cell_id PK_FK
        DECIMAL10_3 quantity "CHECK >= 0"
        TIMESTAMP updated_at "DEFAULT NOW()"
    }
    counterparty {
        SERIAL id PK
        VARCHAR150 name "NOT NULL"
        counterparty_type type "NOT NULL"
        VARCHAR100 contact_person
        VARCHAR20 phone
        VARCHAR100 email
        VARCHAR200 address
        BOOLEAN is_deleted "DEFAULT FALSE"
        TIMESTAMP updated_at "DEFAULT NOW()"
    }
    document {
        SERIAL id PK
        document_type type "NOT NULL"
        document_status status "DEFAULT draft"
        TIMESTAMP date_created "DEFAULT NOW()"
        TIMESTAMP closed_at
        INT warehouse_src_id FK
        INT warehouse_dst_id FK
        INT counterparty_id FK
        INT user_id FK
        VARCHAR300 notes
    }
    document_detail {
        SERIAL id PK
        INT document_id FK
        INT batch_id FK
        INT cell_src_id FK
        INT cell_dst_id FK
        DECIMAL10_3 quantity "CHECK > 0"
        DECIMAL10_2 price_per_unit "CHECK > 0"
    }
    inventory {
        SERIAL id PK
        INT warehouse_id FK
        TIMESTAMP date_started "NOT NULL"
        TIMESTAMP date_completed
        inventory_status status "DEFAULT in_progress"
        INT user_id FK
        VARCHAR300 notes
    }
    inventory_line {
        SERIAL id PK
        INT inventory_id FK
        INT batch_id FK
        INT cell_id FK
        DECIMAL10_3 expected_qty "NOT NULL"
        DECIMAL10_3 actual_qty
        DECIMAL10_3 discrepancy "GENERATED"
    }
    log {
        SERIAL id PK
        INT user_id FK
        action_type action_type "NOT NULL"
        VARCHAR50 table_name "NOT NULL"
        VARCHAR100 record_id "NOT NULL"
        TIMESTAMP action_time "DEFAULT NOW()"
        JSONB details
        VARCHAR45 ip_address
    }

    role ||--o{ app_user : "has"
    app_user ||--o{ refresh_token : "owns"
    app_user ||--o{ warehouse : "manages"
    warehouse ||--o{ storage_cell : "contains"
    category ||--o{ product : "classifies"
    product ||--o{ batch : "has"
    batch ||--o{ stock : "stored in"
    storage_cell ||--o{ stock : "holds"
    warehouse ||--o{ document : "source"
    warehouse ||--o{ document : "destination"
    counterparty ||--o{ document : "party"
    app_user ||--o{ document : "creates"
    document ||--o{ document_detail : "contains"
    batch ||--o{ document_detail : "referenced"
    storage_cell ||--o{ document_detail : "src cell"
    storage_cell ||--o{ document_detail : "dst cell"
    warehouse ||--o{ inventory : "inspected"
    app_user ||--o{ inventory : "conducts"
    inventory ||--o{ inventory_line : "contains"
    batch ||--o{ inventory_line : "verified"
    storage_cell ||--o{ inventory_line : "checked"
    app_user ||--o{ log : "performed"
```

## 4.4 Нормалiзацiя

**1НФ:** Усi значення атомарнi. Немає повторюваних груп. Поле details у таблицi log зберiгає JSONB, проте це обгрунтовано: дiї зберiгаються як повний знiмок стану рядка до/пiсля змiни, що не пiддається декомпозицiї без втрати iсторичного контексту.

**2НФ:** Немає часткових залежностей. Для таблицi stock з композитним PK (batch_id, cell_id): атрибути quantity та updated_at повнiстю залежать вiд обох компонентiв ключа (кiлькiсть конкретної партiї в конкретнiй комiрцi).

**3НФ:** Немає транзитивних залежностей. Усi неключовi атрибути залежать безпосередньо вiд первинного ключа своєї таблицi. Наприклад, у document атрибут counterparty_id є зовнiшнiм ключем, а не транзитивною залежнiстю.

Обгрунтованi виключення: незначне порушення 3НФ у document_detail, де price_per_unit може дублювати batch.purchase_price. Це обгрунтовано тим, що цiна продажу може вiдрiзнятися вiд цiни закупки, тому price_per_unit є незалежним атрибутом.
