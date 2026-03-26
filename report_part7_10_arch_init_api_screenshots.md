# PART 7 -- АРХIТЕКТУРА СИСТЕМИ

## 7.1 Трирiвнева архiтектура

| Рiвень | Технологiя | Вiдповiдальнiсть |
|--------|-----------|-----------------|
| Данi (Data tier) | PostgreSQL 15, Docker контейнер wms_postgres | Зберiгання, цiлiснiсть (тригери, FK, CHECK), бiзнес-логiка на рiвнi БД (процедури, подання) |
| Логiка (Application tier) | ASP.NET Core (.NET 8), C# | REST API, автентифiкацiя (JWT), авторизацiя (RBAC), валiдацiя, ORM (Entity Framework Core) |
| Презентацiя (Presentation tier) | React 18, TypeScript, Vite | SPA, iнтерактивний iнтерфейс, Chart.js для графiкiв, Axios для HTTP |

## 7.2 Безпека

| Механiзм | Деталi |
|----------|--------|
| Аутентифiкацiя | JWT (HS256, 15 хв TTL) у httpOnly cookie |
| Оновлення сесiї | Refresh Token (256-bit random, SHA256 hash у БД, 7 днiв, одноразовий - ротацiя) |
| CSRF-захист | Double-submit cookie: XSRF-TOKEN cookie (httpOnly=false) + X-XSRF-TOKEN header |
| Хешування паролiв | BCrypt (work factor 12) |
| Авторизацiя | Ролi (admin, accountant, storekeeper) через [Authorize(Roles = "...")] атрибути |
| IP-логування | IpAddressMiddleware: SET LOCAL app.current_ip для аудит-тригера |

## 7.3 Middleware

| Порядок | Middleware | Призначення |
|---------|-----------|-------------|
| 1 | CORS | Дозвiл запитiв з localhost:5173 (dev) |
| 2 | Cookie Auth | Зчитування JWT з cookie access_token |
| 3 | CsrfValidationMiddleware | Перевiрка XSRF-TOKEN для мутацiйних запитiв |
| 4 | IpAddressMiddleware | SET LOCAL app.current_ip |
| 5 | JWT Authentication | Валiдацiя та розбiр JWT claims |
| 6 | Authorization | Перевiрка ролей |
| 7 | GlobalExceptionMiddleware | Перехоплення виключень, повернення JSON помилок |

## 7.4 Frontend-структура

| Сторiнка | Файл | Route | Призначення |
|----------|------|-------|-------------|
| Вхiд | LoginPage.tsx | /login | Форма аутентифiкацiї |
| Дашборд | DashboardPage.tsx | / | Зведення: кiлькiсть складiв, товарiв, документiв сьогоднi, активнi iнвентаризацiї, вiджети |
| Склади | WarehousesPage.tsx | /warehouses | Список складiв (картки) |
| Деталi складу | WarehouseDetailPage.tsx | /warehouses/:id | Комiрки, залишки, завантаженiсть (Chart.js) |
| Товари | ProductsPage.tsx | /products | Список товарiв з пошуком та фiльтрацiєю |
| Категорiї | CategoriesPage.tsx | /categories | CRUD категорiй |
| Контрагенти | CounterpartiesPage.tsx | /counterparties | Список постачальникiв та покупцiв |
| Документи | DocumentsPage.tsx | /documents | Список складських документiв |
| Деталi документа | DocumentDetailPage.tsx | /documents/:id | Перегляд заголовку та рядкiв |
| Редагування документа | DocumentEditPage.tsx | /documents/:id/edit | Редагування чернетки |
| Iнвентаризацiї | InventoryPage.tsx | /inventory | Список iнвентаризацiй |
| Деталi iнвентаризацiї | InventoryDetailPage.tsx | /inventory/:id | Введення фактичних залишкiв |
| Залишки | StockPage.tsx | /stock | Складськi залишки за комiрками |
| Звiти | ReportsPage.tsx | /reports | Аналiтичнi звiти з експортом CSV |
| Журнал | LogsPage.tsx | /logs | Аудит-лог (лише admin) |
| Адмiн | AdminPage.tsx | /admin | Управлiння користувачами, iнiцiалiзацiя даних |

---

# PART 8 -- IНIЦIАЛIЗАЦIЯ ДАНИХ

## 8.1 Зовнiшнє джерело

