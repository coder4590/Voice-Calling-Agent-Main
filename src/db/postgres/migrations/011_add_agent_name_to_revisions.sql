ALTER TABLE agent_revisions
  ADD COLUMN agent_name TEXT;

UPDATE agent_revisions ar
SET agent_name = a.name
FROM agents a
WHERE a.id = ar.agent_id
  AND a.organization_id = ar.organization_id;

ALTER TABLE agent_revisions
  ALTER COLUMN agent_name SET NOT NULL;