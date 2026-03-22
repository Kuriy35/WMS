# REPORT UPDATE & CODE CLEANUP PLAN (v2)

## Overview

This plan covers two major work areas:
- **Part A**: Updating and completing the academic report (`Записка.docx`) — sections 1–5, conclusions, references, appendices
- **Part B**: Cleaning up the project codebase — removing debug files, unused code, and cataloging inline styles

All text in the report must be **Ukrainian**. Academic formatting rules (TNR 14pt, 1.5 spacing, A4 margins, Courier New 8pt for code) apply throughout.

---

# PART A — REPORT UPDATES & COMPLETIONS

---

## Section 1 Changes (4 items)

### 1.1 — Add `write_off` document type to business processes (§1.б)
- **Where**: Subsection 1.б, paragraph on document types / business processes
- **What**: The report currently lists inbound, outbound, transfer — but omits `write_off` (Списання)
- **New content**: Add description of write-off as the 4th document operation type, explaining that it removes stock from a source cell, requires a reason in `notes`, and has no destination warehouse

### 1.2 — Update role descriptions (§1.б)
- **Where**: Subsection 1.б, paragraph on user roles
- **What**: Verify roles match final RBAC: `admin → Адміністратор`, `accountant → Бухгалтер`, `storekeeper → Комірник`
- **Why**: Report may reference outdated role names (Manager, Warehouse Worker)

### 1.3 — Update function list (§1.в)
- **Where**: Subsection 1.в, list of system functions
- **What**: Ensure the function list reflects all implemented features:
  - Dashboard with metric cards + widgets
  - Inventory with partial inventory support (by cell/category)
  - CSV export for reports
  - Audit log with JSON diff viewer
  - Role-based UI adaptation

### 1.4 — Verify terminology consistency
- **Where**: Throughout section 1
- **What**: Ensure `app_user` vs `user` naming is consistent, `closed_at` vs `completed_at`/`cancelled_at` terminology matches actual implementation

---

## Section 2 Changes (14 items)

### 2.1 — Entity count: 14 → 15 (§2.а)
- **Where**: Subsection 2.а, overview paragraph
- **What**: Report says 14 entities. Actual schema has **15 tables** (the `refresh_token` table was added for JWT rotation)
- **Fix**: Update count to 15 and add `refresh_token` to the entity list

### 2.2 — `warehouse.capacity` removed (§2.а, §2.в)
- **Where**: Warehouse entity description
- **What**: `capacity` field exists in [PROJECT_CONTEXT_FINAL.md](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/PROJECT_CONTEXT_FINAL.md) but is **NOT present** in actual [01_schema.sql](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/database/01_schema.sql). The actual warehouse has only 5 columns: `id, name, address, city, manager_id, is_deleted`
- **Fix**: Remove `capacity DECIMAL(10,2)` from warehouse description; explain that capacity is computed via `v_cell_load` (sum of `storage_cell.max_capacity`)

### 2.3 — `log.record_id` type: INT → VARCHAR(100) (§2.в)
- **Where**: Subsection 2.в, [log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/dotnet.log) table description
- **What**: Report says `record_id` is INT, but actual type is `VARCHAR(100)` to support composite PKs like `"batch_id-cell_id"` for the stock table
- **Fix**: Update to VARCHAR(100), add explanation

### 2.4 — Add `is_deleted` field descriptions (§2.в)
- **Where**: Subsection 2.в, tables: `app_user`, `product`, `counterparty`, `warehouse`
- **What**: `is_deleted BOOLEAN DEFAULT FALSE` is not documented in the field-by-field descriptions
- **Fix**: Add `is_deleted` explanation with soft-delete strategy table

### 2.5 — Add `updated_at` fields (§2.в)
- **Where**: Subsection 2.в, tables: `stock`, `counterparty`
- **What**: These tables have `updated_at TIMESTAMP DEFAULT NOW()` maintained by `trg_auto_updated_at`
- **Fix**: Document these fields

### 2.6 — `closed_at` replaces two fields (§2.в)
- **Where**: Subsection 2.в, `document` table
- **What**: Report may reference `completed_at` + `cancelled_at` as separate fields. Actual schema uses single `closed_at`
- **Fix**: Describe `closed_at` as unified timestamp set by trigger on completion or cancellation

### 2.7 — `min_stock_level` on product (§2.в)
- **Where**: Subsection 2.в, `product` table
- **What**: This threshold field powers the low-stock dashboard widget and report. May not be mentioned
- **Fix**: Add description: `min_stock_level DECIMAL(10,3) DEFAULT 0` — reorder threshold

### 2.8 — `write_off` in `document_type` enum (§2.в)
- **Where**: Subsection 2.в, enum definitions
- **What**: Enum must show 4 values: `inbound, outbound, transfer, write_off`
- **Fix**: Add `write_off` if missing

