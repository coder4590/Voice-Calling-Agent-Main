import {
  beforeAll,
  afterAll,
  describe,
  expect,
  it,
} from "vitest";

import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";

import {
  createCall,
  type Call,
} from "../../../src/control-plane/calls/service";

import {
  listCallHistory,
} from "../../../src/control-plane/calls/history-service";

import {
  createOrganization,
} from "../../../src/control-plane/organizations/service";

import {
  createAgent,
} from "../../../src/control-plane/agents/service";

import {
  createAgentRevision,
} from "../../../src/control-plane/agents/revision-service";

import {
  createAgentDeployment,
} from "../../../src/control-plane/agents/deployment-service";

describe("Call history service", () => {
  let organizationA: string;
  let organizationB: string;

  let agentId: string;
  let revisionId: string;
  let deploymentId: string;

  beforeAll(async () => {
    await runPostgresMigrations();

    const organizationAResult =
      await createOrganization({
        name: `Call History A ${Date.now()}`,
        slug: `call-history-a-${Date.now()}`,
        industry: "voice-ai",
      });

    organizationA =
      organizationAResult.id;

    const organizationBResult =
      await createOrganization({
        name: `Call History B ${Date.now()}`,
        slug: `call-history-b-${Date.now()}`,
        industry: "voice-ai",
      });

    organizationB =
      organizationBResult.id;

    const agent =
      await createAgent({
        organizationId:
          organizationA,
        agentTypeKey:
          "restaurant_order",
        agentTypeVersion: 1,
        name:
          "Call History Test Agent",
        configuration: {
          business_name:
            "Call History Restaurant",
          language:
            "roman_urdu",
          voice:
            "Kore",
        },
      });

    agentId = agent.id;

    const revision =
      await createAgentRevision(
        agent,
        null
      );

    revisionId =
      revision.id;

    const deployment =
      await createAgentDeployment(
        revision,
        {
          environment:
            "production",
          provider:
            "gemini",
        }
      );

    deploymentId =
      deployment.id;
  });

  afterAll(async () => {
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
  });

  it("returns organization-scoped call history", async () => {
    const callA =
      await createCall({
        organizationId:
          organizationA,
        agentId,
        revisionId,
        deploymentId,
        provider:
          "gemini",
      });

    const history =
      await listCallHistory(
        organizationA
      );

    expect(
      history.total
    ).toBeGreaterThan(0);

    expect(
      history.calls.some(
        (call) =>
          call.id === callA.id
      )
    ).toBe(true);

    for (const call of history.calls) {
      expect(
        call.organizationId
      ).toBe(organizationA);
    }
  });

  it("does not include another organization's calls", async () => {
    const ownCall =
      await createCall({
        organizationId:
          organizationA,
        agentId,
        revisionId,
        deploymentId,
        provider:
          "gemini",
      });

    const foreignHistory =
      await listCallHistory(
        organizationB
      );

    expect(
      foreignHistory.calls.some(
        (call) =>
          call.id === ownCall.id
      )
    ).toBe(false);

    for (
      const call of
      foreignHistory.calls
    ) {
      expect(
        call.organizationId
      ).toBe(organizationB);
    }
  });

  it("returns paginated results", async () => {
    for (
      let index = 0;
      index < 5;
      index += 1
    ) {
      await createCall({
        organizationId:
          organizationA,
        agentId,
        revisionId,
        deploymentId,
        provider:
          "gemini",
      });
    }

    const firstPage =
      await listCallHistory(
        organizationA,
        {
          page: 1,
          limit: 2,
        }
      );

    expect(
      firstPage.calls
    ).toHaveLength(2);

    expect(
      firstPage.page
    ).toBe(1);

    expect(
      firstPage.limit
    ).toBe(2);

    expect(
      firstPage.totalPages
    ).toBe(
      Math.ceil(
        firstPage.total /
          firstPage.limit
      )
    );
  });

  it("filters by status", async () => {
    const call =
      await createCall({
        organizationId:
          organizationA,
        agentId,
        revisionId,
        deploymentId,
        provider:
          "gemini",
      });

    const completed =
      await listCallHistory(
        organizationA,
        {
          status:
            "completed",
        }
      );

    expect(
      completed.calls
    ).not.toContainEqual(
      expect.objectContaining({
        id: call.id,
      })
    );

    const active =
      await listCallHistory(
        organizationA,
        {
          status:
            "active",
        }
      );

    expect(
      active.calls
    ).toContainEqual(
      expect.objectContaining({
        id: call.id,
        status: "active",
      })
    );
  });

  it("filters by provider and direction", async () => {
    const inbound =
      await createCall({
        organizationId:
          organizationA,
        agentId,
        revisionId,
        deploymentId,
        provider:
          "gemini",
        direction:
          "inbound",
      });

    const outbound =
      await createCall({
        organizationId:
          organizationA,
        agentId,
        revisionId,
        deploymentId,
        provider:
          "gemini",
        direction:
          "outbound",
      });

    const inboundHistory =
      await listCallHistory(
        organizationA,
        {
          provider:
            "gemini",
          direction:
            "inbound",
        }
      );

    expect(
      inboundHistory.calls
    ).toContainEqual(
      expect.objectContaining({
        id: inbound.id,
        provider: "gemini",
        direction: "inbound",
      })
    );

    expect(
      inboundHistory.calls
    ).not.toContainEqual(
      expect.objectContaining({
        id: outbound.id,
      })
    );
  });

  it("filters by agent, revision, and deployment", async () => {
    const matchingCall =
      await createCall({
        organizationId:
          organizationA,
        agentId,
        revisionId,
        deploymentId,
        provider:
          "gemini",
      });

    const history =
      await listCallHistory(
        organizationA,
        {
          agentId,
          revisionId,
          deploymentId,
        }
      );

    expect(
      history.calls
    ).toContainEqual(
      expect.objectContaining({
        id:
          matchingCall.id,
        agentId,
        revisionId,
        deploymentId,
      })
    );
  });

  it("clamps excessive page limits", async () => {
    const history =
      await listCallHistory(
        organizationA,
        {
          page: 1,
          limit: 1000,
        }
      );

    expect(
      history.limit
    ).toBe(100);

    expect(
      history.calls.length
    ).toBeLessThanOrEqual(
      100
    );
  });

  it(
  "rejects invalid pagination values",
  async () => {
    await expect(
      listCallHistory(
        organizationA,
        {
          page: 0,
          limit: 0,
        }
      )
    ).rejects.toThrow(
      "Page must be a positive integer"
    );
  }
);

  it("returns an empty page when the requested page is beyond the history", async () => {
    const history =
      await listCallHistory(
        organizationA,
        {
          page: 9999,
          limit: 25,
        }
      );

    expect(
      history.calls
    ).toHaveLength(0);
  });

  it("returns total matching the filtered history", async () => {
    const history =
      await listCallHistory(
        organizationA,
        {
          provider:
            "gemini",
        }
      );

    expect(
      history.total
    ).toBe(
      history.calls.length
    );
  });
  it(
  "returns calls in deterministic newest-first order",
  async () => {
    const startedAt =
      new Date(
        "2026-01-01T12:00:00.000Z"
      );

    const newer =
      await createCall({
        organizationId:
          organizationA,
        agentId,
        revisionId,
        deploymentId,
        provider:
          "gemini",
        startedAt,
      });

    const older =
      await createCall({
        organizationId:
          organizationA,
        agentId,
        revisionId,
        deploymentId,
        provider:
          "gemini",
        startedAt,
      });

    const history =
      await listCallHistory(
        organizationA,
        {
          page: 1,
          limit: 100,
        }
      );

    const newerIndex =
      history.calls.findIndex(
        (call) =>
          call.id === newer.id
      );

    const olderIndex =
      history.calls.findIndex(
        (call) =>
          call.id === older.id
      );

    expect(
      newerIndex
    ).toBeGreaterThanOrEqual(0);

    expect(
      olderIndex
    ).toBeGreaterThanOrEqual(0);

    if (
      newer.id > older.id
    ) {
      expect(
        newerIndex
      ).toBeLessThan(
        olderIndex
      );
    } else {
      expect(
        olderIndex
      ).toBeLessThan(
        newerIndex
      );
    }
  }
);
});