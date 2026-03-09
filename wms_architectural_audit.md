# WMS Architectural Audit Report

---

## 1. Critical Issues
> Items that **will break the system** or **cause data loss** if left unaddressed.

---

### 1.1 Race Conditions in `trg_update_stock` (Concurrency)

**Problem:** The trigger fires `AFTER UPDATE OF status ON document`. When two concurrent transactions attempt to complete documents that draw from the same `stock(batch_id, cell_id)` row, both may read the *same* pre-update quantity, pass the `quantity >= needed` check, and then both decrement — resulting in **negative stock**.

PostgreSQL row-level locks are *not* automatically acquired by a trigger reading a different table.

**Fix — two layers:**

1. **`SELECT ... FOR UPDATE` inside the trigger:** Before checking and modifying `stock`, lock the target rows:
   ```sql
   SELECT quantity INTO v_qty
   FROM stock
   WHERE batch_id = detail.batch_id AND cell_id = detail.cell_src_id
   FOR UPDATE;
   ```
2. **Serializable isolation or advisory locks for high-frequency paths:** For warehouses processing >100 documents/min on the same cells, wrap `sp_create_document` + status update in `SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;` or use `pg_advisory_xact_lock(cell_id)`.

> [!CAUTION]
> Without this fix, outbound and transfer operations **will** produce negative stock under concurrent load.

---

### 1.2 Missing `UNIQUE(warehouse_id, name)` on `storage_cell`

**Problem:** The current schema allows two cells in the same warehouse to have identical names (e.g., two cells named `A-01-01` in the same warehouse). This will cause confusion in the UI and during barcode scanning.

**Fix:**
```sql
ALTER TABLE storage_cell ADD CONSTRAINT uq_cell_warehouse_name UNIQUE (warehouse_id, name);
```

---

### 1.3 No `updated_at` Column Anywhere

**Problem:** There is no `updated_at` timestamp on any table. This makes it impossible to:
- Implement optimistic concurrency (ETag / `If-Unmodified-Since`).
- Debug when a record was last modified.
- Build incremental sync for mobile clients.

**Fix:** Add `updated_at TIMESTAMP DEFAULT NOW() NOT NULL` to at least `document`, `stock`, `product`, `warehouse`, `user`, `counterparty`. Use a simple trigger or EF Core `SaveChanges` override to auto-update it.

---

### 1.4 Trigger-Based Stock Updates Are Invisible to EF Core Change Tracker

**Problem:** When the application calls `UPDATE document SET status = 'completed'`, the trigger mutates `stock` rows *inside the database*. EF Core's in-memory `DbContext` **does not know** about these side-effect changes. If any subsequent code in the same request reads `stock` from the context, it will see stale data.

**Fix:**
- After calling `SaveChangesAsync()` for the document status update, call `context.ChangeTracker.Clear()` or explicitly reload any stock entities before using them.
- Document this clearly in the repository layer as a developer note.

---

### 1.5 `document` Has No `completed_at` / `cancelled_at` Timestamp

**Problem:** `date_created` is recorded, but the time when the document was actually completed or cancelled is not. This is critical for financial reporting, SLA tracking, and accurate audit trails.

**Fix:**
```sql
ALTER TABLE document ADD COLUMN completed_at TIMESTAMP;
ALTER TABLE document ADD COLUMN cancelled_at TIMESTAMP;
```
Set these in the trigger when status transitions occur.

---

### 1.6 `record_id INT` in `log` Table Cannot Handle Composite PKs

**Problem:** The `stock` table has a **composite PK** `(batch_id, cell_id)`, but `log.record_id` is a single `INT`. The audit trigger for the `stock` table cannot correctly reference which row was changed.

**Fix:** Change `record_id` to `VARCHAR(100)` or `TEXT` and store composite keys as `"batch_id:cell_id"`, or add a separate `record_id_secondary INT` column, or (best) use the JSONB `details` field to always contain the full PK. Update the audit trigger accordingly.

---

## 2. Optimization Suggestions
> Architecture, DB performance, and code patterns.

---

### 2.1 JSONB Audit Log — Partitioning Strategy

**Problem:** The `log` table will grow unboundedly. JSONB columns are expensive to scan, and the table will become the largest in the system.

**Recommendations:**
1. **Range-partition by `action_time`** (monthly or quarterly):
   ```sql
   CREATE TABLE log (
       ...
   ) PARTITION BY RANGE (action_time);
   
   CREATE TABLE log_2026_q1 PARTITION OF log
       FOR VALUES FROM ('2026-01-01') TO ('2026-04-01');
   ```
