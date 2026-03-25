-- =============================================================================
-- 02_views.sql  —  Warehouse Management System
-- Standard SQL views only — NO materialized views.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- v_cell_load
-- Current volume utilisation for every storage cell.
-- No weight columns — excluded by design.
-- ---------------------------------------------------------------------------
CREATE VIEW v_cell_load AS
SELECT
    sc.id                                                        AS cell_id,
    sc.warehouse_id,
    sc.name                                                      AS cell_name,
    sc.max_capacity,
    COALESCE(SUM(s.quantity * p.unit_volume), 0)                 AS current_load,
    sc.max_capacity - COALESCE(SUM(s.quantity * p.unit_volume), 0) AS free_capacity
FROM storage_cell sc
LEFT JOIN stock   s  ON s.cell_id    = sc.id
LEFT JOIN batch   b  ON b.id         = s.batch_id
LEFT JOIN product p  ON p.id         = b.product_id
GROUP BY sc.id, sc.warehouse_id, sc.name, sc.max_capacity;

-- ---------------------------------------------------------------------------
-- v_product_stock
-- Aggregated stock per product per warehouse with low-stock indicator.
-- Filters out soft-deleted products.
-- ---------------------------------------------------------------------------
CREATE VIEW v_product_stock AS
SELECT
    p.id                                                          AS product_id,
    p.name                                                        AS product_name,
    p.sku,
    p.unit,
    p.min_stock_level,
    w.id                                                          AS warehouse_id,
    w.name                                                        AS warehouse_name,
    SUM(s.quantity)                                               AS total_quantity,
    CASE
        WHEN SUM(s.quantity) <= p.min_stock_level THEN TRUE
        ELSE FALSE
    END                                                           AS is_low_stock,
    EXISTS (
        SELECT 1 
        FROM stock s2
        JOIN batch b2 ON b2.id = s2.batch_id
        JOIN storage_cell sc2 ON sc2.id = s2.cell_id
        WHERE b2.product_id = p.id 
          AND sc2.warehouse_id = w.id 
          AND b2.expiry_date < CURRENT_TIMESTAMP
          AND s2.quantity > 0
    )                                                             AS is_expired
FROM stock        s
JOIN batch        b  ON b.id    = s.batch_id
JOIN product      p  ON p.id    = b.product_id
JOIN storage_cell sc ON sc.id   = s.cell_id
JOIN warehouse    w  ON w.id    = sc.warehouse_id
WHERE p.is_deleted = FALSE
GROUP BY p.id, p.name, p.sku, p.unit, p.min_stock_level, w.id, w.name;

-- ---------------------------------------------------------------------------
-- v_cell_content
-- Granular view of items inside storage cells (for map/inventory views).
-- ---------------------------------------------------------------------------
CREATE VIEW v_cell_content AS
SELECT
    s.cell_id,
    p.id           AS product_id,
    p.name         AS product_name,
    b.id           AS batch_id,
    s.quantity,
    (s.quantity * p.unit_volume) AS total_volume
FROM stock        s
JOIN batch        b  ON b.id  = s.batch_id
JOIN product      p  ON p.id  = b.product_id;
