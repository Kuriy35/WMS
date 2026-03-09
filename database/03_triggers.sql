-- =============================================================================
-- 03_triggers.sql  —  Warehouse Management System
-- All trigger FUNCTIONS must be defined before the triggers that use them.
-- =============================================================================

-- ===========================================================================
-- 1. trg_update_stock
--    Maintains the stock table when a document status changes.
--    Uses SELECT ... FOR UPDATE for row-level locking (race-condition safety).
--    BEFORE trigger (not AFTER) — so we can set NEW.closed_at directly
--    without issuing a separate UPDATE that would re-fire the audit trigger.
-- ===========================================================================
CREATE OR REPLACE FUNCTION fn_update_stock()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    det       RECORD;
    v_qty     DECIMAL(10,3);
    v_free    DECIMAL(10,3);
    v_unit_vol DECIMAL(10,4);
BEGIN
    -- ── COMPLETION path ────────────────────────────────────────────────────
    IF NEW.status = 'completed' AND OLD.status = 'draft' THEN

        FOR det IN
            SELECT dd.batch_id,
                   dd.cell_src_id,
                   dd.cell_dst_id,
                   dd.quantity,
                   p.unit_volume
            FROM   document_detail dd
            JOIN   batch           b  ON b.id = dd.batch_id
            JOIN   product         p  ON p.id = b.product_id
            WHERE  dd.document_id = NEW.id
        LOOP
            v_unit_vol := det.unit_volume;

            -- ── INBOUND: add to cell_dst ───────────────────────────────────
            IF NEW.type = 'inbound' THEN

                -- Volume check on destination cell
                SELECT free_capacity INTO v_free
                FROM   v_cell_load
                WHERE  cell_id = det.cell_dst_id;

                IF COALESCE(v_free, 0) < det.quantity * v_unit_vol THEN
                    RAISE EXCEPTION
                        'Inbound: not enough free volume in cell % (need %, available %)',
                        det.cell_dst_id,
                        det.quantity * v_unit_vol,
                        COALESCE(v_free, 0);
                END IF;

                INSERT INTO stock (batch_id, cell_id, quantity)
                VALUES (det.batch_id, det.cell_dst_id, det.quantity)
                ON CONFLICT (batch_id, cell_id)
                DO UPDATE SET
                    quantity   = stock.quantity + EXCLUDED.quantity,
                    updated_at = NOW();

            -- ── OUTBOUND: remove from cell_src ────────────────────────────
            ELSIF NEW.type = 'outbound' THEN

                SELECT quantity INTO v_qty
                FROM   stock
                WHERE  batch_id = det.batch_id AND cell_id = det.cell_src_id
                FOR UPDATE;

                IF COALESCE(v_qty, 0) < det.quantity THEN
                    RAISE EXCEPTION
                        'Outbound: insufficient stock for batch % in cell % (need %, have %)',
                        det.batch_id, det.cell_src_id, det.quantity, COALESCE(v_qty, 0);
                END IF;

                IF v_qty = det.quantity THEN
                    DELETE FROM stock
                    WHERE  batch_id = det.batch_id AND cell_id = det.cell_src_id;
                ELSE
                    UPDATE stock
                    SET    quantity   = quantity - det.quantity,
                           updated_at = NOW()
                    WHERE  batch_id = det.batch_id AND cell_id = det.cell_src_id;
                END IF;

            -- ── TRANSFER: remove from cell_src, add to cell_dst ───────────
            ELSIF NEW.type = 'transfer' THEN

                -- Lock & validate source stock
                SELECT quantity INTO v_qty
                FROM   stock
                WHERE  batch_id = det.batch_id AND cell_id = det.cell_src_id
                FOR UPDATE;

                IF COALESCE(v_qty, 0) < det.quantity THEN
                    RAISE EXCEPTION
                        'Transfer: insufficient stock for batch % in cell % (need %, have %)',
                        det.batch_id, det.cell_src_id, det.quantity, COALESCE(v_qty, 0);
                END IF;

                -- Volume check on destination cell
                SELECT free_capacity INTO v_free
                FROM   v_cell_load
                WHERE  cell_id = det.cell_dst_id;

                IF COALESCE(v_free, 0) < det.quantity * v_unit_vol THEN
                    RAISE EXCEPTION
                        'Transfer: not enough free volume in cell % (need %, available %)',
                        det.cell_dst_id,
                        det.quantity * v_unit_vol,
                        COALESCE(v_free, 0);
                END IF;

                -- Decrease source
                IF v_qty = det.quantity THEN
                    DELETE FROM stock
                    WHERE  batch_id = det.batch_id AND cell_id = det.cell_src_id;
                ELSE
                    UPDATE stock
                    SET    quantity   = quantity - det.quantity,
                           updated_at = NOW()
                    WHERE  batch_id = det.batch_id AND cell_id = det.cell_src_id;
                END IF;

                -- Increase destination
                INSERT INTO stock (batch_id, cell_id, quantity)
                VALUES (det.batch_id, det.cell_dst_id, det.quantity)
                ON CONFLICT (batch_id, cell_id)
                DO UPDATE SET
                    quantity   = stock.quantity + EXCLUDED.quantity,
                    updated_at = NOW();

            -- ── WRITE-OFF: remove from cell_src ───────────────────────────
            ELSIF NEW.type = 'write_off' THEN

                SELECT quantity INTO v_qty
                FROM   stock
                WHERE  batch_id = det.batch_id AND cell_id = det.cell_src_id
                FOR UPDATE;

                IF COALESCE(v_qty, 0) < det.quantity THEN
                    RAISE EXCEPTION
                        'Write-off: insufficient stock for batch % in cell % (need %, have %)',
                        det.batch_id, det.cell_src_id, det.quantity, COALESCE(v_qty, 0);
                END IF;

                IF v_qty = det.quantity THEN
                    DELETE FROM stock
                    WHERE  batch_id = det.batch_id AND cell_id = det.cell_src_id;
                ELSE
                    UPDATE stock
                    SET    quantity   = quantity - det.quantity,
                           updated_at = NOW()
                    WHERE  batch_id = det.batch_id AND cell_id = det.cell_src_id;
                END IF;

            END IF;
        END LOOP;

        -- Stamp closed_at directly on the NEW row (avoids duplicate audit log)
        NEW.closed_at := NOW();

    -- ── CANCELLATION path (only if previously completed) ─────────────────
    ELSIF NEW.status = 'cancelled' AND OLD.status = 'completed' THEN

        FOR det IN
            SELECT dd.batch_id,
                   dd.cell_src_id,
                   dd.cell_dst_id,
                   dd.quantity
            FROM   document_detail dd
            WHERE  dd.document_id = NEW.id
        LOOP
            IF NEW.type = 'inbound' THEN
                -- Reverse: remove from cell_dst
                SELECT quantity INTO v_qty FROM stock WHERE batch_id = det.batch_id AND cell_id = det.cell_dst_id;
                IF COALESCE(v_qty, 0) = det.quantity THEN
                    DELETE FROM stock WHERE batch_id = det.batch_id AND cell_id = det.cell_dst_id;
                ELSE
                    UPDATE stock
                    SET    quantity   = quantity - det.quantity,
                           updated_at = NOW()
                    WHERE  batch_id = det.batch_id AND cell_id = det.cell_dst_id;
                END IF;

            ELSIF NEW.type IN ('outbound', 'write_off') THEN
                -- Reverse: add back to cell_src
                INSERT INTO stock (batch_id, cell_id, quantity)
                VALUES (det.batch_id, det.cell_src_id, det.quantity)
                ON CONFLICT (batch_id, cell_id)
                DO UPDATE SET
                    quantity   = stock.quantity + EXCLUDED.quantity,
                    updated_at = NOW();

            ELSIF NEW.type = 'transfer' THEN
                -- Reverse: add back to cell_src, remove from cell_dst
                INSERT INTO stock (batch_id, cell_id, quantity)
                VALUES (det.batch_id, det.cell_src_id, det.quantity)
                ON CONFLICT (batch_id, cell_id)
                DO UPDATE SET
                    quantity   = stock.quantity + EXCLUDED.quantity,
                    updated_at = NOW();

                SELECT quantity INTO v_qty FROM stock WHERE batch_id = det.batch_id AND cell_id = det.cell_dst_id;
                IF COALESCE(v_qty, 0) = det.quantity THEN
                    DELETE FROM stock WHERE batch_id = det.batch_id AND cell_id = det.cell_dst_id;
                ELSE
                    UPDATE stock
                    SET    quantity   = quantity - det.quantity,
                           updated_at = NOW()
                    WHERE  batch_id = det.batch_id AND cell_id = det.cell_dst_id;
                END IF;
            END IF;
        END LOOP;

        -- Stamp closed_at directly on the NEW row (avoids duplicate audit log)
        NEW.closed_at := NOW();

    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_update_stock