### 2.9 — `product_unit` enum includes `m3` (§2.в)
- **Where**: Subsection 2.в, enum definitions
- **What**: Actual SQL has `'pcs', 'kg', 'l', 'm', 'pack', 'm3'` — PROJECT_CONTEXT shows only 5 values without `m3`
- **Fix**: Update enum listing to 6 values

### 2.10 — Add `trg_auto_updated_at` trigger (§2.г)
- **Where**: Subsection 2.г, triggers section
- **What**: 4th trigger that auto-sets `updated_at = NOW()` on `counterparty, stock` — not mentioned
- **Fix**: Add description. See exact trigger/procedure list in Section 4.б below

### 2.11 — Add `sp_adjust_stock_from_inventory` procedure (§2.г)
- **Where**: Subsection 2.г, procedures section
- **What**: 3rd procedure that adjusts stock quantities based on inventory discrepancies
- **Fix**: Add description. Total: 3 procedures

### 2.12 — Rename `trg_apply_document` → `trg_update_stock` (§2.г)
- **Where**: Subsection 2.г
- **What**: Report uses old name `trg_apply_document` — actual name is `trg_update_stock`
- **Fix**: Rename in text

### 2.13 — Indexes table: `record_id` shows VARCHAR not INT (§2.г)
- **Where**: Subsection 2.г, indexes table
- **What**: If indexes table references `log.record_id`, ensure type shown is `VARCHAR(100)`

### 2.14 — Auth: `refresh_token` + CSRF pattern (§2.д)
- **Where**: Subsection 2.д, security section
- **What**: `refresh_token` table and JWT rotation strategy not described. CSRF double-submit cookie pattern not mentioned
- **Fix**: Add descriptions of both security mechanisms

---

## Section 3 Full Plan

### 3.a — Architecture (~2-3 pages)

