ALTER TABLE commercial_plan_versions
  DROP CONSTRAINT commercial_plan_versions_price_fk;

ALTER TABLE commercial_plan_versions
  DROP COLUMN price_id;