BEFORE UPDATE OF status ON document
FOR EACH ROW
EXECUTE FUNCTION fn_update_stock();


-- ===========================================================================
-- 2. trg_complete_inventory
--    Sets date_completed when an inventory is marked 'completed'.
-- ===========================================================================
CREATE OR REPLACE FUNCTION fn_complete_inventory()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.status = 'completed' AND OLD.status <> 'completed' THEN
        UPDATE inventory SET date_completed = NOW() WHERE id = NEW.id;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_complete_inventory
AFTER UPDATE OF status ON inventory
FOR EACH ROW
EXECUTE FUNCTION fn_complete_inventory();


-- ===========================================================================
-- 3. trg_audit_log
--    Records INSERT / UPDATE / DELETE events for audited tables.
-- ===========================================================================
CREATE OR REPLACE FUNCTION fn_audit_log()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_record_id VARCHAR(100);
    v_user_id   INT;
    v_ip        VARCHAR(45);
BEGIN
    -- Safely read session variables (true = no error if missing)
    BEGIN
        v_user_id := current_setting('app.current_user_id', true)::INT;
    EXCEPTION WHEN OTHERS THEN
        v_user_id := NULL;
    END;

    v_ip := current_setting('app.current_ip', true);

    -- Build record_id: composite key for stock, simple id for others
    IF TG_TABLE_NAME = 'stock' THEN
        IF TG_OP = 'DELETE' THEN
            v_record_id := OLD.batch_id::TEXT || ':' || OLD.cell_id::TEXT;
        ELSE
            v_record_id := NEW.batch_id::TEXT || ':' || NEW.cell_id::TEXT;
        END IF;
    ELSE
        IF TG_OP = 'DELETE' THEN
            v_record_id := (row_to_json(OLD)->>'id')::TEXT;
        ELSE
            v_record_id := (row_to_json(NEW)->>'id')::TEXT;
        END IF;
    END IF;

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
        TG_OP::action_type,
        TG_TABLE_NAME,
        v_record_id,
        NOW(),
        jsonb_build_object(
            'old', CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE row_to_json(OLD) END,
            'new', CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE row_to_json(NEW) END
        ),
        NULLIF(v_ip, '')
    );

    RETURN NULL;  -- AFTER trigger, return value ignored