**Content plan:**
1. Clean Architecture description with 4 projects:
   - `Domain` — entities + enums, zero dependencies
   - `Application` — DTOs, service interfaces, business logic orchestration
   - `Infrastructure` — [AppDbContext](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.Infrastructure/Data/AppDbContext.cs#9-191), repository implementations, JWT generation, external integrations
   - `API` — thin controllers, middleware, DI setup in [Program.cs](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/CheckDB/Program.cs)
2. Auth strategy:
   - JWT access token (15min, `httpOnly` cookie) + refresh token (7 days, rotated) + CSRF double-submit cookie
   - BCrypt password hashing (work factor 12)
3. Frontend state management:
   - TanStack Query for server state (caching, pagination, optimistic updates)
   - Zustand for client state (auth store, UI preferences)
4. Technology table:

| Компонент | Технологія | Версія |
|---|---|---|
| СКБД | PostgreSQL | 15+ |
| Бекенд | ASP.NET Core Web API | .NET 8 |
| ORM | Entity Framework Core | 8.x |
| Фронтенд | React + TypeScript | 18.x |
| Стан сервера | TanStack Query | 5.x |
| Стан клієнта | Zustand | 4.x |
| Побудова | Vite | 5.x |
| Аутентифікація | JWT (HS256) + BCrypt | – |
| Протокол | REST API / JSON | – |

### 3.b — Structural model (~1 page)
- System architecture diagram (Рис. 3.1): Browser ↔ Vite Dev Server ↔ ASP.NET API ↔ PostgreSQL
- Describe the request lifecycle from React component → TanStack Query hook → Axios → API Controller → Service → Repository → AppDbContext → PostgreSQL

### 3.c — Module purposes (~2-3 pages)
- **Backend layers**: Domain (15 entities, 7 enums), Application (12 service interfaces, 14 DTO groups), Infrastructure (AppDbContext with 15 DbSets, AuditSessionInterceptor, services), API (8 controllers, 3 middleware)
- **Controllers**: Auth, Product, Warehouse, Document, Inventory, Log, Report, Dashboard, Admin
- **Middleware**: [ExceptionHandlingMiddleware](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/Middleware/ExceptionHandlingMiddleware.cs#6-52) (global error→JSON), `CsrfValidationMiddleware` (double-submit cookie), [AuditSessionInterceptor](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.Infrastructure/Data/AuditSessionInterceptor.cs#15-56) (SET LOCAL for IP/userId)
- **Frontend**: `api/` (Axios instance), `stores/` (authStore), `hooks/` (TanStack Query hooks), `pages/` (12 modules), `components/` (Layout, TableFooter, TableSkeleton, FilterDrawer)

### 3.d — Function implementation (~3-4 pages)
- **Document workflow**: `sp_create_document` → status='draft' → `PATCH /complete` → `trg_update_stock` (validates stock/volume, UPSERT stock, sets `closed_at`)
- **Inventory workflow**: `sp_start_inventory` (creates lines from current stock) → user edits `actual_qty` → `PATCH /complete` → `sp_adjust_stock_from_inventory`
- **Auth flow**: POST `/login` → BCrypt verify → JWT + refresh token cookies → auto-refresh on 401 → POST `/logout` → revoke + clear cookies
- **CSV export**: `/reports/*/export` → builds CSV with UTF-8 BOM → File response
- **RBAC enforcement**: JWT claims → `[Authorize(Roles="admin")]` + application-level filtering

### 3.e — Interface implementation (~2 pages)
- **Role adaptation**: `useAuthStore()` → `currentUser.role` → conditional rendering (admin sees Admin panel, user management; storekeeper sees own warehouse only)
- **Pagination**: TanStack Query `keepPreviousData` + [TableFooter](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/frontend/warehouse-client/src/components/TableFooter.tsx#16-164) component with page/pageSize controls
- **Error handling**: [ExceptionHandlingMiddleware](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/Middleware/ExceptionHandlingMiddleware.cs#6-52) → JSON `{error, field, code}` → Axios interceptor → `react-hot-toast` notifications
- **Loading states**: `isFetching` → `TableSkeleton` component; `isPending` on mutations → disabled buttons

---

## Section 4 Full Plan (based on DATA_PROCESSING_LOGIC.md)

### 4.a — Primary data source (~1.5 pages)
- **USDA FoodData Central API** — the actual data source used in production
  - **Base URL**: `https://api.nal.usda.gov/fdc/v1/foods/list`
  - **Auth**: `api_key=DEMO_KEY` (no registration required)
  - **Data type**: Branded Foods
  - **Fields used**: `description`, `brandedFoodCategory`, `gtinUpc`, `packageWeight`
  - **Fields discarded**: nutrient data, serving sizes, ingredient lists
  - **Citation**: U.S. Department of Agriculture, Agricultural Research Service. FoodData Central. fdc.nal.usda.gov
- Name cleanup: skip nulls/numeric-only names, truncate to 50 chars, capitalize first letter
- Volume: **1000 products** successfully loaded from API + fallback (see record count table in §4.в)
- Fallback: embedded `fallback.csv` — pre-fetched Kaggle Grocery Dataset / Custom USDA Export ensuring availability when API is unreachable
- **Objectivity**: real-world product data from a U.S. federal government open database ensures realistic and verifiable test scenarios

### 4.б — Data transformation algorithm (~2 pages)
- **Category simplification**: heterogeneous API `brandedFoodCategory` strings → 95 distinct categories after [SanitizeCategory()](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.Infrastructure/Services/DataInitializationService.cs#937-954) cleanup
- **SKU generation**: prefix = **first 3 characters of the category name**, uppercased (Latin). Sequential counter per prefix, format `{PREFIX}-{5-digit}`.
  - Code: `var skuPrefix = category.Substring(0, 3).ToUpper()` → `$"{skuPrefix}-{counter:D5}"`
  - Real examples from the database (depends on category names):
    - `Dairy` → `DAI-00001`, `DAI-00002`, ...
    - `Beverages` → `BEV-00001`, `BEV-00002`, ...
    - `Meat` → `MEA-00001`, `MEA-00002`, ...
    - `Snacks` → `SNA-00001`, ...
    - `Candy` → `CAN-00001`, ...
    - Fallback for categories < 3 chars → `GEN-00001`
- **Unit mapping**: `packageWeight` string from API → `product_unit` enum (`pcs`, `kg`, `l`, `m`, `pack`, `m3`) via [MapUnit()](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.Infrastructure/Services/DataInitializationService.cs#955-984) function
- **Barcode validation**: strip non-digit chars → if empty, generate fallback `999{random10}` (unique per batch). Duplicates skipped with `HashSet<string>` tracking
- **Category deduplication**: `FirstOrDefaultAsync` + insert if null for each distinct category name

### 4.в — Demo data generation algorithm (~2-3 pages)
- **Idempotency**: `TRUNCATE RESTART IDENTITY CASCADE` before every run
- **Warehouse topology**: 6 warehouses with 50 named cells (e.g., `A-01`, `B-02`), each with `max_capacity`
- **Batch distribution by expiry tiers**:
  - 20% critical (< 30 days)
  - 30% near-term (30–90 days)
  - 50% safe baseline (≥ 90 days)
- **Stock placement**: tiered cell fill with 15% safety margin, `pendingVolumes` tracking, fallback to alternative cells
- **Document generation**: ordered sequence — inbound → stock builds → outbound → transfers → write-offs → chronological consistency
- **Inventory discrepancy simulation**: programmatic variation in `actual_qty` vs `expected_qty`

#### Actual Record Counts (live database query)

| Таблиця | Кількість записів | Джерело |
|---|---|---|
| `category` | 95 | USDA FoodData Central API |
| `product` | 1 000 | USDA FoodData Central API |
| `counterparty` | 50 | Генерація |
| `batch` | 3 161 | Генерація |
| `stock` | 395 | Генерація |
| `warehouse` | 6 | Генерація |
| `storage_cell` | 50 | Генерація |
| `app_user` | 8 | Seed |
| `document` | 85 | Генерація |
| `inventory` | 5 | Генерація |
| **РАЗОМ зовнішніх** | **1 095** | **USDA FoodData Central API** |

> [!IMPORTANT]
> Загальна кількість записів із зовнішнього джерела: **1 095** (95 категорій + 1 000 продуктів) — вимога 1000+ виконана ✅

### 4.г — Additional data processing (~1 page)
- **Audit log generation**: `fn_audit_log()` trigger function on 8 tables → JSONB `{old, new}` diffs
- **IP tracking**: `SET LOCAL app.current_ip` via [AuditSessionInterceptor](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.Infrastructure/Data/AuditSessionInterceptor.cs#15-56)
- **Admin endpoints**: `/admin/load-initial-data`, `/admin/generate-demo-data`, `/admin/clear-db`

#### Exact SQL Object Names (from actual SQL files)

**Trigger functions (from [03_triggers.sql](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/database/03_triggers.sql)):**

| # | Trigger function | Trigger name(s) | Event | Table(s) |
|---|---|---|---|---|
| 1 | `fn_update_stock()` | `trg_update_stock` | `BEFORE UPDATE OF status` | `document` |
| 2 | `fn_complete_inventory()` | `trg_complete_inventory` | `AFTER UPDATE OF status` | `inventory` |
| 3 | `fn_audit_log()` | `trg_audit_log_document`, `trg_audit_log_document_detail`, `trg_audit_log_inventory`, `trg_audit_log_inventory_line`, `trg_audit_log_stock`, `trg_audit_log_product`, `trg_audit_log_batch`, `trg_audit_log_user` | `AFTER INSERT OR UPDATE OR DELETE` | 8 tables |
| 4 | `fn_auto_updated_at()` | `trg_auto_updated_at_counterparty`, `trg_auto_updated_at_stock` | `BEFORE UPDATE` | `counterparty`, `stock` |
| 5 | `fn_check_cell_capacity()` | `trg_check_cell_capacity` | `BEFORE UPDATE OF max_capacity` | `storage_cell` |
| 6 | `fn_check_cell_delete()` | `trg_check_cell_delete` | `BEFORE DELETE` | `storage_cell` |

**Stored procedures (from [04_procedures.sql](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/database/04_procedures.sql)):**

| # | Function name | Parameters | Returns |
|---|---|---|---|
| 1 | `sp_create_document()` | `p_type, p_warehouse_src_id, p_warehouse_dst_id, p_counterparty_id, p_user_id, p_notes, p_details JSONB` | `INT` (document id) |
| 2 | `sp_start_inventory()` | `p_warehouse_id, p_user_id, p_notes, p_cell_ids INT[], p_category_ids INT[], p_product_ids INT[]` | `INT` (inventory id) |
| 3 | `sp_adjust_stock_from_inventory()` | `p_inventory_id INT` | `VOID` |

**Views (from [02_views.sql](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/database/02_views.sql)):**

| # | View name | Purpose |
|---|---|---|
| 1 | `v_cell_load` | Current volume utilisation per storage cell (cell_id, warehouse_id, cell_name, max_capacity, current_load, free_capacity) |
| 2 | `v_product_stock` | Aggregated stock per product per warehouse with `is_low_stock` and `is_expired` flags |

---

## Section 5 Full Plan (with screenshots list)

### 5.a — Data management interfaces (~3-4 pages)

Each module to describe with 1-2 screenshots:

| № | Module | Screenshot | Description |
|---|---|---|---|
| 1 | **Каталог товарів** | ProductsPage — table with filters | Search by name/SKU, category filter, status filter, CRUD actions |
| 2 | **Деталі товару** | ProductDetailsModal | Stock by warehouse/cell, batch list, expiry badges, technical description |
| 3 | **Склади** | WarehousesPage — card grid | Warehouse cards with manager, cell count, utilization bars |
| 4 | **Деталі складу** | WarehouseDetailPage | Cell list with capacity bars, stock table, cell-load visualization |
| 5 | **Документи** | DocumentsPage — table + create form | Document list filtered by type/status/date, creation form with type-specific fields |
| 6 | **Деталі документу** | DocumentDetailPage | Header info, detail lines table, complete/cancel actions |
| 7 | **Категорії** | CategoriesPage | Category list with product counts, inline editing |
| 8 | **Контрагенти** | CounterpartiesPage | Supplier/customer list with contact info |

### 5.b — Business process dashboard (~1-2 pages)
- **Screenshot**: DashboardPage — full view
- Metric cards: warehouse count, product count, today's documents, active inventories
- Expiring batches widget (sorted by days left, color-coded badges)
- Low stock widget (products below `min_stock_level`)
- Recent documents widget (last 5, with type/status badges)
- Quick navigation links from each card

### 5.c — Analytics (~2-3 pages)

| № | Report | Screenshot | Key features |
|---|---|---|---|
| 1 | Залишки товарів | StockSummary tab | Grouped by product/warehouse, total value calculation |
| 2 | Завантаженість комірок | CellUtilization tab + bar chart | Horizontal bar chart with utilization %, color thresholds |
| 3 | Історія документів | DocumentHistory tab | Date range filter, type/status grouping |
| 4 | Розбіжності інвентаризації | InventoryDiscrepancy tab | Expected vs actual qty, discrepancy value |
| 5 | CSV експорт | Export button in action | Download button, UTF-8 BOM encoding |

### 5.d — Additional functions (audit log) (~1-2 pages)
- **Screenshot**: LogsPage — full view with filters
- Filter capabilities: search, entity filter, date range, operation type (INSERT/UPDATE/DELETE)
- User display: actual user name or "Система" for triggers
- JSON diff viewer: expandable pre-formatted `{old, new}` details
- Pagination with configurable page size

---

## Conclusions Plan (~1 page)

1. **Summary**: Built a full-stack warehouse management system with PostgreSQL (15 tables, 6 trigger functions, 3 stored procedures, 2 views, 5 indexes), ASP.NET Core API (8 controllers, 3 middleware), and React frontend (12 page modules)
2. **Key achievements**: role-based access (3 roles), complete document workflow with stock integrity, audit logging via triggers, real-data ETL pipeline from USDA FoodData Central, responsive Ukrainian-localized UI
3. **Limitations**:
   - Single-server deployment (no horizontal scaling)
   - No real-time notifications (WebSocket)
   - Volume-only capacity validation (no weight tracking)
   - Single currency (UAH)
4. **Improvement perspectives**:
   - Add notification system for low stock / expiring batches
   - Implement barcode scanner integration
   - Add multi-warehouse transfer optimization
   - Containerized deployment with Docker Compose

---

## References List (~15-20 items)

1. PostgreSQL 15 Documentation — postgresql.org
2. ASP.NET Core Documentation — learn.microsoft.com
3. Entity Framework Core Documentation — learn.microsoft.com
4. React Official Documentation — react.dev
5. TanStack Query Documentation — tanstack.com/query
6. Zustand Documentation — zustand-demo.pmnd.rs
7. U.S. Department of Agriculture, Agricultural Research Service. FoodData Central — fdc.nal.usda.gov
8. JWT (JSON Web Token) — RFC 7519
9. BCrypt Password Hashing — OWASP guidelines
10. Vite Build Tool Documentation — vitejs.dev
11. TypeScript Handbook — typescriptlang.org
12. Axios HTTP Client — axios-http.com
13. Lucide Icons — lucide.dev
14. Курсовий проєкт: методичні вказівки (university template)
15. Дейт К. Дж. Введення до систем баз даних (Date C.J. Introduction to Database Systems)

---

## Appendices Plan

### Додаток А — Скрипт створення бази даних
- Full content of [database/01_schema.sql](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/database/01_schema.sql) (232 lines)
- Formatted as Courier New 8pt, 1.0 line spacing

### Додаток Б — Скрипт початкового завантаження даних
- Full content of [database/05_seed.sql](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/database/05_seed.sql)
- Or relevant excerpt from [DataInitializationService.cs](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.Infrastructure/Services/DataInitializationService.cs) (the C# ETL pipeline)

### Додаток В — Бізнес-логіка (тригери та процедури)
- Full content of [database/03_triggers.sql](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/database/03_triggers.sql) (416 lines — 6 trigger functions)
- Full content of [database/04_procedures.sql](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/database/04_procedures.sql) (295 lines — 3 procedures)

### Додаток Г — Скріншоти інтерфейсу
- List of screenshots to capture from the running system:
  1. Сторінка входу (LoginPage)
  2. Дашборд (DashboardPage)
  3. Каталог товарів (ProductsPage) — таблиця
  4. Деталі товару (ProductDetailsModal)
  5. Склади (WarehousesPage)
  6. Деталі складу (WarehouseDetailPage)
  7. Документи (DocumentsPage) — список
  8. Створення документа (DocumentEditPage)
  9. Інвентаризації (InventoryPage) — список
  10. Деталі інвентаризації (InventoryDetailPage)
  11. Звіти — залишки (ReportsPage — Stock Summary tab)
  12. Звіти — завантаженість комірок (ReportsPage — Cell Utilization tab)
  13. Аудит-лог (LogsPage)
  14. Адміністрування — керування користувачами (AdminPage)

---

# PART B — CODE CLEANUP PLAN

*(Unchanged from v1 — no corrections requested for this section)*

---

## Files to Delete (90+ files)

### Debug Log Files (27 [.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/dotnet.log) files)

| # | Path | Reason |
|---|---|---|
| 1 | [backend/WarehouseSystem/WarehouseSystem.API/build.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/build.log) | Build artifact |
| 2 | [backend/WarehouseSystem/WarehouseSystem.API/build_api.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/build_api.log) | Build artifact |
| 3 | [backend/WarehouseSystem/WarehouseSystem.API/build_api_utf8.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/build_api_utf8.log) | Build artifact |
| 4 | [backend/WarehouseSystem/WarehouseSystem.API/final_seed_run.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/final_seed_run.log) | Debug output |
| 5 | [backend/WarehouseSystem/WarehouseSystem.API/final_seed_run2.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/final_seed_run2.log) | Debug output |
| 6 | [backend/WarehouseSystem/WarehouseSystem.API/msbuild.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/msbuild.log) | Build artifact |
| 7 | [backend/WarehouseSystem/WarehouseSystem.API/out.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/out.log) | Debug output |
| 8 | [backend/WarehouseSystem/WarehouseSystem.API/out3.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/out3.log) | Debug output |
| 9 | [backend/WarehouseSystem/WarehouseSystem.API/out8.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/out8.log) | Debug output |
| 10 | [backend/WarehouseSystem/WarehouseSystem.API/seed_final.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/seed_final.log) | Debug output |
| 11 | [backend/WarehouseSystem/WarehouseSystem.API/seed_output.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/seed_output.log) | Debug output |
| 12 | [backend/WarehouseSystem/WarehouseSystem.API/seed_output_utf8.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/seed_output_utf8.log) | Debug output |
| 13 | [backend/WarehouseSystem/WarehouseSystem.API/server_startup.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/server_startup.log) | Debug output |
| 14 | [backend/WarehouseSystem/WarehouseSystem.API/startup_error.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/startup_error.log) | Debug output |
| 15 | [backend/WarehouseSystem/WarehouseSystem.API/startup_error_utf8.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/startup_error_utf8.log) | Debug output |
| 16 | [backend/WarehouseSystem/WarehouseSystem.Infrastructure/build.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.Infrastructure/build.log) | Build artifact |
| 17 | [backend/WarehouseSystem/WarehouseSystem.Infrastructure/build_errors.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.Infrastructure/build_errors.log) | Build artifact |
| 18 | [backend/WarehouseSystem/WarehouseSystem.Infrastructure/msbuild.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.Infrastructure/msbuild.log) | Build artifact |
| 19 | [backend/WarehouseSystem/build.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/build.log) | Build artifact |
| 20 | [backend/WarehouseSystem/build_api.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/build_api.log) | Build artifact |
| 21 | [backend/WarehouseSystem/build_api_utf8.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/build_api_utf8.log) | Build artifact |
| 22 | [backend/WarehouseSystem/build_utf8.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/build_utf8.log) | Build artifact |
| 23 | [dotnet.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/dotnet.log) | Root-level debug output |
| 24 | [frontend/warehouse-client/build.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/frontend/warehouse-client/build.log) | Build artifact |
| 25 | [frontend/warehouse-client/build_errors.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/frontend/warehouse-client/build_errors.log) | Build artifact |
| 26 | [frontend/warehouse-client/full_build.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/frontend/warehouse-client/full_build.log) | Build artifact |
| 27 | [msbuild.log](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/msbuild.log) | Root-level build artifact |

### Debug Text Files (51+ [.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/out.txt) files)

All [.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/out.txt) files listed in the scan are debug/build artifacts. Key ones:

| Path | Reason |
|---|---|
| [_cookies.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/_cookies.txt) | Auth debugging |
| [api_errors.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/api_errors.txt) | API error dump |
| [build_cmd_log.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/build_cmd_log.txt) | Build artifact |
| [build_errors.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/build_errors.txt), [build_errors_ascii.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/build_errors_ascii.txt) | Build artifact |
| [build_log.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/build_log.txt), [build_log_debug.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/build_log_debug.txt), [build_log_utf8.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/build_log_utf8.txt), [build_log_v2.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/build_log_v2.txt) | Build artifacts |
| [check_api_out.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/check_api_out.txt) | API check debug |
| [cols.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/cols.txt), [table_def.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/table_def.txt), [table_list.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/table_list.txt) | DB schema debug |
| [docker_logs.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/docker_logs.txt), [docker_logs2.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/docker_logs2.txt) | Docker debug |
| [errors.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/errors.txt), [out.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/out.txt) | General debug |
| [final_build_log.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/final_build_log.txt) | Build artifact |
| [tmp_errors.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/tmp_errors.txt) | Temp debug |
| [backend/WarehouseSystem/WarehouseSystem.API/error_trace.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/error_trace.txt) | Exception trace |
| [backend/WarehouseSystem/WarehouseSystem.API/cookies.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/cookies.txt) | Auth debug |
| All `backend/WarehouseSystem/*/build_*.txt` files | Build artifacts |
| All `backend/WarehouseSystem/*/errors*.txt` files | Build artifacts |
| [frontend/warehouse-client/errors.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/frontend/warehouse-client/errors.txt) | Build artifact |
| [tmp/tmp_sql_runner/log.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/tmp/tmp_sql_runner/log.txt), [log2.txt](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/tmp/tmp_sql_runner/log2.txt) | SQL runner debug |

### Debug Scripts (6 files)

| Path | Reason |
|---|---|
| [final_test.ps1](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/final_test.ps1) | Test script |
| [init.ps1](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/init.ps1) | Init automation script |
| [poll_api.ps1](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/poll_api.ps1) | API polling debug |
| [req.ps1](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/req.ps1) | HTTP request debug |
| [run_init.ps1](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/run_init.ps1) | Init automation script |
| [test.csx](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/test.csx) | C# script test |

### Debug C# Files (7 files at root level)

| Path | Reason |
|---|---|
| [check_api.cs](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/check_api.cs) | API check utility |
| [check_db.cs](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/check_db.cs) | DB check utility |
| [check_db2.cs](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/check_db2.cs) | DB check utility |
| [check_wms.cs](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/check_wms.cs) | WMS check utility |
| [gen_csv.cs](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/gen_csv.cs) | CSV generation utility |
| [inspect_cells.cs](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/inspect_cells.cs) | Cell inspection debug |
| [tmp_ApplySql.cs](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/tmp_ApplySql.cs) | SQL runner debug |
| [tmp_fix.cs](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/tmp_fix.cs) | Temporary fix script |

### Debug Directories & Projects (4 items)

| Path | Reason |
|---|---|
| `CheckDB/` (entire directory) | DB check utility project — not part of main solution |
| `tmp/` (entire directory) | Temp SQL runner files |
| `tmp_sql_runner/` (root-level) | Duplicate temp runner |
| [data/sources/fetch_real_data.js](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/data/sources/fetch_real_data.js) | Data fetching debug script |

### Other files to delete

| Path | Reason |
|---|---|
| [dotnet.err](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/dotnet.err) | Error file |
| [result.json](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/result.json) | Debug output |
| [fix_passwords.sql](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/fix_passwords.sql) | One-time fix script |
| [implementation_plan.md](file:///C:/Users/Kuriy/.gemini/antigravity/brain/4d7eaba2-41db-40c1-8ed2-cd6b23557c01/implementation_plan.md) (root) | Old plan file |
| [walkthrough.md](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/walkthrough.md) (root) | Old walkthrough |
| [wms_architectural_audit.md](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/wms_architectural_audit.md) | Reference doc — keep if used for report, else delete |
| [wms_update_report.md](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/wms_update_report.md) | Reference doc — keep if used for report, else delete |
| `~$аписка.docx` | Word temp file |

### Files to KEEP

| Path | Reason |
|---|---|
| [PROJECT_CONTEXT_FINAL.md](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/PROJECT_CONTEXT_FINAL.md) | Active reference document |
| [DATA_PROCESSING_LOGIC.md](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/DATA_PROCESSING_LOGIC.md) | Active reference document |
| [ER.png](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/ER.png) | ER diagram for report |
| [docker-compose.yml](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/docker-compose.yml) | Infrastructure config |
| [.gitignore](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/.gitignore) | Version control config |
| `Записка.docx` | The academic report itself |
| `Шаблон завдання.docx` | Assignment template |
| `database/*.sql` | All 5 SQL files — core project artifacts |

---

## Unused Imports

> [!NOTE]
> Due to the inline-style-heavy nature of the frontend and the large import blocks from `lucide-react`, a full unused import audit requires running the project through a linter. The following are known candidates based on visual inspection:

### Backend (.cs files)
- [AdminPage.tsx](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/frontend/warehouse-client/src/pages/Admin/AdminPage.tsx) imports `Trash2` but uses `Trash` — `Trash2` may be unused on some paths
- Several controllers import `System.Threading.Tasks` which is implicit in modern .NET

### Frontend (.tsx files)
- [AdminPage.tsx](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/frontend/warehouse-client/src/pages/Admin/AdminPage.tsx): imports ~30 icons from `lucide-react` — many appear unused (e.g., `Shield`, `Binary`, `Cpu`, `Boxes`, `Box`, `MapPin`, `ChevronRight`, `Radio`, `Laptop`, `Signal`, `ShieldAlert`, [Edit](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/frontend/warehouse-client/src/pages/Products/ProductsPage.tsx#281-295), `Info`, `Eye`, `ShieldQuestion`, `Server`, `Lock`, `Activity`, `Key`, `ArrowLeft`, `Terminal`, etc.)
- Similar patterns likely exist in other page components

> [!IMPORTANT]
> Recommend running `npx eslint --fix` or TypeScript strict mode to auto-detect all unused imports across the frontend. Manual listing of every unused import across 20+ files would be extremely time-consuming and error-prone — a linter pass is far more reliable.

---

## Unused Code

### Frontend Components
- [FilterDrawer.tsx](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/frontend/warehouse-client/src/components/FilterDrawer.tsx) — only referenced by itself (self-import). Not imported by any page component. **Can be safely deleted.**

### Backend
- [AllControllers.cs](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/Controllers/AllControllers.cs) (10609 bytes in Controllers/) — needs investigation. May be a monolith file from early development containing all controller definitions. If individual controller files exist, this is likely dead code.

---

## Inline Styles to Replace

> [!WARNING]
> The user has NOT confirmed they want TailwindCSS. The current project uses **vanilla CSS** (`index.css`, [Layout.css](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/frontend/warehouse-client/src/components/Layout/Layout.css), [LoginPage.css](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/frontend/warehouse-client/src/pages/Auth/LoginPage.css)). All inline `style={{...}}` blocks use raw CSS properties. Converting to Tailwind would require adding Tailwind as a dependency and restructuring the entire CSS approach.

**Recommendation**: Do NOT replace inline styles with Tailwind unless the user explicitly requests Tailwind integration. The inline styles are functional and consistent with the current architecture.

**Scale**: Approximately 500+ inline style instances across 15+ component files. This is by design in the project's architecture.

---

# SUMMARY

## Estimated Scope of Work

| Work Area | Estimated Effort |
|---|---|
| Section 1 updates | ~1 hour (4 targeted edits) |
| Section 2 updates | ~2-3 hours (14 corrections, some requiring new paragraphs) |
| Section 3 completion | ~4-5 hours (5 subsections, ~10-15 pages) |
| Section 4 completion | ~3-4 hours (4 subsections, ~6-8 pages) |
| Section 5 completion | ~3-4 hours (4 subsections + 14 screenshots, ~8-10 pages) |
| Conclusions + References + Appendices | ~2-3 hours |
| Code cleanup (file deletion) | ~30 min (batch delete commands) |
| Unused import cleanup | ~1 hour (linter-assisted) |
| **Total** | **~16-22 hours** |

## Items Requiring Clarification

1. **Записка.docx format**: I cannot edit [.docx](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/~$%D0%B0%D0%BF%D0%B8%D1%81%D0%BA%D0%B0.docx) files directly. Should I produce the report content as **Markdown files** (one per section) that you then paste into Word? Or should I produce a different format?

2. **Screenshots**: Should I capture screenshots from the running application using the browser tool, or will you capture them manually?

3. **[wms_architectural_audit.md](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/wms_architectural_audit.md) and [wms_update_report.md](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/wms_update_report.md)**: Should these be kept as reference material, or deleted as part of cleanup?

4. **[AllControllers.cs](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/backend/WarehouseSystem/WarehouseSystem.API/Controllers/AllControllers.cs)**: This 10KB file needs investigation — should I check if it's a duplicate of individual controller files?

5. **Inline styles / Tailwind**: Confirm that inline styles should NOT be converted to Tailwind (as per current vanilla CSS architecture).

---

## Verification Plan

### Report Content Verification
- Cross-check every section against [PROJECT_CONTEXT_FINAL.md](file:///c:/Users/Kuriy/Desktop/%D0%91%D0%B0%D0%B7%D0%B8_%D0%94%D0%B0%D0%BD%D0%B8%D1%85_%D0%9A%D1%83%D1%80%D1%81%D0%BE%D0%B2%D0%B0/PROJECT_CONTEXT_FINAL.md) and actual SQL files for technical accuracy
- Verify all 15 tables, 7 enums, 5 indexes, 6 trigger functions, 3 procedures, 2 views are correctly documented
- Run the application and capture screenshots for Appendix Г

### Code Cleanup Verification
- After file deletion: run `dotnet build` to confirm backend still compiles
- After file deletion: run `npm run dev` to confirm frontend still starts
- Verify no deleted files are referenced via `grep_search` before deletion
