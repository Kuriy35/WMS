CREATE TYPE user_role         AS ENUM ('admin', 'accountant', 'storekeeper');
CREATE TYPE counterparty_type AS ENUM ('supplier', 'customer');
CREATE TYPE document_type     AS ENUM ('inbound', 'outbound', 'transfer', 'write_off');
CREATE TYPE document_status   AS ENUM ('draft', 'completed', 'cancelled');
CREATE TYPE inventory_status  AS ENUM ('in_progress', 'completed', 'cancelled');
CREATE TYPE action_type       AS ENUM ('INSERT', 'UPDATE', 'DELETE');
CREATE TYPE product_unit      AS ENUM ('pcs', 'kg', 'l', 'm', 'pack', 'm3');

CREATE TABLE role (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(50)  UNIQUE NOT NULL,
    description VARCHAR(200)
);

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

CREATE TABLE refresh_token (
    id          SERIAL PRIMARY KEY,
    user_id     INT          NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT,
    token_hash  VARCHAR(512) NOT NULL,
    expires_at  TIMESTAMP    NOT NULL,
    is_revoked  BOOLEAN      NOT NULL DEFAULT FALSE,
    device_info VARCHAR(200),
    created_at  TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE TABLE warehouse (
    id         SERIAL PRIMARY KEY,
    name       VARCHAR(100) NOT NULL,
    address    VARCHAR(200) NOT NULL,
    city       VARCHAR(100) NOT NULL,
    manager_id INT REFERENCES app_user(id),
    is_deleted BOOLEAN   NOT NULL DEFAULT FALSE
);

CREATE TABLE storage_cell (
    id           SERIAL PRIMARY KEY,
    warehouse_id INT           NOT NULL REFERENCES warehouse(id) ON DELETE RESTRICT,
    name         VARCHAR(50)   NOT NULL,
    max_capacity DECIMAL(10,3) NOT NULL CHECK (max_capacity > 0),
    UNIQUE (warehouse_id, name)
);

CREATE TABLE category (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(100) UNIQUE NOT NULL,
    description VARCHAR(200)
);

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

CREATE TABLE batch (
    id               SERIAL PRIMARY KEY,
    product_id       INT           NOT NULL REFERENCES product(id) ON DELETE RESTRICT,
    purchase_price   DECIMAL(10,2) NOT NULL CHECK (purchase_price >= 0),
    manufacture_date DATE,
    expiry_date      DATE,
    reserved_quantity DECIMAL(12,3) NOT NULL DEFAULT 0,
    created_at       TIMESTAMP     NOT NULL DEFAULT NOW()
);

CREATE TABLE stock (
    batch_id   INT           NOT NULL REFERENCES batch(id)        ON DELETE RESTRICT,
    cell_id    INT           NOT NULL REFERENCES storage_cell(id) ON DELETE RESTRICT,
    quantity   DECIMAL(10,3) NOT NULL CHECK (quantity >= 0),
    updated_at TIMESTAMP     NOT NULL DEFAULT NOW(),
    PRIMARY KEY (batch_id, cell_id)
);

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

CREATE TABLE document_detail (
    id            SERIAL PRIMARY KEY,
    document_id   INT           NOT NULL REFERENCES document(id)       ON DELETE CASCADE,
    batch_id      INT           NOT NULL REFERENCES batch(id)          ON DELETE RESTRICT,
    cell_src_id   INT           REFERENCES storage_cell(id),
    cell_dst_id   INT           REFERENCES storage_cell(id),
    quantity      DECIMAL(10,3) NOT NULL CHECK (quantity > 0),
    price_per_unit DECIMAL(10,2) NOT NULL CHECK (price_per_unit > 0)
);

CREATE TABLE inventory (
    id             SERIAL PRIMARY KEY,
    warehouse_id   INT              NOT NULL REFERENCES warehouse(id) ON DELETE RESTRICT,
    date_started   TIMESTAMP        NOT NULL,
    date_completed TIMESTAMP,
    status         inventory_status NOT NULL DEFAULT 'in_progress',
    user_id        INT              NOT NULL REFERENCES app_user(id),
    notes          VARCHAR(300)
);

CREATE TABLE inventory_line (
    id           SERIAL PRIMARY KEY,
    inventory_id INT           NOT NULL REFERENCES inventory(id)    ON DELETE CASCADE,
    batch_id     INT           NOT NULL REFERENCES batch(id)        ON DELETE RESTRICT,
    cell_id      INT           NOT NULL REFERENCES storage_cell(id) ON DELETE RESTRICT,
    expected_qty DECIMAL(10,3) NOT NULL,
    actual_qty   DECIMAL(10,3),
    discrepancy  DECIMAL(10,3) GENERATED ALWAYS AS (actual_qty - expected_qty) STORED
);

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

CREATE INDEX idx_document_filter ON document(date_created, type, status);

CREATE INDEX idx_document_detail_doc ON document_detail(document_id);

CREATE INDEX idx_stock_cell ON stock(cell_id);

CREATE INDEX idx_batch_product ON batch(product_id);

CREATE INDEX idx_batch_expiry ON batch(expiry_date) WHERE expiry_date IS NOT NULL;

