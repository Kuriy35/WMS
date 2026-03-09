# Warehouse Management System — Final Project Specification

> **Scope:** University 3rd-year course project (Database course).
> **Principle:** Keep It Simple — robust foundations, zero over-engineering.

---

## Stack

| Layer | Technology |
|---|---|
| **Database** | PostgreSQL 15+ |
| **Backend** | C# / ASP.NET Core Web API (.NET 8) |
| **ORM** | Entity Framework Core |
| **Frontend** | React + TypeScript + TanStack Query (server state) + Zustand (client state) |
| **Auth** | JWT access token (15 min) in `httpOnly` Cookie + Refresh Token (7 days) in DB |
| **Protocol** | REST API / JSON |

---

## Project Structure

```
warehouse-system/
├── backend/
│   └── WarehouseSystem/
│       ├── WarehouseSystem.sln
│       │
│       ├── WarehouseSystem.Domain/          ← Entities, Enums
│       │   ├── Entities/
│       │   │   ├── User.cs
│       │   │   ├── Role.cs
│       │   │   ├── RefreshToken.cs
│       │   │   ├── Warehouse.cs
│       │   │   ├── StorageCell.cs
│       │   │   ├── Category.cs
│       │   │   ├── Product.cs
│       │   │   ├── Batch.cs
│       │   │   ├── Stock.cs
│       │   │   ├── Counterparty.cs
│       │   │   ├── Document.cs
│       │   │   ├── DocumentDetail.cs
│       │   │   ├── Inventory.cs
│       │   │   ├── InventoryLine.cs
│       │   │   └── Log.cs
│       │   └── Enums/
│       │       ├── UserRole.cs
│       │       ├── CounterpartyType.cs
│       │       ├── DocumentType.cs
│       │       ├── DocumentStatus.cs
│       │       ├── InventoryStatus.cs
│       │       ├── ActionType.cs
│       │       └── ProductUnit.cs
│       │
│       ├── WarehouseSystem.Application/     ← DTOs, Interfaces, Services, Validators
│       │   ├── DTOs/
│       │   │   ├── Auth/
│       │   │   ├── Users/
│       │   │   ├── Warehouses/
│       │   │   ├── StorageCells/
│       │   │   ├── Categories/
│       │   │   ├── Products/
│       │   │   ├── Batches/
│       │   │   ├── Counterparties/
│       │   │   ├── Documents/
│       │   │   ├── Inventory/
│       │   │   ├── Stock/
│       │   │   ├── Reports/
│       │   │   ├── Dashboard/
│       │   │   ├── Logs/
│       │   │   └── Common/
│       │   ├── Interfaces/
│       │   │   ├── IAuthService.cs
│       │   │   ├── IUserRepository.cs
│       │   │   ├── IWarehouseRepository.cs
│       │   │   ├── IProductRepository.cs
│       │   │   ├── IDocumentRepository.cs
│       │   │   ├── IInventoryRepository.cs
│       │   │   ├── IStockRepository.cs
│       │   │   ├── ICounterpartyRepository.cs
│       │   │   ├── ICategoryRepository.cs
│       │   │   ├── IBatchRepository.cs
│       │   │   ├── ILogRepository.cs
│       │   │   └── IReportService.cs
│       │   ├── Services/
│       │   │   ├── AuthService.cs
│       │   │   ├── UserService.cs
│       │   │   ├── WarehouseService.cs
│       │   │   ├── ProductService.cs
│       │   │   ├── DocumentService.cs
│       │   │   ├── InventoryService.cs
│       │   │   ├── StockService.cs
│       │   │   ├── CounterpartyService.cs
│       │   │   ├── CategoryService.cs
│       │   │   ├── BatchService.cs
│       │   │   ├── ReportService.cs
│       │   │   └── DashboardService.cs
│       │   └── Validators/
│       │
│       ├── WarehouseSystem.Infrastructure/  ← EF Core context, Repository implementations
│       │   ├── Data/
│       │   │   ├── AppDbContext.cs
│       │   │   └── Configurations/          ← EF Fluent API configs per entity
│       │   ├── Repositories/
│       │   │   ├── UserRepository.cs
│       │   │   ├── WarehouseRepository.cs
│       │   │   ├── ProductRepository.cs
│       │   │   ├── DocumentRepository.cs
│       │   │   ├── InventoryRepository.cs
│       │   │   ├── StockRepository.cs
│       │   │   ├── CounterpartyRepository.cs
│       │   │   ├── CategoryRepository.cs
│       │   │   ├── BatchRepository.cs
│       │   │   └── LogRepository.cs
│       │   ├── Auth/
│       │   │   ├── JwtTokenGenerator.cs
│       │   │   └── RefreshTokenService.cs
│       │   └── Migrations/
│       │
│       └── WarehouseSystem.API/             ← Controllers, Middleware, Startup
│           ├── Controllers/
│           │   ├── AuthController.cs
│           │   ├── UserController.cs
│           │   ├── WarehouseController.cs
│           │   ├── StorageCellController.cs
│           │   ├── CategoryController.cs
│           │   ├── ProductController.cs
│           │   ├── BatchController.cs
│           │   ├── CounterpartyController.cs
│           │   ├── DocumentController.cs
│           │   ├── InventoryController.cs
│           │   ├── StockController.cs
│           │   ├── LogController.cs
│           │   ├── ReportController.cs
│           │   └── DashboardController.cs
│           ├── Middleware/
│           │   ├── ExceptionHandlingMiddleware.cs
│           │   ├── CsrfValidationMiddleware.cs
│           │   └── IpAddressMiddleware.cs
│           ├── Program.cs
│           └── appsettings.json
│
├── frontend/
│   └── warehouse-client/
│       └── src/
│           ├── api/             ← Axios instance, endpoint functions
│           ├── components/
│           │   ├── Layout/
│           │   ├── Tables/
│           │   ├── Forms/
│           │   └── Charts/
│           ├── pages/
│           │   ├── Auth/
│           │   ├── Dashboard/
│           │   ├── Warehouses/
│           │   ├── Products/
│           │   ├── Documents/
│           │   ├── Inventory/
│           │   ├── Stock/
│           │   ├── Reports/
│           │   └── Admin/
│           ├── stores/          ← Zustand stores (auth, UI state)
│           ├── hooks/           ← TanStack Query hooks per domain
│           ├── types/           ← TypeScript interfaces (must mirror backend DTOs)
│           ├── utils/
│           └── router.tsx
│
└── database/
    ├── 01_schema.sql
    ├── 02_views.sql
    ├── 03_triggers.sql
    ├── 04_procedures.sql
    └── 05_seed.sql
```