2. **Add a GIN index on `details`** only if you plan to query *inside* the JSONB:
   ```sql
   CREATE INDEX idx_log_details ON log USING GIN (details);
   ```
3. **Archival policy:** Move partitions older than 1 year to cold storage or compressed tablespace.
4. **Consider `JSONB` compression:** PostgreSQL 14+ supports TOAST compression with LZ4 (`ALTER TABLE log ALTER COLUMN details SET COMPRESSION lz4;`).

---

### 2.2 View Performance — `v_product_stock`

**Problem:** This view performs a 4-table JOIN (`stock → batch → product → storage_cell → warehouse`) and groups by 6 columns. With growing data, dashboard queries hitting this view will degrade.

**Recommendations:**
1. **Materialized View** for the dashboard:
   ```sql
   CREATE MATERIALIZED VIEW mv_product_stock AS
   SELECT ... -- same query
   WITH DATA;
   
   CREATE UNIQUE INDEX ON mv_product_stock (product_id, warehouse_id);
   ```
   Refresh it after document completion via `REFRESH MATERIALIZED VIEW CONCURRENTLY mv_product_stock;`.
2. **Ensure covering indexes:**
   ```sql
   CREATE INDEX idx_stock_batch_cell ON stock(batch_id, cell_id) INCLUDE (quantity);
   CREATE INDEX idx_batch_product_id ON batch(product_id) INCLUDE (id);
   ```

---

### 2.3 View Performance — `v_cell_load`

**Same pattern** as above — 3-table JOIN with aggregation. For dashboards showing warehouse utilization heatmaps, this will be slow.

**Additional concern:** The `unit_volume` field is a single scalar. This means a 0.5 m³ item is assumed to always occupy exactly 0.5 m³, regardless of how it's stacked or oriented. This is acceptable for a coursework system but insufficient for a real 3D WMS (see §3 Missing Features).

---

### 2.4 Missing Indexes

The current index set is minimal. Add:

| Index | Purpose |
|---|---|
| `idx_stock_batch ON stock(batch_id)` | Joins from `batch` → `stock` |
| `idx_user_role ON "user"(role_id)` | Role-based filtering |
| `idx_warehouse_manager ON warehouse(manager_id)` | Manager lookups |
| `idx_document_warehouse_src ON document(warehouse_src_id)` | Warehouse-scoped doc queries |
| `idx_document_warehouse_dst ON document(warehouse_dst_id)` | Transfer destination queries |
| `idx_document_user ON document(user_id)` | User's document history |
| `idx_document_counterparty ON document(counterparty_id)` | Counterparty document queries |
| `idx_inventory_warehouse ON inventory(warehouse_id)` | Inventory by warehouse |
| `idx_inventory_line_inv ON inventory_line(inventory_id)` | Lines for a given inventory |
| `idx_inventory_line_cell ON inventory_line(cell_id)` | Cell-scoped inventory lookup |
| `idx_log_table_record ON log(table_name, record_id)` | "Show all changes to record X" |
| `idx_batch_expiry ON batch(expiry_date) WHERE expiry_date IS NOT NULL` | Expiring batch dashboard widget |
| `idx_product_category ON product(category_id)` | Category-filtered product lists |

---

### 2.5 Folder Structure — Clean Architecture Gaps

**Current structure** is close to Clean Architecture but has a flaw:

- `WarehouseSystem.Services` exists as a separate project, but there is *no clear interface layer* — `Core` contains `Interfaces/` but there is no `Application` layer separating use cases from domain entities.

**Recommended structure (DDD-flavored Clean Architecture):**

```
WarehouseSystem.Domain/         ← Entities, Value Objects, Domain Events, Enums
WarehouseSystem.Application/    ← Use Cases (CQRS Commands/Queries), DTOs, Interfaces, Validators
WarehouseSystem.Infrastructure/ ← EF Core, Repositories, External Services
WarehouseSystem.API/            ← Controllers, Middleware, Filters, Program.cs
```

Move DTOs to `Application`, keep entities in `Domain`, and define service interfaces in `Application`.

---

### 2.6 Auth Strategy — JWT Refresh Token & CSRF

**Current spec:** JWT in httpOnly Cookie. This is a good baseline but incomplete.

**Required additions:**

