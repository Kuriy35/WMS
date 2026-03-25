-- =============================================================================
-- 01_schema.sql  -  Warehouse Management System
-- PostgreSQL 15+  |  Run on a clean database
-- =============================================================================

-- ---------------------------------------------------------------------------
-- ENUMS
-- ---------------------------------------------------------------------------
CREATE TYPE user_role         AS ENUM ('admin', 'accountant', 'storekeeper');
CREATE TYPE counterparty_type AS ENUM ('supplier', 'customer');
CREATE TYPE document_type     AS ENUM ('inbound', 'outbound', 'transfer', 'write_off');
CREATE TYPE document_status   AS ENUM ('draft', 'completed', 'cancelled');
CREATE TYPE inventory_status  AS ENUM ('in_progress', 'completed', 'cancelled');
CREATE TYPE action_type       AS ENUM ('INSERT', 'UPDATE', 'DELETE');
CREATE TYPE product_unit      AS ENUM ('pcs', 'kg', 'l', 'm', 'pack', 'm3');

-- ---------------------------------------------------------------------------
-- TABLE 1: role
-- ---------------------------------------------------------------------------
CREATE TABLE role (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(50)  UNIQUE NOT NULL,
    description VARCHAR(200)
);

-- ---------------------------------------------------------------------------
-- TABLE 2: app_user
-- Reserved word - must always be quoted.
-- ---------------------------------------------------------------------------
CREATE TABLE app_user (
    id            SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    full_name     VARCHAR(100) NOT NULL,
    email         VARCHAR(100) UNIQUE NOT NULL,
    role_id       INT          NOT NULL REFERENCES role(id) ON DELETE RESTRICT,
    is_deleted    BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMP    NOT NULL DEFAULT NOW(),
    is_system     BOOLEAN      NOT NULL DEFAULT FALSE,
    phone         VARCHAR(20)
);