### Architecture Notes

| Layer | Responsibility | Key Rule |
|---|---|---|
| **Domain** | Entity classes + Enums. No logic, no dependencies. | Never references other layers. |
| **Application** | DTOs, service interfaces, service implementations, validation rules. | References Domain only. Contains all business-logic orchestration. |
| **Infrastructure** | `AppDbContext`, repository implementations, JWT generation, external integrations. | References Domain + Application (implements interfaces). |
| **API** | Controllers (thin — delegate to services), middleware, `Program.cs` DI setup. | References Application + Infrastructure for DI registration. |

> **Developer note (EF Core + Triggers):** When the application calls `SaveChangesAsync()` to update `document.status`, the database trigger mutates `stock` rows. EF Core's in-memory ChangeTracker **will not see** these changes. After any status-changing save, call `context.ChangeTracker.Clear()` or reload stock entities before reading them.

---

## Database Schema (15 tables)

### Enums

```sql
CREATE TYPE user_role AS ENUM ('admin', 'accountant', 'storekeeper');
CREATE TYPE counterparty_type AS ENUM ('supplier', 'customer');
CREATE TYPE document_type AS ENUM ('inbound', 'outbound', 'transfer', 'write_off');
CREATE TYPE document_status AS ENUM ('draft', 'completed', 'cancelled');
CREATE TYPE inventory_status AS ENUM ('in_progress', 'completed', 'cancelled');
CREATE TYPE action_type AS ENUM ('INSERT', 'UPDATE', 'DELETE');
CREATE TYPE product_unit AS ENUM ('pcs', 'kg', 'l', 'm', 'pack');
```

### Tables

