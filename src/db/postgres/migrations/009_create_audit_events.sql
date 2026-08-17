CREATE TABLE audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE CASCADE,

  actor_user_id UUID
    REFERENCES users(id)
    ON DELETE SET NULL,

  action TEXT NOT NULL,

  agent_id UUID
    REFERENCES agents(id)
    ON DELETE SET NULL,

  revision_id UUID
    REFERENCES agent_revisions(id)
    ON DELETE SET NULL,

  deployment_id UUID
    REFERENCES agent_deployments(id)
    ON DELETE SET NULL,

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_events_organization_created_at
  ON audit_events(organization_id, created_at DESC);

CREATE INDEX idx_audit_events_actor_user_id
  ON audit_events(actor_user_id);

CREATE INDEX idx_audit_events_agent_id
  ON audit_events(agent_id);

CREATE INDEX idx_audit_events_revision_id
  ON audit_events(revision_id);

CREATE INDEX idx_audit_events_deployment_id
  ON audit_events(deployment_id);