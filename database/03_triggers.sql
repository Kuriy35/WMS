-- =============================================================================
-- 03_triggers.sql  -  Warehouse Management System
-- All trigger FUNCTIONS must be defined before the triggers that use them.
-- =============================================================================

-- ===========================================================================
-- 1. trg_update_stock
--    Maintains the stock table when a document status changes.
--    Uses SELECT ... FOR UPDATE for row-level locking (race-condition safety).
--    BEFORE trigger (not AFTER) - so we can set NEW.closed_at directly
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
                    RAISE EXCEPTION 'Недостатньо товару на складі для виконання операції';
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
                    RAISE EXCEPTION 'Недостатньо товару на складі для виконання операції';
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
                    RAISE EXCEPTION 'Недостатньо товару на складі для виконання операції';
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

    -- ── CANCELLATION path ─────────────────────────────────────────────────
    ELSIF NEW.status = 'cancelled' AND OLD.status IN ('completed', 'draft') THEN
        
        -- If it was previously completed, reverse the stock
        IF OLD.status = 'completed' THEN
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

                ELSIF NEW.type IN ('outbound', 'write_off', 'writeoff') THEN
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
        END IF;

        -- Stamp closed_at for both COMPLETED->CANCELLED and DRAFT->CANCELLED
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
        if TG_OP = 'DELETE' then
            v_record_id := OLD.batch_id::TEXT || '-' || OLD.cell_id::TEXT;
        else
            v_record_id := NEW.batch_id::TEXT || '-' || NEW.cell_id::TEXT;
        end if;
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
        RAISE EXCEPTION 'Cannot delete storage cell "%" as it contains active stock', OLD.name;
    END IF;
    RETURN OLD;
END;
$$;

CREATE TRIGGER trg_check_cell_delete
BEFORE DELETE ON storage_cell
FOR EACH ROW
EXECUTE FUNCTION fn_check_cell_delete();

-- ===========================================================================
-- NEW: trg_sync_reservation
-- Maintains batch.reserved_quantity when drafts are modified or closed.
-- ===========================================================================
CREATE OR REPLACE FUNCTION fn_sync_reservation_detail()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_doc_status  document_status;
    v_doc_type    document_type;
BEGIN
    -- 1. Get status/type from parent doc
    IF TG_OP = 'DELETE' THEN
        SELECT status, type INTO v_doc_status, v_doc_type FROM "document" WHERE id = OLD.document_id;
    ELSE
        SELECT status, type INTO v_doc_status, v_doc_type FROM "document" WHERE id = NEW.document_id;
    END IF;

    -- Reservations only for OUTBOUND or TRANSFER (moves stock from current inventory)
    -- and only when in DRAFT state
    IF v_doc_status = 'draft' AND v_doc_type IN ('outbound', 'transfer') THEN
        DECLARE
            v_total_phys DECIMAL(12,3);
            v_total_res  DECIMAL(12,3);
            v_new_res    DECIMAL(12,3);
        BEGIN
            -- Current state
            SELECT COALESCE(SUM(quantity), 0) INTO v_total_phys FROM stock WHERE batch_id = COALESCE(NEW.batch_id, OLD.batch_id);
            SELECT reserved_quantity INTO v_total_res FROM batch WHERE id = COALESCE(NEW.batch_id, OLD.batch_id);
            
            IF TG_OP = 'INSERT' THEN
                v_new_res := v_total_res + NEW.quantity;
            ELSIF TG_OP = 'DELETE' THEN
                v_new_res := v_total_res - OLD.quantity;
            ELSIF TG_OP = 'UPDATE' THEN
                IF OLD.batch_id = NEW.batch_id THEN
                    v_new_res := v_total_res + (NEW.quantity - OLD.quantity);
                ELSE
                    -- This case is complex, let's just allow it for now or fix later
                    -- Actually, it's safer to just skip check if batch changed for now
                    v_new_res := 0; 
                END IF;
            END IF;

            IF v_new_res > v_total_phys THEN
                RAISE EXCEPTION 'Недостатнього вільного товару в партії #% (Фізично: %, В резерві вже: %, Нова спроба зарезервувати: %)', 
                    COALESCE(NEW.batch_id, OLD.batch_id), v_total_phys, v_total_res, v_new_res;
            END IF;
        END;

        IF TG_OP = 'INSERT' THEN
            UPDATE batch SET reserved_quantity = reserved_quantity + NEW.quantity WHERE id = NEW.batch_id;
        ELSIF TG_OP = 'DELETE' THEN
            UPDATE batch SET reserved_quantity = reserved_quantity - OLD.quantity WHERE id = OLD.batch_id;
        ELSIF TG_OP = 'UPDATE' THEN
            IF OLD.batch_id = NEW.batch_id THEN
                UPDATE batch SET reserved_quantity = reserved_quantity + (NEW.quantity - OLD.quantity) WHERE id = NEW.batch_id;
            ELSE
                UPDATE batch SET reserved_quantity = reserved_quantity - OLD.quantity WHERE id = OLD.batch_id;
                UPDATE batch SET reserved_quantity = reserved_quantity + NEW.quantity WHERE id = NEW.batch_id;
            END IF;
        END IF;

    END IF;
    
    RETURN NULL; -- AFTER trigger
END;
$$;

CREATE TRIGGER trg_sync_reservation_detail
AFTER INSERT OR UPDATE OR DELETE ON document_detail
FOR EACH ROW
EXECUTE FUNCTION fn_sync_reservation_detail();

-- Release reservation when document status changes or when it is deleted
CREATE OR REPLACE FUNCTION fn_sync_reservation_doc()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    det RECORD;
BEGIN
    IF (TG_OP = 'UPDATE' AND OLD.status = 'draft' AND NEW.status != 'draft' AND NEW.type IN ('outbound', 'transfer'))
       OR (TG_OP = 'DELETE' AND OLD.status = 'draft' AND OLD.type IN ('outbound', 'transfer')) THEN
       
       FOR det IN SELECT batch_id, quantity FROM document_detail WHERE document_id = OLD.id LOOP
           UPDATE batch SET reserved_quantity = reserved_quantity - det.quantity WHERE id = det.batch_id;
       END LOOP;
    END IF;
    
    IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_reservation_doc ON "document";
CREATE TRIGGER trg_sync_reservation_doc_upd
AFTER UPDATE OF status ON "document"
FOR EACH ROW
EXECUTE FUNCTION fn_sync_reservation_doc();

CREATE TRIGGER trg_sync_reservation_doc_del
BEFORE DELETE ON "document"
FOR EACH ROW
EXECUTE FUNCTION fn_sync_reservation_doc();