| Concern | Implementation |
|---|---|
| **Refresh Token** | Store a `refresh_token` (opaque, 256-bit random) in a `refresh_token` table with `user_id`, `token_hash`, `expires_at`, `is_revoked`, `device_info`. Issue alongside JWT. Endpoint: `POST /auth/refresh`. Rotate on each use (one-time use tokens). |
| **CSRF Protection** | Since JWT is in a cookie, the browser will auto-send it. Use the **Double Submit Cookie** pattern: on login, set a second non-httpOnly cookie `XSRF-TOKEN`. Frontend reads it and sends it as `X-XSRF-TOKEN` header. Backend middleware validates header === cookie. |
| **Token Revocation** | On logout, revoke the refresh token. JWTs are short-lived (15 min) so they expire naturally. For forced revocation, maintain a small in-memory blacklist or use a `jti` claim + Redis. |
| **Sliding Expiration** | Refresh tokens valid for 7 days. If a refresh token is used, issue a new JWT (15 min) + new refresh token (7 days, old one revoked). |

**Missing endpoint:** `POST /auth/refresh` — must be added to the API contract.

---

### 2.7 RBAC Matrix Issues

| Issue | Detail |
|---|---|
| **Storekeepers cannot create documents** | In a real warehouse, storekeepers *do* create receiving (inbound) and shipping (outbound) documents. The current model forbids this — only admin and accountant can create/edit. This is unrealistic. |
| **Storekeepers can complete/cancel but cannot read reports** | If a storekeeper completes a document, they should be able to view at least the stock summary report to verify the result. |
| **No read-only access distinction** | All three roles can read all GET endpoints implicitly, but this isn't stated. Make it explicit. |

**Recommended revised matrix:**

| Resource | admin | accountant | storekeeper |
|---|---|---|---|
| /users (read) | ✅ | ✅ own | ✅ own |
| /users (write) | ✅ | ❌ | ❌ |
| /warehouses (write) | ✅ | ❌ | ❌ |
| /products (read) | ✅ | ✅ | ✅ |
| /products (write) | ✅ | ✅ | ❌ |
| /counterparties | ✅ | ✅ | ✅ read |
| /documents (create/edit) | ✅ | ✅ | ✅ own warehouse |
| /documents (complete/cancel) | ✅ | ❌ | ✅ own warehouse |
| /inventories | ✅ | ❌ | ✅ own warehouse |
| /reports | ✅ | ✅ | ✅ stock-summary only |
| /logs | ✅ | ❌ | ❌ |
| /dashboard | ✅ | ✅ | ✅ scoped |

---

### 2.8 API/DTO Consistency Gaps

| Issue | Detail |
|---|---|
| `PATCH /inventories/{id}/cancel` | No handling in DTOs or business rules. What happens to `inventory_line` records? They should be preserved for audit. |
| `PUT /documents/{id}` | `UpdateDocumentRequest` does not include `notes`. It includes `warehouseSrcId`, `warehouseDstId`, `counterpartyId`, `notes` — confirmed OK. |
| `UpdateUserRequest` | Missing `isActive`. The `PATCH /users/{id}/activate` endpoint handles toggling, but `PUT` should not allow setting it (good). Confirm this is intentional. |
| Missing `POST /auth/refresh` | See §2.6. |
| `DashboardSummaryResponse.lowStockItems` uses `StockItem` | `StockItem` is defined under Warehouses — it contains `cell` and `batch` info. For a dashboard "low stock" alert, you likely want a simpler type with `product`, `warehouse`, `totalQuantity`, `minThreshold`. Low stock needs a threshold definition, which is missing entirely (see §3). |
| `DELETE /batches/{id}` | Business rule says batches are immutable and only admin can delete. The DTO section has no `BatchDetailResponse` — only `BatchSummary`. Consider if deletion should cascade or restrict on `stock`/`document_detail` references. |

---

## 3. Missing Features
> Functionality standard in WMS but missing from this spec.

---

### 3.1 Low Stock Threshold / Reorder Point

**Issue:** The dashboard references `lowStockItems` but there is no `min_stock_level` or `reorder_point` field on `product` or `warehouse`. Without it, the system cannot determine what "low stock" means.

**Fix:** Add to `product`:
```sql
min_stock_level DECIMAL(10,3) DEFAULT 0 NOT NULL
```

---

### 3.2 Stock Return (Reverse Logistics)

**Issue:** There is no `return` document type. In real warehouses, customers return goods and suppliers accept defective returns. The current `inbound`/`outbound`/`transfer` triplet does not model this.

**Fix:** Add `'return_in'` and `'return_out'` to the `document_type` enum, or handle returns as standard inbound/outbound with a `is_return BOOLEAN DEFAULT FALSE` flag on `document`.

---

### 3.3 Partial Inventory Counts