```sql
-- 1. role
id              SERIAL PRIMARY KEY
name            VARCHAR(50) UNIQUE NOT NULL
description     VARCHAR(200)

-- 2. user
id              SERIAL PRIMARY KEY
username        VARCHAR(50) UNIQUE NOT NULL
password_hash   VARCHAR(255) NOT NULL
full_name       VARCHAR(100) NOT NULL
email           VARCHAR(100) UNIQUE NOT NULL
role_id         INT NOT NULL REFERENCES role(id) ON DELETE RESTRICT
is_active       BOOLEAN DEFAULT TRUE NOT NULL
is_deleted      BOOLEAN DEFAULT FALSE NOT NULL
created_at      TIMESTAMP DEFAULT NOW() NOT NULL
updated_at      TIMESTAMP DEFAULT NOW() NOT NULL

-- 3. refresh_token
id              SERIAL PRIMARY KEY
user_id         INT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE
token_hash      VARCHAR(512) NOT NULL
expires_at      TIMESTAMP NOT NULL
is_revoked      BOOLEAN DEFAULT FALSE NOT NULL
device_info     VARCHAR(200)
created_at      TIMESTAMP DEFAULT NOW() NOT NULL

-- 4. warehouse
id              SERIAL PRIMARY KEY
name            VARCHAR(100) NOT NULL
address         VARCHAR(200) NOT NULL
city            VARCHAR(100) NOT NULL
capacity        DECIMAL(10,2) NOT NULL CHECK (capacity > 0)    -- total volume capacity (m³)
manager_id      INT REFERENCES "user"(id)
is_deleted      BOOLEAN DEFAULT FALSE NOT NULL
updated_at      TIMESTAMP DEFAULT NOW() NOT NULL

-- 5. storage_cell
id              SERIAL PRIMARY KEY
warehouse_id    INT NOT NULL REFERENCES warehouse(id) ON DELETE RESTRICT
name            VARCHAR(50) NOT NULL
max_capacity    DECIMAL(10,3) NOT NULL CHECK (max_capacity > 0)  -- volume limit (m³)
UNIQUE(warehouse_id, name)

-- 6. category
id              SERIAL PRIMARY KEY
name            VARCHAR(100) UNIQUE NOT NULL
description     VARCHAR(200)

-- 7. product  (10 fields)
id              SERIAL PRIMARY KEY
name            VARCHAR(150) NOT NULL
sku             VARCHAR(50) UNIQUE NOT NULL
barcode         VARCHAR(50) UNIQUE                               -- product-level barcode (EAN-13)
unit            product_unit NOT NULL
unit_volume     DECIMAL(10,4) NOT NULL CHECK (unit_volume > 0)   -- m³ per unit
min_stock_level DECIMAL(10,3) DEFAULT 0 NOT NULL                 -- reorder threshold
category_id     INT NOT NULL REFERENCES category(id) ON DELETE RESTRICT
description     VARCHAR(300)
is_deleted      BOOLEAN DEFAULT FALSE NOT NULL

-- 8. batch
id              SERIAL PRIMARY KEY
product_id      INT NOT NULL REFERENCES product(id) ON DELETE RESTRICT
purchase_price  DECIMAL(10,2) NOT NULL CHECK (purchase_price > 0)
manufacture_date DATE
expiry_date     DATE
created_at      TIMESTAMP DEFAULT NOW() NOT NULL

-- 9. stock  (composite PK)
batch_id        INT REFERENCES batch(id) ON DELETE RESTRICT
cell_id         INT REFERENCES storage_cell(id) ON DELETE RESTRICT
quantity        DECIMAL(10,3) NOT NULL CHECK (quantity >= 0)
updated_at      TIMESTAMP DEFAULT NOW() NOT NULL
PRIMARY KEY (batch_id, cell_id)

-- 10. counterparty
id              SERIAL PRIMARY KEY
name            VARCHAR(150) NOT NULL
type            counterparty_type NOT NULL
contact_person  VARCHAR(100)
phone           VARCHAR(20)
email           VARCHAR(100)
address         VARCHAR(200)
is_deleted      BOOLEAN DEFAULT FALSE NOT NULL
updated_at      TIMESTAMP DEFAULT NOW() NOT NULL

-- 11. document  (10 fields)
id              SERIAL PRIMARY KEY
type            document_type NOT NULL
status          document_status DEFAULT 'draft' NOT NULL
date_created    TIMESTAMP DEFAULT NOW() NOT NULL
closed_at       TIMESTAMP                                        -- set by trigger on completion or cancellation
warehouse_src_id INT REFERENCES warehouse(id)
warehouse_dst_id INT REFERENCES warehouse(id)
counterparty_id  INT REFERENCES counterparty(id)
user_id         INT NOT NULL REFERENCES "user"(id)
notes           VARCHAR(300)                                     -- also used for write_off reason

-- 12. document_detail
id              SERIAL PRIMARY KEY
document_id     INT NOT NULL REFERENCES document(id) ON DELETE CASCADE
batch_id        INT NOT NULL REFERENCES batch(id) ON DELETE RESTRICT
cell_src_id     INT REFERENCES storage_cell(id)
cell_dst_id     INT REFERENCES storage_cell(id)
quantity        DECIMAL(10,3) NOT NULL CHECK (quantity > 0)
price_per_unit  DECIMAL(10,2) NOT NULL CHECK (price_per_unit > 0)

-- 13. inventory
id              SERIAL PRIMARY KEY
warehouse_id    INT NOT NULL REFERENCES warehouse(id) ON DELETE RESTRICT
date_started    TIMESTAMP NOT NULL
date_completed  TIMESTAMP
status          inventory_status DEFAULT 'in_progress' NOT NULL
user_id         INT NOT NULL REFERENCES "user"(id)
notes           VARCHAR(300)

-- 14. inventory_line
id              SERIAL PRIMARY KEY
inventory_id    INT NOT NULL REFERENCES inventory(id) ON DELETE CASCADE
batch_id        INT NOT NULL REFERENCES batch(id) ON DELETE RESTRICT
cell_id         INT NOT NULL REFERENCES storage_cell(id) ON DELETE RESTRICT
expected_qty    DECIMAL(10,3) NOT NULL
actual_qty      DECIMAL(10,3)
discrepancy     DECIMAL(10,3) GENERATED ALWAYS AS (actual_qty - expected_qty) STORED

-- 15. log  (standard table, NO partitioning)
id              SERIAL PRIMARY KEY
user_id         INT REFERENCES "user"(id)
action_type     action_type NOT NULL
table_name      VARCHAR(50) NOT NULL
record_id       VARCHAR(100) NOT NULL                            -- supports composite PKs ("batch_id:cell_id")
action_time     TIMESTAMP DEFAULT NOW() NOT NULL
details         JSONB
ip_address      VARCHAR(45)
```

> **Excluded by design:** `notification` table, `max_weight` on `storage_cell`, `unit_weight` on `product`, `barcode` on `batch`. These are unnecessary for the project scope.
>
> **10-field constraint:** Per course requirements, every table has ≤ 10 columns. `product.updated_at` was removed; `document.completed_at`/`cancelled_at` were merged into `closed_at`; `document.write_off_reason` and `document.updated_at` were removed (write-off reasons go into `notes`).

### Soft Delete Strategy (Scoped)

Soft-delete (`is_deleted` flag) is applied **only** to these four entities where historical references must be preserved:

| Table | Why |
|---|---|
| `user` | Referenced by `document.user_id`, `log.user_id` — must remain for audit trail. |
| `product` | Referenced by `batch.product_id` — historical documents need the product name. |
| `counterparty` | Referenced by `document.counterparty_id` — historical documents need the counterparty. |
| `warehouse` | Referenced by `document.warehouse_src_id/dst_id` — historical documents need the warehouse. |

**All queries must filter `WHERE is_deleted = FALSE`** for these four tables (default scope).
All other entities use standard `ON DELETE RESTRICT` or `ON DELETE CASCADE`.

### Indexes (5 — academic requirement)

```sql
-- 1. Composite filter on the most-queried table: document list / filter views
CREATE INDEX idx_document_filter ON document(date_created, type, status);

-- 2. Parent → child join: load all detail lines for a document
CREATE INDEX idx_document_detail_doc ON document_detail(document_id);

-- 3. Cell-load view: JOIN stock → storage_cell (drives v_cell_load)
CREATE INDEX idx_stock_cell ON stock(cell_id);

-- 4. Product-stock aggregation: JOIN batch → product (drives v_product_stock)
CREATE INDEX idx_batch_product ON batch(product_id);

-- 5. Partial index on nullable column: expiring-batch dashboard widget
CREATE INDEX idx_batch_expiry ON batch(expiry_date) WHERE expiry_date IS NOT NULL;
```

### Views (standard SQL views only — NO materialized views)