END;
$$;

-- Attach to every audited table
CREATE TRIGGER trg_audit_log_document
AFTER INSERT OR UPDATE OR DELETE ON document
FOR EACH ROW EXECUTE FUNCTION fn_audit_log();

CREATE TRIGGER trg_audit_log_document_detail
AFTER INSERT OR UPDATE OR DELETE ON document_detail
FOR EACH ROW EXECUTE FUNCTION fn_audit_log();

CREATE TRIGGER trg_audit_log_inventory
AFTER INSERT OR UPDATE OR DELETE ON inventory
FOR EACH ROW EXECUTE FUNCTION fn_audit_log();

CREATE TRIGGER trg_audit_log_inventory_line
AFTER INSERT OR UPDATE OR DELETE ON inventory_line
FOR EACH ROW EXECUTE FUNCTION fn_audit_log();

CREATE TRIGGER trg_audit_log_stock
AFTER INSERT OR UPDATE OR DELETE ON stock
FOR EACH ROW EXECUTE FUNCTION fn_audit_log();

CREATE TRIGGER trg_audit_log_product
AFTER INSERT OR UPDATE OR DELETE ON product
FOR EACH ROW EXECUTE FUNCTION fn_audit_log();

CREATE TRIGGER trg_audit_log_batch
AFTER INSERT OR UPDATE OR DELETE ON batch
FOR EACH ROW EXECUTE FUNCTION fn_audit_log();

CREATE TRIGGER trg_audit_log_user
AFTER INSERT OR UPDATE OR DELETE ON app_user
FOR EACH ROW EXECUTE FUNCTION fn_audit_log();


-- ===========================================================================
-- 4. trg_auto_updated_at
--    Keeps updated_at current on mutable tables.
--    Applied to: warehouse, counterparty, stock
--    (product, user and document have no updated_at per 10-field constraint)
-- ===========================================================================
CREATE OR REPLACE FUNCTION fn_auto_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auto_updated_at_counterparty
BEFORE UPDATE ON counterparty
FOR EACH ROW EXECUTE FUNCTION fn_auto_updated_at();

CREATE TRIGGER trg_auto_updated_at_stock
BEFORE UPDATE ON stock
FOR EACH ROW EXECUTE FUNCTION fn_auto_updated_at();


-- ===========================================================================
-- 5. Storage Cell Consistency Rules
-- ===========================================================================

-- 5.1 Prevent max_capacity < current_load
CREATE OR REPLACE FUNCTION fn_check_cell_capacity()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_load DECIMAL(10,3);
BEGIN
    SELECT current_load INTO v_load
    FROM v_cell_load
    WHERE cell_id = NEW.id;

    IF NEW.max_capacity < COALESCE(v_load, 0) THEN
        RAISE EXCEPTION 'Cannot reduce max_capacity to %: current load is %', NEW.max_capacity, v_load;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_check_cell_capacity
BEFORE UPDATE OF max_capacity ON storage_cell
FOR EACH ROW
EXECUTE FUNCTION fn_check_cell_capacity();

-- 5.2 Prevent deleting a storage_cell if it contains any stock
CREATE OR REPLACE FUNCTION fn_check_cell_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM stock WHERE cell_id = OLD.id AND quantity > 0) THEN
        RAISE EXCEPTION 'Cannot delete storage cell "%" as it contains active stock.', OLD.name;
    END IF;
    RETURN OLD;
END;
$$;

CREATE TRIGGER trg_check_cell_delete
BEFORE DELETE ON storage_cell
FOR EACH ROW
EXECUTE FUNCTION fn_check_cell_delete();