| Параметр | Значення |
|----------|---------|
| Джерело | USDA FoodData Central (U.S. Department of Agriculture, Agricultural Research Service) |
| URL | https://api.nal.usda.gov/fdc/v1/foods/search |
| Тип даних | Branded Foods |
| API-ключ | Зберiгається у appsettings.json (USDA_API_KEY), стандартна DEMO_KEY |
| Цiльова кiлькiсть | 1000 товарних позицiй |
| Фактична кiлькiсть | 1095 записiв (95 категорiй + 1000 товарiв) |
| Ключовi слова пошуку | Bacon, Pizza, Juice, Cheese, Snacks, Pasta, Coffee, Bread, Yogurt, Soup, Cereal, Sauce, Vegetables, Seafood, Sweets, Milk, Tea, Butter |
| Резервне джерело | Вбудований fallback.csv (Embedded Resource в WarehouseSystem.Infrastructure.dll) |
| Генерацiйний seed | 42 (Random(42) для вiдтворюваностi) |

## 8.2 Перетворення даних (ETL)

### Extract (Видобування)

Вiд USDA API отримуються поля: description, gtinUpc, brandedFoodCategory, packageWeight. Кожне ключове слово запитує до 5 сторiнок по 200 записiв. Retry при HTTP 429 (rate limit) з прогресивною затримкою (2с, 4с, 6с).

### Transform (Перетворення)

1. **Очищення назв (SanitizeDescription):** видалення дублiкатiв через кому, суфiксiв #N, нечитабельних символiв, скорочень (BACN->Bacon, SAUS->Sausage та iн.), обрiзка до 150 символiв, Title Case
2. **Очищення категорiй (SanitizeCategory):** видалення пiдкатегорiй пiсля "/", фолбек-класифiкацiя за ключовими словами (soda/drink->Beverages, meat/beef->Meat, chip/snack->Snacks)
3. **Генерацiя SKU:** "{PREFIX}-{00001}" де PREFIX = першi 3 лiтери назви категорiї, послiдовний лiчильник
4. **Очищення штрих-кодiв:** видалення нецифрових символiв, фолбек-генерацiя EAN-13 з префiксом "999"
5. **Конвертацiя одиниць:** LBR -> KG (множник 0.453), маппiнг за packageWeight та category (ml/l->L, kg/g->Kg, pack/box->Pack)
6. **Генерацiя об'єму:** unit_volume = random(1..200)/1000 = 0.001..0.200 куб.м
7. **MinStockLevel:** random(5..50)

### Load (Завантаження)

1. **Фаза 1 (LoadInitialDataAsync):** TRUNCATE CASCADE всiх таблиць, створення категорiй та товарiв
2. **Фаза 2 (GenerateDemoDataAsync):** генерацiя Users (8), Warehouses (5), Cells (50), Counterparties (50), Documents (78), Batches (104), Inventories (3)

## 8.3 Живi данi БД

| Таблиця | Кiлькiсть записiв |
|---------|-------------------|
| role | 3 |
| app_user | 8 |
| refresh_token | 3 |
| warehouse | 5 |
| storage_cell | 50 |
| category | 95 |
| product | 1000 |
| batch | 104 |
| stock | 111 |
| counterparty | 50 |
| document | 78 |
| document_detail | 210 |
| inventory | 3 |
| inventory_line | 64 |
| log | 1017 |
| **ВСЬОГО** | **1801** |

---

# PART 9 -- КАТАЛОГ API-ЕНДПОIНТIВ

## 9.1 Auth (AuthController)

| Метод | Шлях | Доступ | Опис |
|-------|------|--------|------|
| POST | /api/auth/register | admin | Реєстрацiя нового користувача |
| POST | /api/auth/login | анонiм | Вхiд, встановлення cookies |
| POST | /api/auth/logout | залогiнений | Вихiд, вiдкликання refresh token |
| POST | /api/auth/refresh | анонiм | Оновлення JWT та refresh token |
| GET | /api/auth/me | залогiнений | Поточний користувач |

## 9.2 Products (ProductController)

| Метод | Шлях | Доступ | Опис |
|-------|------|--------|------|
| GET | /api/products | залогiнений | Список товарiв (пагiнацiя, фiльтри) |
| GET | /api/products/{id} | залогiнений | Деталi товару |
| GET | /api/products/by-barcode/{barcode} | залогiнений | Пошук за штрих-кодом |
| GET | /api/products/{id}/batches | залогiнений | Партiї товару |
| GET | /api/products/{id}/details | залогiнений | Повна деталiзацiя |
| POST | /api/products | admin, accountant | Створення |
| PUT | /api/products/{id} | admin, accountant | Оновлення |
| DELETE | /api/products/{id} | admin, accountant | Soft delete |