```sql
-- v_cell_load: current cell utilization (volume only)
CREATE VIEW v_cell_load AS
SELECT
    sc.id            AS cell_id,
    sc.warehouse_id,
    sc.name          AS cell_name,
    sc.max_capacity,
    COALESCE(SUM(s.quantity * p.unit_volume), 0) AS current_load,
    sc.max_capacity - COALESCE(SUM(s.quantity * p.unit_volume), 0) AS free_capacity
FROM storage_cell sc
LEFT JOIN stock s ON s.cell_id = sc.id
LEFT JOIN batch b ON b.id = s.batch_id
LEFT JOIN product p ON p.id = b.product_id
GROUP BY sc.id;

-- v_product_stock: total stock per product per warehouse
CREATE VIEW v_product_stock AS
SELECT
    p.id             AS product_id,
    p.name           AS product_name,
    p.sku,
    p.unit,
    p.min_stock_level,
    w.id             AS warehouse_id,
    w.name           AS warehouse_name,
    SUM(s.quantity)  AS total_quantity,
    CASE WHEN SUM(s.quantity) <= p.min_stock_level THEN TRUE ELSE FALSE END AS is_low_stock
FROM stock s
JOIN batch b ON b.id = s.batch_id
JOIN product p ON p.id = b.product_id
JOIN storage_cell sc ON sc.id = s.cell_id
JOIN warehouse w ON w.id = sc.warehouse_id
WHERE p.is_deleted = FALSE
GROUP BY p.id, p.name, p.sku, p.unit, p.min_stock_level, w.id, w.name;
```

### Triggers

```
trg_update_stock:
  AFTER UPDATE OF status ON document
  Logic:
    On status → 'completed':
      1. Lock target stock rows with SELECT ... FOR UPDATE (prevents race conditions)
      2. Validate:
         - outbound/transfer/write_off: stock.quantity >= detail.quantity
         - inbound/transfer: free volume >= quantity × unit_volume (via v_cell_load)
      3. Execute:
         - inbound  → UPSERT stock on cell_dst (INSERT ON CONFLICT UPDATE quantity)
         - outbound → decrease stock on cell_src
         - transfer → decrease cell_src + increase cell_dst
         - write_off → decrease stock on cell_src
      4. Set closed_at = NOW()
    On status → 'cancelled' (from 'completed'):
      - Reverse all stock operations
      - Set closed_at = NOW()

trg_complete_inventory:
  AFTER UPDATE OF status ON inventory
  On 'completed': sets date_completed = NOW()

trg_audit_log:
  AFTER INSERT OR UPDATE OR DELETE on tables:
    document, document_detail, inventory, inventory_line, stock, product, batch, user
  Records: { old: row_before, new: row_after } as JSONB in log table
  record_id: composite keys stored as "batch_id:cell_id" for stock table
  IP sourced from: current_setting('app.current_ip', true)

trg_auto_updated_at:
  BEFORE UPDATE on: user, warehouse, counterparty, stock
  Sets updated_at = NOW()
```

### Stored Procedures

```
sp_create_document(
    p_type, p_warehouse_src_id, p_warehouse_dst_id,
    p_counterparty_id, p_user_id, p_notes,
    p_details JSONB  -- array of {batchId, cellSrcId, cellDstId, quantity, pricePerUnit}
)
  → Runs in a single transaction
  → Creates document + all document_detail rows atomically
  → Validates:
      - write_off type requires notes (used as write-off reason)
      - All referenced batch_id, cell_id must exist
      - inbound requires warehouse_dst_id + counterparty_id
      - outbound requires warehouse_src_id + counterparty_id
      - transfer requires both warehouse_src_id + warehouse_dst_id
  → On any validation failure → RAISE EXCEPTION (auto-rollback)
  → Returns: id of created document

sp_start_inventory(
    p_warehouse_id, p_user_id, p_notes,
    p_cell_ids INT[] DEFAULT NULL,
    p_category_ids INT[] DEFAULT NULL
)
  → Creates inventory record with status 'in_progress'
  → If cell_ids or category_ids provided → filters stock rows (partial inventory)
  → Otherwise → creates inventory_line for every stock row in the warehouse
  → Sets expected_qty = current stock.quantity for each line
  → Returns: id of created inventory

sp_adjust_stock_from_inventory(p_inventory_id)
  → Called after inventory is marked 'completed'
  → For each inventory_line WHERE discrepancy != 0:
      - Adjusts stock.quantity = actual_qty
      - Logs adjustment in the audit log
```

### Constraints Summary

```
ON DELETE RESTRICT: role, warehouse, product, category, counterparty, batch → stock, batch → document_detail
ON DELETE CASCADE:  document_detail → document, inventory_line → inventory, refresh_token → user

document: UPDATE/DELETE blocked when status != 'draft' (enforced via trigger or application service)
inventory_line: actual_qty writable only when parent inventory.status = 'in_progress'
document (write_off): notes required when type = 'write_off' (application-level validation)
Soft delete: filter is_deleted = FALSE for user, product, counterparty, warehouse
```

---

## API Contract

**Base URL:** `/api`
**Auth:** `httpOnly` Cookie containing JWT access token (15 min TTL)
**CSRF:** Double Submit Cookie (`XSRF-TOKEN` readable cookie + `X-XSRF-TOKEN` header)
**Error format:** `{ "error": string, "field": string | null, "code": string | null }`
**Pagination:** `?page=1&pageSize=20` → `{ items[], total, page, pageSize }`

### Endpoints

