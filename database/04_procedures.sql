-- =============================================================================
-- 04_procedures.sql  —  Warehouse Management System
-- =============================================================================

-- ===========================================================================
-- sp_create_document
-- Atomically creates a document header + all detail rows.
-- Validates warehouse/counterparty requirements by document type.
-- ===========================================================================
CREATE OR REPLACE FUNCTION sp_create_document(
    p_type             document_type,
    p_warehouse_src_id INT,
    p_warehouse_dst_id INT,
    p_counterparty_id  INT,
    p_user_id          INT,
    p_notes            VARCHAR,
    p_details          JSONB       -- [{batchId, cellSrcId, cellDstId, quantity, pricePerUnit}]
)
RETURNS INT
LANGUAGE plpgsql
AS $$
DECLARE
    v_doc_id  INT;
    v_detail  JSONB;
BEGIN
    -- ── Type-specific validation ──────────────────────────────────────────
    IF p_type = 'inbound' THEN
        IF p_warehouse_dst_id IS NULL THEN
            RAISE EXCEPTION 'Inbound document requires warehouse_dst_id.';
        END IF;
        IF p_counterparty_id IS NULL THEN
            RAISE EXCEPTION 'Inbound document requires counterparty_id.';
        END IF;

    ELSIF p_type = 'outbound' THEN
        IF p_warehouse_src_id IS NULL THEN
            RAISE EXCEPTION 'Outbound document requires warehouse_src_id.';
        END IF;
        IF p_counterparty_id IS NULL THEN
            RAISE EXCEPTION 'Outbound document requires counterparty_id.';
        END IF;

    ELSIF p_type = 'transfer' THEN
        IF p_warehouse_src_id IS NULL THEN
            RAISE EXCEPTION 'Transfer document requires warehouse_src_id.';
        END IF;
        -- For internal transfer, dst warehouse can be the same as src.
        IF p_warehouse_dst_id IS NULL THEN
            RAISE EXCEPTION 'Transfer document requires warehouse_dst_id.';
        END IF;

    ELSIF p_type = 'write_off' THEN
        IF p_warehouse_src_id IS NULL THEN
            RAISE EXCEPTION 'Write-off document requires warehouse_src_id.';
        END IF;
        IF p_notes IS NULL OR TRIM(p_notes) = '' THEN
            RAISE EXCEPTION 'Write-off document requires a reason in the notes field.';
        END IF;

    ELSE
        RAISE EXCEPTION 'Unknown document type: %', p_type;
    END IF;

    -- ── Validate that the detail array is not empty ───────────────────────
    IF p_details IS NULL OR jsonb_array_length(p_details) = 0 THEN
        RAISE EXCEPTION 'Document must contain at least one detail line.';
    END IF;

    -- ── Insert document header ─────────────────────────────────────────────
    INSERT INTO document (
        type,
        status,
        date_created,
        warehouse_src_id,
        warehouse_dst_id,
        counterparty_id,
        user_id,
        notes
    ) VALUES (
        p_type,
        'draft',
        NOW(),
        p_warehouse_src_id,
        p_warehouse_dst_id,
        p_counterparty_id,
        p_user_id,
        p_notes
    )
    RETURNING id INTO v_doc_id;

    -- ── Insert detail rows ─────────────────────────────────────────────────
    FOR v_detail IN SELECT * FROM jsonb_array_elements(p_details)
    LOOP
        -- Validate batch exists
        IF NOT EXISTS (
            SELECT 1 FROM batch WHERE id = (v_detail->>'batchId')::INT
        ) THEN
            RAISE EXCEPTION 'Batch % does not exist.', (v_detail->>'batchId')::INT;
        END IF;

        -- Validate cell_src if provided
        IF v_detail->>'cellSrcId' IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM storage_cell WHERE id = (v_detail->>'cellSrcId')::INT
        ) THEN
            RAISE EXCEPTION 'Source cell % does not exist.', (v_detail->>'cellSrcId')::INT;
        END IF;

        -- Validate cell_dst if provided
        IF v_detail->>'cellDstId' IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM storage_cell WHERE id = (v_detail->>'cellDstId')::INT
        ) THEN
            RAISE EXCEPTION 'Destination cell % does not exist.', (v_detail->>'cellDstId')::INT;
        END IF;

        -- Validate different cells for same-warehouse transfer
        IF p_type = 'transfer' AND p_warehouse_src_id = p_warehouse_dst_id THEN
            IF NULLIF(v_detail->>'cellSrcId', '')::INT = NULLIF(v_detail->>'cellDstId', '')::INT THEN
                RAISE EXCEPTION 'Source and destination cells must be different for internal transfer within the same warehouse.';
            END IF;
        END IF;

        INSERT INTO document_detail (
            document_id,
            batch_id,
            cell_src_id,
            cell_dst_id,
            quantity,
            price_per_unit
        ) VALUES (
            v_doc_id,
            (v_detail->>'batchId')::INT,
            NULLIF((v_detail->>'cellSrcId')::TEXT, '')::INT,
            NULLIF((v_detail->>'cellDstId')::TEXT, '')::INT,
            (v_detail->>'quantity')::DECIMAL,
            (v_detail->>'pricePerUnit')::DECIMAL
        );
    END LOOP;

    RETURN v_doc_id;
