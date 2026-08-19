-- ============================================================
-- 5D.7 Historical Billing Immutability
-- ============================================================

CREATE OR REPLACE FUNCTION prevent_finalized_commercial_billing_period_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status = 'finalized' THEN
    IF
      NEW.organization_id IS DISTINCT FROM OLD.organization_id
      OR NEW.subscription_id IS DISTINCT FROM OLD.subscription_id
      OR NEW.plan_id IS DISTINCT FROM OLD.plan_id
      OR NEW.plan_version_id IS DISTINCT FROM OLD.plan_version_id
      OR NEW.period_start IS DISTINCT FROM OLD.period_start
      OR NEW.period_end IS DISTINCT FROM OLD.period_end
      OR NEW.billing_interval IS DISTINCT FROM OLD.billing_interval
      OR NEW.currency IS DISTINCT FROM OLD.currency
      OR NEW.amount_minor IS DISTINCT FROM OLD.amount_minor
      OR NEW.catalog_snapshot IS DISTINCT FROM OLD.catalog_snapshot
      OR NEW.status IS DISTINCT FROM OLD.status
      OR NEW.finalized_at IS DISTINCT FROM OLD.finalized_at
    THEN
      RAISE EXCEPTION
        'Finalized commercial billing period is immutable';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_finalized_commercial_billing_periods
BEFORE UPDATE
ON commercial_billing_periods
FOR EACH ROW
EXECUTE FUNCTION prevent_finalized_commercial_billing_period_mutation();
