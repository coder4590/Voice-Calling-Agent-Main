import { db } from "../../db/postgres/client";

export type AuditAction =
  | "agent.created"
  | "agent.updated"
  | "agent.lifecycle.changed"
  | "revision.created"
  | "deployment.created"
  | "deployment.status.changed"
  | "deployment.rollback.created"
  | "deployment.deploy.failed"
  | "security.authorization.denied"
  | "security.runtime.admission.denied"
  | "security.runtime.identity_mismatch"
  | "recording.accessed"
  | "recording.integrity_failed"
  | "recording.storage_failed"
  | "outcome.assigned"
  | "outcome.updated"
  | "outcome.cleared";

export type AuditEvent = {
  id: string;

  organizationId: string;
  actorUserId: string | null;

  action: AuditAction;

  agentId: string | null;
  revisionId: string | null;
  deploymentId: string | null;

  metadata: Record<string, unknown>;

  createdAt: Date;
};

function mapAuditEvent(row: any): AuditEvent {
  return {
    id: row.id,

    organizationId: row.organization_id,
    actorUserId: row.actor_user_id,

    action: row.action,

    agentId: row.agent_id,
    revisionId: row.revision_id,
    deploymentId: row.deployment_id,

    metadata: row.metadata,

    createdAt: row.created_at,
  };
}

export async function createAuditEvent(input: {
  organizationId: string;
  actorUserId?: string | null;
  action: AuditAction;

  agentId?: string | null;
  revisionId?: string | null;
  deploymentId?: string | null;

  metadata?: Record<string, unknown>;
}): Promise<AuditEvent> {
  const result = await db.query(
    `
      INSERT INTO audit_events (
        organization_id,
        actor_user_id,
        action,
        agent_id,
        revision_id,
        deployment_id,
        metadata
      )
      VALUES (
        $1,
        $2,
        $3,
        $4,
        $5,
        $6,
        $7
      )
      RETURNING *
    `,
    [
      input.organizationId,
      input.actorUserId ?? null,
      input.action,
      input.agentId ?? null,
      input.revisionId ?? null,
      input.deploymentId ?? null,
      JSON.stringify(input.metadata ?? {}),
    ]
  );

  return mapAuditEvent(result.rows[0]);
}

export async function listAuditEvents(
  organizationId: string,
  options?: {
    agentId?: string;
    deploymentId?: string;
    limit?: number;
  }
): Promise<AuditEvent[]> {
  const limit = Math.min(
    Math.max(options?.limit ?? 100, 1),
    500
  );

  const result = await db.query(
    `
      SELECT *
      FROM audit_events
      WHERE organization_id = $1
        AND ($2::uuid IS NULL OR agent_id = $2)
        AND ($3::uuid IS NULL OR deployment_id = $3)
      ORDER BY created_at DESC
      LIMIT $4
    `,
    [
      organizationId,
      options?.agentId ?? null,
      options?.deploymentId ?? null,
      limit,
    ]
  );

  return result.rows.map(mapAuditEvent);
}