END;
$$;


-- ===========================================================================
-- sp_start_inventory
-- Creates an inventory session and populates inventory_line rows from stock.
-- Optional filters: p_cell_ids (specific cells) or p_category_ids (by category).
-- ===========================================================================
CREATE OR REPLACE FUNCTION sp_start_inventory(
    p_warehouse_id  INT,
    p_user_id       INT,
    p_notes         VARCHAR,
    p_cell_ids      INT[] DEFAULT NULL,
    p_category_ids  INT[] DEFAULT NULL,
    p_product_ids   INT[] DEFAULT NULL
)
RETURNS INT
LANGUAGE plpgsql
AS $$
DECLARE
    v_inv_id INT;
    v_row    RECORD;
BEGIN
    -- Validate warehouse exists
    IF NOT EXISTS (SELECT 1 FROM warehouse WHERE id = p_warehouse_id AND is_deleted = FALSE) THEN
        RAISE EXCEPTION 'Warehouse % does not exist or has been deleted.', p_warehouse_id;
    END IF;

    -- Insert inventory header
    INSERT INTO inventory (
        warehouse_id,
        date_started,
        status,
        user_id,
        notes
    ) VALUES (
        p_warehouse_id,
        NOW(),
        'in_progress',
        p_user_id,
        p_notes
    )
    RETURNING id INTO v_inv_id;

    -- Populate inventory_line from current stock rows
    -- Filtering logic:
    --   If p_cell_ids     is given → only those cells
    --   If p_category_ids is given → only products in those categories
    --   If p_product_ids  is given → only selected products
    --   Filters are combined (AND logic)
    --   If none given → all stock in the warehouse
    FOR v_row IN
        SELECT s.batch_id,
               s.cell_id,
               s.quantity
        FROM   stock        s
        JOIN   storage_cell sc ON sc.id = s.cell_id
        JOIN   batch        b  ON b.id  = s.batch_id
        JOIN   product      p  ON p.id  = b.product_id
        WHERE  sc.warehouse_id = p_warehouse_id
          AND  s.quantity      > 0
          AND  (p_cell_ids     IS NULL OR sc.id         = ANY(p_cell_ids))
          AND  (p_category_ids IS NULL OR p.category_id = ANY(p_category_ids))
          AND  (p_product_ids  IS NULL OR p.id          = ANY(p_product_ids))
    LOOP
        INSERT INTO inventory_line (
            inventory_id,
            batch_id,
            cell_id,
            expected_qty
        ) VALUES (
            v_inv_id,
            v_row.batch_id,
            v_row.cell_id,
            v_row.quantity
        );
    END LOOP;

    RETURN v_inv_id;
END;
$$;


-- ===========================================================================
-- sp_adjust_stock_from_inventory
-- Called after an inventory is completed.
-- For every line where discrepancy <> 0, updates stock to match actual_qty.
-- ===========================================================================
CREATE OR REPLACE FUNCTION sp_adjust_stock_from_inventory(
    p_inventory_id INT
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
    v_line    RECORD;
    v_user_id INT;
BEGIN
    -- Read current user from session (set by middleware)
    BEGIN
        v_user_id := current_setting('app.current_user_id', true)::INT;
    EXCEPTION WHEN OTHERS THEN
        v_user_id := NULL;
    END;
    -- Validate inventory exists and is completed
    IF NOT EXISTS (
        SELECT 1 FROM inventory
        WHERE  id = p_inventory_id AND status = 'completed'
    ) THEN
        RAISE EXCEPTION
            'Inventory % is not in completed status or does not exist.', p_inventory_id;
    END IF;

    FOR v_line IN
        SELECT il.batch_id,
               il.cell_id,
               il.actual_qty,
               il.discrepancy
        FROM   inventory_line il
        WHERE  il.inventory_id = p_inventory_id
          AND  il.discrepancy  IS NOT NULL
          AND  il.discrepancy  <> 0
    LOOP
        UPDATE stock
        SET    quantity   = v_line.actual_qty,
               updated_at = NOW()
        WHERE  batch_id = v_line.batch_id
          AND  cell_id  = v_line.cell_id;

        -- Audit the manual adjustment via the log table directly
        INSERT INTO log (
            user_id,
            action_type,
            table_name,
            record_id,
            action_time,
            details,
            ip_address
        ) VALUES (
            v_user_id,
            'UPDATE',
            'stock',
            v_line.batch_id::TEXT || '-' || v_line.cell_id::TEXT,
            NOW(),
            jsonb_build_object(
                'source',      'inventory_adjustment',
                'inventory_id', p_inventory_id,
                'discrepancy',  v_line.discrepancy
            ),
            current_setting('app.current_ip', true)
        );
    END LOOP;
END;
$$;