## 9.3 Warehouses (WarehouseController)

| Метод | Шлях | Доступ | Опис |
|-------|------|--------|------|
| GET | /api/warehouses | залогiнений | Список складiв |
| GET | /api/warehouses/cities | залогiнений | Список мiст (фiльтр) |
| GET | /api/warehouses/storekeepers | залогiнений | Список комiрникiв |
| GET | /api/warehouses/{id} | залогiнений | Деталi складу |
| GET | /api/warehouses/{id}/stock | залогiнений | Залишки складу |
| GET | /api/warehouses/{id}/cell-loads | залогiнений | Завантаженiсть комiрок |
| GET | /api/warehouses/{id}/inventory | залогiнений | Iнвентаризацiйна карта |
| POST | /api/warehouses | admin | Створення складу |
| PUT | /api/warehouses/{id} | admin | Оновлення |
| DELETE | /api/warehouses/{id} | admin | Видалення |
| POST | /api/warehouses/{id}/cells | admin | Додавання комiрки |
| PUT | /api/warehouses/cells/{cellId} | admin | Оновлення комiрки |
| DELETE | /api/warehouses/cells/{cellId} | admin | Видалення комiрки |

## 9.4 Documents (DocumentController)

| Метод | Шлях | Доступ | Опис |
|-------|------|--------|------|
| GET | /api/documents | залогiнений | Список документiв |
| GET | /api/documents/{id} | залогiнений | Деталi документа |
| POST | /api/documents | залогiнений | Створення документа |
| PUT | /api/documents/{id} | залогiнений | Оновлення заголовку (draft) |
| PATCH | /api/documents/{id}/complete | залогiнений | Завершення документа |
| PATCH | /api/documents/{id}/cancel | залогiнений | Скасування документа |
| DELETE | /api/documents/{id} | залогiнений | Видалення чернетки |
| POST | /api/documents/{id}/details | залогiнений | Додавання рядка |
| PUT | /api/documents/{id}/details/{did} | залогiнений | Оновлення рядка |
| DELETE | /api/documents/{id}/details/{did} | залогiнений | Видалення рядка |

## 9.5 Inventory, Stock, Reports, Dashboard, Users, Admin, Categories, Counterparties, Batches, Roles, Logs

(Аналогiчно. Всього 60+ ендпоiнтiв у 12 контролерах. Reports додатково має 5 /export ендпоiнтiв для CSV.)

---

# PART 10 -- ПЛАН СКРIНШОТIВ

| N | Сторiнка | Що показати |
|---|----------|-------------|
| 1 | LoginPage | Форма входу з полями username/password |
| 2 | DashboardPage | Зведення: 4 метрики, вiджет строкiв з наближенням, останнi документи, низький запас |
| 3 | WarehousesPage | Картки 5 складiв з мiстом та кiлькiстю комiрок |
| 4 | WarehouseDetailPage | Деталi складу: завантаженiсть комiрок (Chart.js bar chart), таблиця залишкiв |
| 5 | ProductsPage | Таблиця 1000 товарiв з пошуком, фiльтрами за категорiєю та статусом |
| 6 | DocumentsPage | Список 78 документiв з фiльтрами за типом та статусом |
| 7 | DocumentDetailPage | Деталi завершеного документа inbound з рядками |
| 8 | InventoryPage | Список 3 iнвентаризацiй (2 completed, 1 in_progress) |
| 9 | InventoryDetailPage | Рядки iнвентаризацiї з discrepancy (пiдсвiченi розбiжностi) |
| 10 | ReportsPage | Звiт залишкiв з фiльтрами та кнопкою експорту CSV |
| 11 | LogsPage | Журнал аудиту з 1017 записами, фiльтри за датою та типом |
| 12 | AdminPage | Панель адмiнiстратора: список користувачiв, кнопки iнiцiалiзацiї |
| 13 | StockPage | Поточнi залишки по комiрках з iндикаторами низького запасу |
| 14 | CounterpartiesPage | Список 50 контрагентiв (30 постачальникiв, 20 покупцiв) |
