-- ============================================================
-- 5E.8 Historical Invoice Immutability
-- ============================================================

CREATE OR REPLACE FUNCTION prevent_issued_commercial_invoice_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status IN (
    'issued',
    'void'
  ) THEN
    IF
      NEW.organization_id IS DISTINCT FROM OLD.organization_id
      OR NEW.subscription_id IS DISTINCT FROM OLD.subscription_id
      OR NEW.billing_period_id IS DISTINCT FROM OLD.billing_period_id
      OR NEW.invoice_number IS DISTINCT FROM OLD.invoice_number
      OR NEW.issued_at IS DISTINCT FROM OLD.issued_at
      OR NEW.due_at IS DISTINCT FROM OLD.due_at
      OR NEW.currency IS DISTINCT FROM OLD.currency
      OR NEW.subtotal_minor IS DISTINCT FROM OLD.subtotal_minor
      OR NEW.total_minor IS DISTINCT FROM OLD.total_minor
      OR NEW.status IS DISTINCT FROM OLD.status
      OR NEW.metadata IS DISTINCT FROM OLD.metadata
    THEN
      RAISE EXCEPTION
        'Issued commercial invoice is immutable';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_issued_commercial_invoices
BEFORE UPDATE
ON commercial_invoices
FOR EACH ROW
EXECUTE FUNCTION prevent_issued_commercial_invoice_mutation();


CREATE OR REPLACE FUNCTION prevent_issued_commercial_invoice_line_item_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  invoice_status TEXT;
BEGIN
  SELECT status
  INTO invoice_status
  FROM commercial_invoices
  WHERE id = COALESCE(
    OLD.invoice_id,
    NEW.invoice_id
  );

  IF invoice_status IN (
    'issued',
    'void'
  ) THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION
        'Issued commercial invoice line item is immutable';
    END IF;

    IF TG_OP = 'UPDATE' THEN
      IF
        NEW.invoice_id IS DISTINCT FROM OLD.invoice_id
        OR NEW.line_number IS DISTINCT FROM OLD.line_number
        OR NEW.description IS DISTINCT FROM OLD.description
        OR NEW.quantity IS DISTINCT FROM OLD.quantity
        OR NEW.unit_price_minor IS DISTINCT FROM OLD.unit_price_minor
        OR NEW.line_total_minor IS DISTINCT FROM OLD.line_total_minor
        OR NEW.currency IS DISTINCT FROM OLD.currency
        OR NEW.metadata IS DISTINCT FROM OLD.metadata
      THEN
        RAISE EXCEPTION
          'Issued commercial invoice line item is immutable';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_issued_commercial_invoice_line_items
BEFORE UPDATE OR DELETE
ON commercial_invoice_line_items
FOR EACH ROW
EXECUTE FUNCTION prevent_issued_commercial_invoice_line_item_mutation();