```
── Auth ──────────────────────────────────────────────────────
POST   /auth/login
POST   /auth/logout
POST   /auth/refresh
GET    /auth/me

── Users ─────────────────────────────────────────────────────
GET    /users                ?page&pageSize
GET    /users/{id}
POST   /users
PUT    /users/{id}
PATCH  /users/{id}/activate
DELETE /users/{id}                                   ← soft delete (sets is_deleted = true)

── Roles ─────────────────────────────────────────────────────
GET    /roles

── Warehouses ────────────────────────────────────────────────
GET    /warehouses           ?page&pageSize
GET    /warehouses/{id}
GET    /warehouses/{id}/cells
GET    /warehouses/{id}/stock
GET    /warehouses/{id}/cell-loads
POST   /warehouses
PUT    /warehouses/{id}
DELETE /warehouses/{id}                              ← soft delete

── Storage Cells ─────────────────────────────────────────────
GET    /cells/{id}
POST   /cells
PUT    /cells/{id}
DELETE /cells/{id}

── Categories ────────────────────────────────────────────────
GET    /categories
GET    /categories/{id}
POST   /categories
PUT    /categories/{id}
DELETE /categories/{id}

── Products ──────────────────────────────────────────────────
GET    /products             ?page&pageSize&category_id&search
GET    /products/{id}
GET    /products/{id}/batches
GET    /products/by-barcode/{barcode}
POST   /products
PUT    /products/{id}
DELETE /products/{id}                                ← soft delete

── Batches ───────────────────────────────────────────────────
GET    /batches              ?product_id&warehouse_id
GET    /batches/{id}
POST   /batches
DELETE /batches/{id}                                 ← admin only, RESTRICT if stock exists

── Stock ─────────────────────────────────────────────────────
GET    /stock                ?warehouse_id&product_id&cell_id
GET    /stock/low                                    ← returns products where qty <= min_stock_level

── Counterparties ────────────────────────────────────────────
GET    /counterparties       ?page&pageSize&type
GET    /counterparties/{id}
POST   /counterparties
PUT    /counterparties/{id}
DELETE /counterparties/{id}                          ← soft delete

── Documents ─────────────────────────────────────────────────
GET    /documents            ?type&status&warehouse_id&counterparty_id&date_from&date_to&page&pageSize
GET    /documents/{id}
POST   /documents                                    ← calls sp_create_document
PUT    /documents/{id}                               ← only when status = 'draft'
PATCH  /documents/{id}/complete
PATCH  /documents/{id}/cancel
DELETE /documents/{id}                               ← only when status = 'draft'
POST   /documents/{id}/details                       ← only when status = 'draft'
PUT    /documents/{id}/details/{did}                  ← only when status = 'draft'
DELETE /documents/{id}/details/{did}                  ← only when status = 'draft'

── Inventory ─────────────────────────────────────────────────
GET    /inventories          ?warehouse_id&status&date_from&date_to&page&pageSize
GET    /inventories/{id}
POST   /inventories                                  ← calls sp_start_inventory
PATCH  /inventories/{id}/complete                    ← calls sp_adjust_stock_from_inventory
PATCH  /inventories/{id}/cancel
GET    /inventories/{id}/lines
PUT    /inventories/{id}/lines/{lid}                  ← set actual_qty (only when status = 'in_progress')

── Reports ───────────────────────────────────────────────────
GET    /reports/stock-summary          ?warehouse_id&date_from&date_to
GET    /reports/cell-utilization       ?warehouse_id
GET    /reports/document-history       ?warehouse_id&date_from&date_to
GET    /reports/inventory-discrepancy  ?inventory_id
GET    /reports/low-stock              ?warehouse_id
GET    /reports/expiring-batches       ?days_ahead=30
GET    /reports/stock-summary/export
GET    /reports/document-history/export
GET    /reports/inventory-discrepancy/export

── Logs ──────────────────────────────────────────────────────
GET    /logs                 ?user_id&action_type&table_name&date_from&date_to&page&pageSize

── Dashboard ─────────────────────────────────────────────────
GET    /dashboard/summary
```

### Role Access Matrix

| Resource | admin | accountant | storekeeper |
|---|---|---|---|
| `/users` (read) | ✅ all | ✅ own profile only | ✅ own profile only |
| `/users` (write) | ✅ | ❌ | ❌ |
| `/warehouses` (read) | ✅ all | ✅ all | ✅ assigned warehouse only |
| `/warehouses` (write) | ✅ | ❌ | ❌ |
| `/products` (read) | ✅ | ✅ | ✅ |
| `/products` (write) | ✅ | ✅ | ❌ |
| `/counterparties` (read) | ✅ | ✅ | ✅ |
| `/counterparties` (write) | ✅ | ✅ | ❌ |
| `/documents` (create/edit) | ✅ | ✅ | ✅ own warehouse |
| `/documents` (complete/cancel) | ✅ | ❌ | ✅ own warehouse |
| `/inventories` | ✅ | ❌ | ✅ own warehouse |
| `/reports` | ✅ all | ✅ all | ✅ stock-summary only |
| `/logs` | ✅ | ❌ | ❌ |
| `/dashboard` | ✅ full | ✅ full | ✅ scoped to assigned warehouse |

---

## DTOs (Backend C# ↔ Frontend TypeScript)

> Every DTO below is shown in TypeScript syntax. The backend must have a matching C# class in `WarehouseSystem.Application/DTOs/`. Frontend interfaces live in `src/types/`.

### Auth

```typescript
// POST /auth/login — request body
interface LoginRequest {
  username: string;
  password: string;
}

// POST /auth/refresh — response (tokens are in cookies, not body)
interface RefreshResponse {
  expiresAt: string;   // ISO 8601
}

// GET /auth/me — response
interface CurrentUserResponse {
  id: number;
  username: string;
  fullName: string;
  email: string;
  role: string;
  isActive: boolean;
}
```

### Users

