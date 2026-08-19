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
  getCall,
  listCalls,
  completeCall,
  failCall,
} from "../../../src/control-plane/calls/service";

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

describe("Call tenant isolation", () => {
  let organizationA: string;
  let organizationB: string;

  let agentId: string;
  let revisionId: string;
  let deploymentId: string;

  beforeAll(async () => {
    await runPostgresMigrations();

    const organizationAResult =
      await createOrganization({
        name: `Call Tenant A ${Date.now()}`,
        slug: `call-tenant-a-${Date.now()}`,
        industry: "voice-ai",
      });

    organizationA =
      organizationAResult.id;

    const organizationBResult =
      await createOrganization({
        name: `Call Tenant B ${Date.now()}`,
        slug: `call-tenant-b-${Date.now()}`,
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
          "Tenant Isolation Test Agent",
        configuration: {
          business_name:
            "Tenant Isolation Restaurant",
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

  it("does not allow another organization to read a call", async () => {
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

    const foreignRead =
      await getCall(
        organizationB,
        call.id
      );

    expect(
      foreignRead
    ).toBeNull();
  });

  it("lists only calls belonging to the requested organization", async () => {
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

    const calls =
      await listCalls(
        organizationB
      );

    expect(
      calls.some(
        (candidate) =>
          candidate.id ===
          ownCall.id
      )
    ).toBe(false);

    for (const call of calls) {
      expect(
        call.organizationId
      ).toBe(organizationB);
    }
  });

  it("does not allow another organization to complete a call", async () => {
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

    const result =
      await completeCall(
        organizationB,
        call.id
      );

    expect(result).toBeNull();

    const unchanged =
      await getCall(
        organizationA,
        call.id
      );

    expect(
      unchanged?.status
    ).toBe("active");
  });

  it("does not allow another organization to fail a call", async () => {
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

    const result =
      await failCall(
        organizationB,
        call.id,
        "runtime_error",
        "Unauthorized tenant update"
      );

    expect(result).toBeNull();

    const unchanged =
      await getCall(
        organizationA,
        call.id
      );

    expect(
      unchanged?.status
    ).toBe("active");

    expect(
      unchanged?.failureCode
    ).toBeNull();

    expect(
      unchanged?.failureMessage
    ).toBeNull();
  });

  it("keeps the canonical organization identity on every returned call", async () => {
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

    const result =
      await getCall(
        organizationA,
        call.id
      );

    expect(
      result?.organizationId
    ).toBe(organizationA);
  });
});