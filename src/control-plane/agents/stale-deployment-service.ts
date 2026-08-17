import { db } from "../../db/postgres/client";

export type DeploymentStaleness = {
  deploymentId: string;
  agentId: string;

  deploymentRevisionId: string;
  deploymentRevisionNumber: number;

  latestRevisionId: string;
  latestRevisionNumber: number;

  isStale: boolean;
};

export async function getDeploymentStaleness(
  organizationId: string,
  deploymentId: string
): Promise<DeploymentStaleness | null> {
  const result = await db.query(
    `
      SELECT
        d.id AS deployment_id,
        d.agent_id,
        d.revision_id AS deployment_revision_id,
        deployed_revision.revision_number
          AS deployment_revision_number,

        latest_revision.id AS latest_revision_id,
        latest_revision.revision_number
          AS latest_revision_number
      FROM agent_deployments d
      JOIN agent_revisions deployed_revision
        ON deployed_revision.id = d.revision_id
       AND deployed_revision.organization_id = d.organization_id
       AND deployed_revision.agent_id = d.agent_id
      JOIN LATERAL (
        SELECT
          ar.id,
          ar.revision_number
        FROM agent_revisions ar
        WHERE ar.organization_id = d.organization_id
          AND ar.agent_id = d.agent_id
        ORDER BY ar.revision_number DESC
        LIMIT 1
      ) latest_revision
        ON TRUE
      WHERE d.organization_id = $1
        AND d.id = $2
      LIMIT 1
    `,
    [organizationId, deploymentId]
  );

  if (result.rows.length === 0) {
    return null;
  }

  const row = result.rows[0];

  const deploymentRevisionNumber = Number(
    row.deployment_revision_number
  );

  const latestRevisionNumber = Number(
    row.latest_revision_number
  );

  return {
    deploymentId: row.deployment_id,
    agentId: row.agent_id,

    deploymentRevisionId:
      row.deployment_revision_id,
    deploymentRevisionNumber,

    latestRevisionId:
      row.latest_revision_id,
    latestRevisionNumber,

    isStale:
      deploymentRevisionNumber <
      latestRevisionNumber,
  };
}