```typescript
interface UserSummary {
  id: number;
  username: string;
  fullName: string;
  email: string;
  role: string;
  isActive: boolean;
  createdAt: string;
}

interface UserDetailResponse {
  id: number;
  username: string;
  fullName: string;
  email: string;
  role: { id: number; name: string };
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface CreateUserRequest {
  username: string;
  password: string;
  fullName: string;
  email: string;
  roleId: number;
}

interface UpdateUserRequest {
  fullName: string;
  email: string;
  roleId: number;
}
```

### Warehouses

```typescript
interface WarehouseSummary {
  id: number;
  name: string;
  city: string;
  address: string;
  capacity: number;
  manager: { id: number; fullName: string } | null;
  cellCount: number;
  totalLoad: number;
}

interface WarehouseDetailResponse {
  id: number;
  name: string;
  address: string;
  city: string;
  capacity: number;
  manager: { id: number; fullName: string } | null;
  cells: StorageCellSummary[];
  updatedAt: string;
}

interface CreateWarehouseRequest {
  name: string;
  address: string;
  city: string;
  capacity: number;
  managerId: number | null;
}

interface UpdateWarehouseRequest {
  name: string;
  address: string;
  city: string;
  capacity: number;
  managerId: number | null;
}
```

### Storage Cells

```typescript
interface StorageCellSummary {
  id: number;
  name: string;
  maxCapacity: number;
  warehouseId: number;
}

interface StorageCellDetailResponse {
  id: number;
  name: string;
  maxCapacity: number;
  warehouse: { id: number; name: string };
  currentLoad: number;
  freeCapacity: number;
}

interface CreateStorageCellRequest {
  warehouseId: number;
  name: string;
  maxCapacity: number;
}

interface UpdateStorageCellRequest {
  name: string;
  maxCapacity: number;
}
```

### Categories

```typescript
interface CategoryResponse {
  id: number;
  name: string;
  description: string | null;
  productCount: number;
}

interface CreateCategoryRequest {
  name: string;
  description: string | null;
}

interface UpdateCategoryRequest {
  name: string;
  description: string | null;
}
```

### Products

```typescript
interface ProductSummary {
  id: number;
  name: string;
  sku: string;
  barcode: string | null;
  unit: string;
  unitVolume: number;
  minStockLevel: number;
  category: { id: number; name: string };
  totalStock: number;
  isLowStock: boolean;
}

interface ProductDetailResponse {
  id: number;
  name: string;
  sku: string;
  barcode: string | null;
  unit: string;
  unitVolume: number;
  minStockLevel: number;
  category: { id: number; name: string };
  description: string | null;
  batches: BatchSummary[];
}

interface CreateProductRequest {
  name: string;
  sku: string;
  barcode: string | null;
  unit: string;
  unitVolume: number;
  minStockLevel: number;
  categoryId: number;
  description: string | null;
}

interface UpdateProductRequest {
  name: string;
  sku: string;
  barcode: string | null;
  unit: string;
  unitVolume: number;
  minStockLevel: number;
  categoryId: number;
  description: string | null;
}
```

### Batches

```typescript
interface BatchSummary {
  id: number;
  product: { id: number; name: string; sku: string };
  purchasePrice: number;
  manufactureDate: string | null;
  expiryDate: string | null;
  createdAt: string;
  totalQuantity: number;
}

interface CreateBatchRequest {
  productId: number;
  purchasePrice: number;
  manufactureDate: string | null;
  expiryDate: string | null;
}
```

### Stock

```typescript
interface StockItem {
  product: { id: number; name: string; sku: string; unit: string };
  batch: { id: number; purchasePrice: number; expiryDate: string | null };
  cell: { id: number; name: string };
  quantity: number;
}

interface CellLoadItem {
  cellId: number;
  cellName: string;
  maxCapacity: number;
  currentLoad: number;
  freeCapacity: number;
  utilizationPercent: number;
}
```

### Counterparties

```typescript
interface CounterpartySummary {
  id: number;
  name: string;
  type: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
}

interface CounterpartyDetailResponse {
  id: number;
  name: string;
  type: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
}

interface CreateCounterpartyRequest {
  name: string;
  type: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
}

interface UpdateCounterpartyRequest {
  name: string;
  type: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
}
```

### Documents

```typescript
interface DocumentSummary {
  id: number;
  type: string;
  status: string;
  dateCreated: string;
  closedAt: string | null;
  warehouseSrc: { id: number; name: string } | null;
  warehouseDst: { id: number; name: string } | null;
  counterparty: { id: number; name: string } | null;
  author: { id: number; fullName: string };
  totalItems: number;
  totalAmount: number;
}

interface DocumentDetailResponse {
  id: number;
  type: string;
  status: string;
  dateCreated: string;
  closedAt: string | null;
  warehouseSrc: { id: number; name: string } | null;
  warehouseDst: { id: number; name: string } | null;
  counterparty: { id: number; name: string } | null;
  author: { id: number; fullName: string };
  notes: string | null;                              // also serves as write-off reason
  details: DocumentDetailItem[];
}

interface DocumentDetailItem {
  id: number;
  batch: {
    id: number;
    product: { id: number; name: string; sku: string; unit: string };
    purchasePrice: number;
    expiryDate: string | null;
  };
  cellSrc: { id: number; name: string } | null;
  cellDst: { id: number; name: string } | null;
  quantity: number;
  pricePerUnit: number;
  totalPrice: number;      // computed: quantity × pricePerUnit
}

interface CreateDocumentRequest {
  type: string;
  warehouseSrcId: number | null;
  warehouseDstId: number | null;
  counterpartyId: number | null;
  notes: string | null;                              // required for write_off type (serves as reason)
  details: CreateDocumentDetailItem[];
}

interface CreateDocumentDetailItem {
  batchId: number;
  cellSrcId: number | null;
  cellDstId: number | null;
  quantity: number;
  pricePerUnit: number;
}

interface UpdateDocumentRequest {
  warehouseSrcId: number | null;
  warehouseDstId: number | null;
  counterpartyId: number | null;
  notes: string | null;
}

interface AddDocumentDetailRequest {
  batchId: number;
  cellSrcId: number | null;
  cellDstId: number | null;
  quantity: number;
  pricePerUnit: number;
}

interface UpdateDocumentDetailRequest {
  cellSrcId: number | null;
  cellDstId: number | null;
  quantity: number;
  pricePerUnit: number;
}
```