**Issue:** The current inventory model creates lines for *every* `stock` row in a warehouse. There is no way to do a partial/cycle count targeting specific cells or product categories.

**Fix:** Add optional filter parameters to `sp_start_inventory`:
```sql
sp_start_inventory(warehouse_id, user_id, notes, cell_ids INT[] DEFAULT NULL, category_ids INT[] DEFAULT NULL)
```
Only create `inventory_line` rows matching the filter.

---

### 3.4 Expired Batch Disposal

**Issue:** The dashboard shows `expiringBatches`, but there is no workflow to *dispose* of expired stock. You need a `'disposal'` or `'write_off'` document type.

**Fix:** Add `'write_off'` to `document_type` enum with logic: reduces stock without requiring a counterparty or destination warehouse. Add `write_off_reason VARCHAR(200)` to `document`.

---

### 3.5 Weight & Stackability (3D Space Management)

**Issue:** `unit_volume DECIMAL(10,4)` is a single scalar representing cubic volume. This does not account for:
- **Weight limits** per cell/shelf.
- **Stackability** — fragile items cannot be stacked.
- **Dimensional constraints** — a long pipe may not fit in a short cell.

**Minimum viable fix for a coursework system:**
- Add `unit_weight DECIMAL(10,3)` to `product`.
- Add `max_weight DECIMAL(10,2)` to `storage_cell`.
- Validate `SUM(quantity * unit_weight) <= max_weight` alongside the volume check.

**For a production system:** Introduce `width`, `height`, `depth` to both `product` and `storage_cell`, and use bin-packing heuristics.

---

### 3.6 Barcode / Scanning Integration Point

**Issue:** `product.barcode` exists, and `GET /products/by-barcode/{barcode}` is defined, but there is no batch-level barcode (e.g., lot barcode on a pallet label). Real scanning workflows scan a *batch label*, not just a product barcode.

**Fix:** Add `barcode VARCHAR(100)` to `batch` (GS1-128 or internal format).

---

### 3.7 Multi-Currency / Tax

**Issue:** `purchase_price` and `price_per_unit` have no currency. For a single-currency system this is fine, but it should be explicitly documented. No tax/VAT fields exist.

**Fix (minimal):** Add a `currency CHAR(3) DEFAULT 'UAH'` to `document` or define it as a system-wide constant. For VAT: add `vat_rate DECIMAL(4,2)` and `vat_amount DECIMAL(10,2)` to `document_detail`.

---

### 3.8 Missing `POST /auth/refresh` Endpoint

As noted in §2.6 — this is a standard requirement for JWT-based auth. Without it, users are forced to re-login every time the access token expires.

---

### 3.9 Frontend State Management

**Issue:** The frontend structure shows `context/` and `hooks/` but does not specify a state management strategy. For a data-heavy WMS, you need:
- **Server state:** React Query / TanStack Query for caching, pagination, and background refetching.
- **Client state:** React Context for auth/theme, or Zustand for more complex UI state.

---

### 3.10 Soft Delete Strategy

**Issue:** All deletes are hard deletes constrained by `ON DELETE RESTRICT`. In a production WMS, you almost never want to hard-delete a product, counterparty, or user. You want `is_deleted BOOLEAN DEFAULT FALSE` + scoped queries.

**Fix:** Add `is_deleted` and `deleted_at` to `product`, `counterparty`, `user`, `warehouse`. Adjust all queries to filter `WHERE is_deleted = FALSE`.

---

## 4. Summary Matrix

| Area | Critical | Optimization | Missing |
|---|---|---|---|
| Stock concurrency (race condition) | ✅ | | |
| Composite PK in audit log | ✅ | | |
| Missing `updated_at` | ✅ | | |
| Missing `completed_at` on document | ✅ | | |
| Unique constraint on cell name per warehouse | ✅ | | |
| EF Core change tracker stale data | ✅ | | |
| Log table partitioning | | ✅ | |
| Materialized views for dashboard | | ✅ | |
| Additional indexes (14 suggested) | | ✅ | |
| Clean Architecture layering | | ✅ | |
| JWT refresh tokens + CSRF | | ✅ | |
| RBAC matrix corrections | | ✅ | |
| Low stock threshold | | | ✅ |
| Return documents | | | ✅ |
| Partial inventory counts | | | ✅ |
| Write-off / disposal | | | ✅ |
| Weight limits per cell | | | ✅ |
| Batch-level barcode | | | ✅ |
| Soft delete strategy | | | ✅ |
| Frontend state management | | | ✅ |
