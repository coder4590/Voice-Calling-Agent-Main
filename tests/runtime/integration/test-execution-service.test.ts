import {
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";

import {
  createAgent,
} from "../../../src/control-plane/agents/service";

import {
  createAgentRevision,
} from "../../../src/control-plane/agents/revision-service";

import {
  createTestExecution,
  getTestExecution,
  listTestExecutions,
  updateTestExecutionStatus,
} from "../../../src/control-plane/agents/test-execution-service";

beforeAll(async () => {
  await runPostgresMigrations();
});

async function createOrganization(
  slug: string
): Promise<string> {
  const result =
    await db.query(
      `
        INSERT INTO organizations (
          name,
          slug,
          industry
        )
        VALUES ($1, $2, $3)
        RETURNING id
      `,
      [
        `Test Execution ${slug}`,
        `test-execution-${slug}-${Date.now()}`,
        "voice-ai",
      ]
    );

  return result.rows[0].id;
}

async function createRevision(
  organizationId: string,
  name: string
) {
  const agent =
    await createAgent({
      organizationId,
      agentTypeKey:
        "restaurant_order",
      agentTypeVersion: 1,
      name,
      configuration: {
        business_name:
          "Test Execution Restaurant",
        language: "roman_urdu",
        voice: "Kore",
      },
    });

  const revision =
    await createAgentRevision(
      agent,
      null
    );

  return {
    agent,
    revision,
  };
}

describe(
  "Test execution service",
  () => {
    it(
      "creates a revision-bound test execution",
      async () => {
        const organizationId =
          await createOrganization(
            "create"
          );

        try {
          const {
            agent,
            revision,
          } = await createRevision(
            organizationId,
            "Test Execution Agent"
          );

          const execution =
            await createTestExecution(
              organizationId,
              agent.id,
              revision.id,
              "gemini"
            );

          expect(
            execution.id
          ).toBeTruthy();

          expect(
            execution.organizationId
          ).toBe(organizationId);

          expect(
            execution.agentId
          ).toBe(agent.id);

          expect(
            execution.revisionId
          ).toBe(revision.id);

          expect(
            execution.provider
          ).toBe("gemini");

          expect(
            execution.runtimeProfile
          ).toBe(
            revision.runtimeProfile
          );

          expect(
            execution.status
          ).toBe("pending");
        } finally {
          await db.query(
            "DELETE FROM organizations WHERE id = $1",
            [organizationId]
          );
        }
      }
    );

    it(
      "rejects a revision from another organization",
      async () => {
        const ownerOrganizationId =
          await createOrganization(
            "owner"
          );

        const otherOrganizationId =
          await createOrganization(
            "other"
          );

        try {
          const {
            agent,
            revision,
          } = await createRevision(
            ownerOrganizationId,
            "Protected Test Execution Agent"
          );

          await expect(
            createTestExecution(
              otherOrganizationId,
              agent.id,
              revision.id,
              "gemini"
            )
          ).rejects.toThrow(
            `Revision not found: ${revision.id}`
          );
        } finally {
          await db.query(
            `
              DELETE FROM organizations
              WHERE id IN ($1, $2)
            `,
            [
              ownerOrganizationId,
              otherOrganizationId,
            ]
          );
        }
      }
    );

    it(
      "lists test executions only for the organization and agent",
      async () => {
        const organizationA =
          await createOrganization(
            "list-a"
          );

        const organizationB =
          await createOrganization(
            "list-b"
          );

        try {
          const {
            agent: agentA,
            revision: revisionA,
          } = await createRevision(
            organizationA,
            "Agent A"
          );

          const {
            agent: agentB,
            revision: revisionB,
          } = await createRevision(
            organizationB,
            "Agent B"
          );

          await createTestExecution(
            organizationA,
            agentA.id,
            revisionA.id,
            "gemini"
          );

          await createTestExecution(
            organizationB,
            agentB.id,
            revisionB.id,
            "gemini"
          );

          const executions =
            await listTestExecutions(
              organizationA,
              agentA.id
            );

          expect(
            executions
          ).toHaveLength(1);

          expect(
            executions[0].agentId
          ).toBe(agentA.id);

          expect(
            executions[0].organizationId
          ).toBe(organizationA);
        } finally {
          await db.query(
            `
              DELETE FROM organizations
              WHERE id IN ($1, $2)
            `,
            [
              organizationA,
              organizationB,
            ]
          );
        }
      }
    );

    it(
      "supports valid test execution status transitions",
      async () => {
        const organizationId =
          await createOrganization(
            "status"
          );

        try {
          const {
            agent,
            revision,
          } = await createRevision(
            organizationId,
            "Status Test Agent"
          );

          const execution =
            await createTestExecution(
              organizationId,
              agent.id,
              revision.id,
              "gemini"
            );

          const running =
            await updateTestExecutionStatus(
              organizationId,
              execution.id,
              "running"
            );

          expect(
            running?.status
          ).toBe("running");

          const completed =
            await updateTestExecutionStatus(
              organizationId,
              execution.id,
              "completed"
            );

          expect(
            completed?.status
          ).toBe("completed");
        } finally {
          await db.query(
            "DELETE FROM organizations WHERE id = $1",
            [organizationId]
          );
        }
      }
    );

    it(
      "rejects invalid terminal status transitions",
      async () => {
        const organizationId =
          await createOrganization(
            "invalid-transition"
          );

        try {
          const {
            agent,
            revision,
          } = await createRevision(
            organizationId,
            "Invalid Transition Agent"
          );

          const execution =
            await createTestExecution(
              organizationId,
              agent.id,
              revision.id,
              "gemini"
            );

          await updateTestExecutionStatus(
            organizationId,
            execution.id,
            "running"
          );

          await updateTestExecutionStatus(
            organizationId,
            execution.id,
            "completed"
          );

          await expect(
            updateTestExecutionStatus(
              organizationId,
              execution.id,
              "running"
            )
          ).rejects.toThrow(
            "Invalid test execution status transition: completed -> running"
          );
        } finally {
          await db.query(
            "DELETE FROM organizations WHERE id = $1",
            [organizationId]
          );
        }
      }
    );

    it(
      "returns null across organization boundaries",
      async () => {
        const ownerOrganizationId =
          await createOrganization(
            "read-owner"
          );

        const otherOrganizationId =
          await createOrganization(
            "read-other"
          );

        try {
          const {
            agent,
            revision,
          } = await createRevision(
            ownerOrganizationId,
            "Read Isolation Agent"
          );

          const execution =
            await createTestExecution(
              ownerOrganizationId,
              agent.id,
              revision.id,
              "gemini"
            );

          const result =
            await getTestExecution(
              otherOrganizationId,
              execution.id
            );

          expect(result).toBeNull();
        } finally {
          await db.query(
            `
              DELETE FROM organizations
              WHERE id IN ($1, $2)
            `,
            [
              ownerOrganizationId,
              otherOrganizationId,
            ]
          );
        }
      }
    );
  }
);