-- ---------------------------------------------------------------------------
-- TABLE 3: refresh_token
-- ---------------------------------------------------------------------------
CREATE TABLE refresh_token (
    id          SERIAL PRIMARY KEY,
    user_id     INT          NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT,
    token_hash  VARCHAR(512) NOT NULL,
    expires_at  TIMESTAMP    NOT NULL,
    is_revoked  BOOLEAN      NOT NULL DEFAULT FALSE,
    device_info VARCHAR(200),
    created_at  TIMESTAMP    NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- TABLE 4: warehouse
-- ---------------------------------------------------------------------------
CREATE TABLE warehouse (
    id         SERIAL PRIMARY KEY,
    name       VARCHAR(100) NOT NULL,
    address    VARCHAR(200) NOT NULL,
    city       VARCHAR(100) NOT NULL,
    manager_id INT REFERENCES app_user(id),
    is_deleted BOOLEAN   NOT NULL DEFAULT FALSE
);

-- ---------------------------------------------------------------------------
-- TABLE 5: storage_cell
-- ---------------------------------------------------------------------------
CREATE TABLE storage_cell (
    id           SERIAL PRIMARY KEY,
    warehouse_id INT           NOT NULL REFERENCES warehouse(id) ON DELETE RESTRICT,
    name         VARCHAR(50)   NOT NULL,
    max_capacity DECIMAL(10,3) NOT NULL CHECK (max_capacity > 0),
    UNIQUE (warehouse_id, name)
);

-- ---------------------------------------------------------------------------
-- TABLE 6: category
-- ---------------------------------------------------------------------------
CREATE TABLE category (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(100) UNIQUE NOT NULL,
    description VARCHAR(200)
);

-- ---------------------------------------------------------------------------
-- TABLE 7: product  (10 fields - no description, no updated_at)
-- ---------------------------------------------------------------------------
CREATE TABLE product (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(150)  NOT NULL,
    sku             VARCHAR(50)   UNIQUE NOT NULL,
    barcode         VARCHAR(50)   UNIQUE,
    unit            product_unit  NOT NULL,
    unit_volume     DECIMAL(10,4) NOT NULL CHECK (unit_volume > 0),
    min_stock_level DECIMAL(10,3) NOT NULL DEFAULT 0,
    category_id     INT           NOT NULL REFERENCES category(id) ON DELETE RESTRICT,
    description     VARCHAR(300),
    is_deleted      BOOLEAN       NOT NULL DEFAULT FALSE
);

-- ---------------------------------------------------------------------------
-- TABLE 8: batch
-- ---------------------------------------------------------------------------
CREATE TABLE batch (
    id               SERIAL PRIMARY KEY,
    product_id       INT           NOT NULL REFERENCES product(id) ON DELETE RESTRICT,
    purchase_price   DECIMAL(10,2) NOT NULL CHECK (purchase_price >= 0),
    manufacture_date DATE,
    expiry_date      DATE,
    reserved_quantity DECIMAL(12,3) NOT NULL DEFAULT 0,
    created_at       TIMESTAMP     NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- TABLE 9: stock  (composite PK)
-- ---------------------------------------------------------------------------
CREATE TABLE stock (
    batch_id   INT           NOT NULL REFERENCES batch(id)        ON DELETE RESTRICT,
    cell_id    INT           NOT NULL REFERENCES storage_cell(id) ON DELETE RESTRICT,
    quantity   DECIMAL(10,3) NOT NULL CHECK (quantity >= 0),
    updated_at TIMESTAMP     NOT NULL DEFAULT NOW(),
    PRIMARY KEY (batch_id, cell_id)
);

-- ---------------------------------------------------------------------------
-- TABLE 10: counterparty
-- ---------------------------------------------------------------------------
CREATE TABLE counterparty (
    id             SERIAL PRIMARY KEY,
    name           VARCHAR(150)      NOT NULL,
    type           counterparty_type NOT NULL,
    contact_person VARCHAR(100),
    phone          VARCHAR(20),
    email          VARCHAR(100),
    address        VARCHAR(200),
    is_deleted     BOOLEAN   NOT NULL DEFAULT FALSE,
    updated_at     TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- TABLE 11: document  (10 fields - closed_at replaces completed/cancelled_at)
-- ---------------------------------------------------------------------------
CREATE TABLE document (
    id               SERIAL PRIMARY KEY,
    type             document_type   NOT NULL,
    status           document_status NOT NULL DEFAULT 'draft',
    date_created     TIMESTAMP       NOT NULL DEFAULT NOW(),
    closed_at        TIMESTAMP,
    warehouse_src_id INT REFERENCES warehouse(id) ON DELETE RESTRICT,
    warehouse_dst_id INT REFERENCES warehouse(id) ON DELETE RESTRICT,
    counterparty_id  INT REFERENCES counterparty(id) ON DELETE RESTRICT,
    user_id          INT NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT,
    notes            VARCHAR(300)
);

-- ---------------------------------------------------------------------------
-- TABLE 12: document_detail
-- ---------------------------------------------------------------------------
CREATE TABLE document_detail (
    id            SERIAL PRIMARY KEY,
    document_id   INT           NOT NULL REFERENCES document(id)       ON DELETE CASCADE,
    batch_id      INT           NOT NULL REFERENCES batch(id)          ON DELETE RESTRICT,
    cell_src_id   INT           REFERENCES storage_cell(id),
    cell_dst_id   INT           REFERENCES storage_cell(id),
    quantity      DECIMAL(10,3) NOT NULL CHECK (quantity > 0),
    price_per_unit DECIMAL(10,2) NOT NULL CHECK (price_per_unit > 0)
);

-- ---------------------------------------------------------------------------
-- TABLE 13: inventory
-- ---------------------------------------------------------------------------
CREATE TABLE inventory (
    id             SERIAL PRIMARY KEY,
    warehouse_id   INT              NOT NULL REFERENCES warehouse(id) ON DELETE RESTRICT,
    date_started   TIMESTAMP        NOT NULL,
    date_completed TIMESTAMP,
    status         inventory_status NOT NULL DEFAULT 'in_progress',
    user_id        INT              NOT NULL REFERENCES app_user(id),
    notes          VARCHAR(300)
);

-- ---------------------------------------------------------------------------
-- TABLE 14: inventory_line
-- discrepancy is a GENERATED column - cannot be set manually.
-- ---------------------------------------------------------------------------
CREATE TABLE inventory_line (
    id           SERIAL PRIMARY KEY,
    inventory_id INT           NOT NULL REFERENCES inventory(id)    ON DELETE CASCADE,
    batch_id     INT           NOT NULL REFERENCES batch(id)        ON DELETE RESTRICT,
    cell_id      INT           NOT NULL REFERENCES storage_cell(id) ON DELETE RESTRICT,
    expected_qty DECIMAL(10,3) NOT NULL,
    actual_qty   DECIMAL(10,3),
    discrepancy  DECIMAL(10,3) GENERATED ALWAYS AS (actual_qty - expected_qty) STORED
);

-- ---------------------------------------------------------------------------
-- TABLE 15: log  (standard indexed table - NO partitioning)
-- ---------------------------------------------------------------------------
CREATE TABLE log (
    id          SERIAL PRIMARY KEY,
    user_id     INT          REFERENCES app_user(id),
    action_type action_type  NOT NULL,
    table_name  VARCHAR(50)  NOT NULL,
    record_id   VARCHAR(100) NOT NULL,
    action_time TIMESTAMP    NOT NULL DEFAULT NOW(),
    details     JSONB,
    ip_address  VARCHAR(45)
);

-- =============================================================================
-- INDEXES  (5 - academic requirement: 3-5 indexes)
-- =============================================================================

-- 1. Composite filter on the most-queried table: document list views
--    Covers: date range + type + status filters simultaneously
CREATE INDEX idx_document_filter ON document(date_created, type, status);

-- 2. Parent → child join: loading all detail lines for a document
CREATE INDEX idx_document_detail_doc ON document_detail(document_id);

-- 3. Cell-load view: JOIN stock → storage_cell (drives v_cell_load)
CREATE INDEX idx_stock_cell ON stock(cell_id);

-- 4. Product-stock aggregation: JOIN batch → product (drives v_product_stock)
CREATE INDEX idx_batch_product ON batch(product_id);

-- 5. Partial index on nullable column: expiring-batch dashboard widget
--    Only indexes rows that actually have an expiry date (smaller, faster)
CREATE INDEX idx_batch_expiry ON batch(expiry_date) WHERE expiry_date IS NOT NULL;