### Inventory

```typescript
interface InventorySummary {
  id: number;
  warehouse: { id: number; name: string };
  dateStarted: string;
  dateCompleted: string | null;
  status: string;
  author: { id: number; fullName: string };
  totalLines: number;
  discrepancyCount: number;
}

interface InventoryDetailResponse {
  id: number;
  warehouse: { id: number; name: string };
  dateStarted: string;
  dateCompleted: string | null;
  status: string;
  author: { id: number; fullName: string };
  notes: string | null;
  lines: InventoryLineItem[];
}

interface InventoryLineItem {
  id: number;
  batch: {
    id: number;
    product: { id: number; name: string; sku: string; unit: string };
    expiryDate: string | null;
  };
  cell: { id: number; name: string };
  expectedQty: number;
  actualQty: number | null;
  discrepancy: number | null;
}

interface CreateInventoryRequest {
  warehouseId: number;
  notes: string | null;
  cellIds?: number[];
  categoryIds?: number[];
}

interface UpdateInventoryLineRequest {
  actualQty: number;
}
```

### Reports

```typescript
interface StockSummaryItem {
  product: { id: number; name: string; sku: string; unit: string };
  category: { id: number; name: string };
  warehouse: { id: number; name: string };
  cell: { id: number; name: string };
  batch: { id: number; purchasePrice: number; expiryDate: string | null };
  quantity: number;
  totalValue: number;   // quantity × purchasePrice
}

interface CellUtilizationItem {
  warehouse: { id: number; name: string };
  cell: { id: number; name: string };
  maxCapacity: number;
  currentLoad: number;
  freeCapacity: number;
  utilizationPercent: number;
}

interface DocumentHistoryItem {
  date: string;
  documentId: number;
  type: string;
  status: string;
  warehouseSrc: { id: number; name: string } | null;
  warehouseDst: { id: number; name: string } | null;
  counterparty: { id: number; name: string } | null;
  author: { id: number; fullName: string };
  product: { id: number; name: string; sku: string };
  quantity: number;
  amount: number;
}

interface DiscrepancyItem {
  product: { id: number; name: string; sku: string };
  cell: { id: number; name: string };
  expectedQty: number;
  actualQty: number;
  discrepancy: number;
  discrepancyValue: number;
}

interface LowStockItem {
  product: { id: number; name: string; sku: string; unit: string };
  warehouse: { id: number; name: string };
  totalQuantity: number;
  minStockLevel: number;
  deficit: number;       // minStockLevel - totalQuantity
}

interface ExpiringBatchItem {
  batchId: number;
  product: { id: number; name: string; sku: string };
  expiryDate: string;
  daysLeft: number;
  warehouse: { id: number; name: string };
  cell: { id: number; name: string };
  quantity: number;
}
```

### Dashboard

```typescript
interface DashboardSummaryResponse {
  warehouseCount: number;
  productCount: number;
  todayDocuments: number;
  activeInventories: number;
  expiringBatches: ExpiringBatchItem[];    // expiry_date < now + 30 days
  recentDocuments: DocumentSummary[];       // last 5
  lowStockItems: LowStockItem[];           // total_quantity <= min_stock_level
}
```

### Logs

```typescript
interface LogItem {
  id: number;
  user: { id: number; fullName: string } | null;
  actionType: string;
  tableName: string;
  recordId: string;
  actionTime: string;
  ipAddress: string | null;
  details: { old: Record<string, unknown> | null; new: Record<string, unknown> | null };
}
```

### Common

```typescript
interface ErrorResponse {
  error: string;
  field: string | null;
  code: string | null;
}

interface SuccessResponse {
  success: true;
  message: string;
}

interface PagedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
```

---

## Auth Strategy (Implementation Plan)

### Flow Diagram

