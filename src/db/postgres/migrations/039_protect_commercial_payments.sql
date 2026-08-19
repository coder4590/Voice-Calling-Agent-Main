-- ============================================================
-- 5F.11 Commercial Payment Immutability
-- ============================================================

CREATE OR REPLACE FUNCTION prevent_succeeded_commercial_payment_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status IN (
    'succeeded',
    'refunded',
    'void'
  ) THEN
    IF
      NEW.organization_id IS DISTINCT FROM OLD.organization_id
      OR NEW.invoice_id IS DISTINCT FROM OLD.invoice_id
      OR NEW.amount_minor IS DISTINCT FROM OLD.amount_minor
      OR NEW.currency IS DISTINCT FROM OLD.currency
      OR NEW.provider IS DISTINCT FROM OLD.provider
      OR NEW.provider_payment_id IS DISTINCT FROM OLD.provider_payment_id
      OR NEW.reference IS DISTINCT FROM OLD.reference
      OR NEW.attempted_at IS DISTINCT FROM OLD.attempted_at
      OR NEW.completed_at IS DISTINCT FROM OLD.completed_at
      OR NEW.failed_at IS DISTINCT FROM OLD.failed_at
      OR NEW.metadata IS DISTINCT FROM OLD.metadata
      OR NEW.status IS DISTINCT FROM OLD.status
    THEN
      RAISE EXCEPTION
        'Historical commercial payment is immutable';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_succeeded_commercial_payments
BEFORE UPDATE
ON commercial_payments
FOR EACH ROW
EXECUTE FUNCTION prevent_succeeded_commercial_payment_mutation();