```
┌─────────┐         ┌─────────┐         ┌───────────┐
│ Frontend │◄───────►│  API    │◄───────►│ Database  │
│ (React)  │         │ (.NET)  │         │ (Postgres)│
└─────────┘         └─────────┘         └───────────┘

1. LOGIN ──────────────────────────────────────────────
   Frontend: POST /auth/login { username, password }
   Backend:
     ├─ Validate credentials (BCrypt.Verify)
     ├─ Generate JWT (15 min, claims: userId, role)
     ├─ Generate refresh token (256-bit random, opaque)
     ├─ Store SHA256(refreshToken) in refresh_token table
     ├─ Set response cookies:
     │   ├─ access_token = JWT     (httpOnly, Secure, SameSite=Strict, Path=/)
     │   ├─ refresh_token = raw    (httpOnly, Secure, SameSite=Strict, Path=/api/auth)
     │   └─ XSRF-TOKEN = guid     (NOT httpOnly, Secure, SameSite=Strict, Path=/)
     └─ Return: { expiresAt }

2. AUTHENTICATED REQUEST ──────────────────────────────
   Frontend (Axios interceptor):
     ├─ Browser auto-sends httpOnly cookies (access_token, refresh_token)
     └─ Reads XSRF-TOKEN cookie → sends as X-XSRF-TOKEN header
   Backend:
     ├─ CsrfValidationMiddleware: validates X-XSRF-TOKEN header === XSRF-TOKEN cookie
     │   (skip for GET/HEAD/OPTIONS)
     ├─ JWT middleware: validates access_token cookie
     └─ IpAddressMiddleware: SET LOCAL app.current_ip = request.IP

3. TOKEN REFRESH ──────────────────────────────────────
   Frontend (Axios response interceptor):
     ├─ On 401 response → call POST /auth/refresh
     ├─ If refresh succeeds → retry original request
     └─ If refresh fails → redirect to /login
   Backend:
     ├─ Read refresh_token from httpOnly cookie
     ├─ Hash it, find in DB, check: not expired, not revoked
     ├─ ROTATE: revoke old token, issue new JWT + new refresh token
     └─ Set new cookies (same as login)

4. LOGOUT ─────────────────────────────────────────────
   Frontend: POST /auth/logout
   Backend:
     ├─ Revoke refresh token in DB (is_revoked = true)
     └─ Clear all three cookies

5. FORCED REVOCATION ──────────────────────────────────
   Admin deactivates user → DELETE FROM refresh_token WHERE user_id = X
   Password change → DELETE FROM refresh_token WHERE user_id = X
```

### Key Implementation Details

| Setting | Value |
|---|---|
| JWT signing algorithm | HS256 (symmetric, single-server) |
| JWT lifetime | 15 minutes |
| JWT claims | `sub` (userId), `role`, `iat`, `exp` |
| Refresh token format | 256-bit random, Base64-encoded |
| Refresh token storage | `SHA256(token)` in `refresh_token` table |
| Refresh token lifetime | 7 days |
| Refresh token rotation | One-time use — old token revoked on each refresh |
| Cookie: `access_token` | `httpOnly=true, Secure=true, SameSite=Strict, Path=/` |
| Cookie: `refresh_token` | `httpOnly=true, Secure=true, SameSite=Strict, Path=/api/auth` |
| Cookie: `XSRF-TOKEN` | `httpOnly=false, Secure=true, SameSite=Strict, Path=/` |
| Password hashing | BCrypt (work factor 12) |

### Frontend Axios Setup (pseudocode)

```typescript
// api/axiosInstance.ts
const api = axios.create({
  baseURL: '/api',
  withCredentials: true,  // sends cookies automatically
});

// Request interceptor: attach CSRF token
api.interceptors.request.use((config) => {
  if (['post', 'put', 'patch', 'delete'].includes(config.method!)) {
    const xsrfToken = getCookie('XSRF-TOKEN');
    config.headers['X-XSRF-TOKEN'] = xsrfToken;
  }
  return config;
});

// Response interceptor: auto-refresh on 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401 && !error.config._retry) {
      error.config._retry = true;
      await api.post('/auth/refresh');
      return api(error.config);          // retry original request
    }
    return Promise.reject(error);
  }
);
```

---

## Business Rules (Consolidated)

| # | Rule | Enforcement |
|---|---|---|
| 1 | Document editable/deletable only when `status = 'draft'` | Application service + trigger |
| 2 | On document completion: validate stock sufficiency (outbound/transfer/write_off) with row-level locking (`SELECT ... FOR UPDATE`) | `trg_update_stock` |
| 3 | On document completion: validate free cell volume (inbound/transfer): `free_capacity >= quantity × unit_volume` | `trg_update_stock` |
| 4 | Write-off documents require `notes` (used as write-off reason), no destination warehouse | Application service validation |
| 5 | `actual_qty` on inventory_line settable only when inventory `status = 'in_progress'` | Application service |
| 6 | Deletion of reference entities (role, warehouse, product, category, counterparty) blocked when related records exist | `ON DELETE RESTRICT` |
| 7 | Batches are immutable after creation; only admin can delete (if no stock/doc references) | Application service + `ON DELETE RESTRICT` |
| 8 | `discrepancy` in `inventory_line` is `GENERATED ALWAYS` — cannot be set manually | PostgreSQL DDL |
| 9 | IP address recorded via middleware: `SET LOCAL app.current_ip = '...'` before each DB call | `IpAddressMiddleware` |
| 10 | Partial inventory: `sp_start_inventory` accepts optional `cell_ids` and `category_ids` | Stored procedure |
| 11 | Low stock: `v_product_stock.total_quantity <= product.min_stock_level` | View + application logic |
| 12 | Soft delete for `user`, `product`, `counterparty`, `warehouse` — all queries filter `is_deleted = FALSE` | Application-level default scope |
| 13 | Stock concurrency: triggers use `SELECT ... FOR UPDATE` to prevent race conditions | `trg_update_stock` |
| 14 | Currency is assumed `UAH` system-wide (no multi-currency support) | Documented convention |

---

## Features Explicitly Excluded

> These were recommended in the architectural audit but are **out of scope** for this student project:

| Feature | Reason for Exclusion |
|---|---|
| **Table Partitioning** (log table) | Standard indexed table is sufficient at project scale |
| **Materialized Views** | Standard SQL views are performant enough for demonstration data volumes |
| **Universal Soft Delete** | Applied only to 4 entities that need it; others use `RESTRICT` |
| **Weight Limits** (`max_weight` on cell, `unit_weight` on product) | Focus on volume only to simplify validation logic |
| **Batch-level Barcodes** | Barcodes at product level only; simplifies scanning UI |
| **Multi-Currency / Tax** | Single currency (UAH), no VAT calculation |
| **Return Documents** (`return_in`, `return_out`) | Standard inbound/outbound/transfer/write_off covers course requirements |
| **Notification Table** | Out of scope — no real-time notification system |
