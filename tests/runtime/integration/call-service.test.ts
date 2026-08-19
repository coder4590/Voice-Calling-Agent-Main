import {
  beforeAll,
  afterAll,
  describe,
  expect,
  it,
} from "vitest";

import {
  createCall,
  getCall,
  listCalls,
  completeCall,
  failCall,
} from "../../../src/control-plane/calls/service";

import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";

import {
  createAgent,
} from "../../../src/control-plane/agents/service";

import {
  createAgentRevision,
} from "../../../src/control-plane/agents/revision-service";

import {
  createAgentDeployment,
} from "../../../src/control-plane/agents/deployment-service";

import {
  createOrganization,
} from "../../../src/control-plane/organizations/service";

describe("Call service", () => {
  let organizationA: string;
  let organizationB: string;

  let agentId: string;
  let revisionId: string;
  let deploymentId: string;

  beforeAll(async () => {
    await runPostgresMigrations();

    const organizationAResult =
      await createOrganization({
        name: `Call Service A ${Date.now()}`,
        slug: `call-service-a-${Date.now()}`,
        industry: "voice-ai",
      });

    organizationA =
      organizationAResult.id;

    const organizationBResult =
      await createOrganization({
        name: `Call Service B ${Date.now()}`,
        slug: `call-service-b-${Date.now()}`,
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
          "Call Service Test Agent",
        configuration: {
          business_name:
            "Call Service Test Restaurant",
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

    revisionId = revision.id;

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

  it("creates a canonical organization-scoped call", async () => {
    const call =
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
        callerNumber:
          "+923001234567",
        destinationNumber:
          "+923009876543",
      });

    expect(call.id).toBeTruthy();

    expect(
      call.organizationId
    ).toBe(organizationA);

    expect(call.agentId).toBe(
      agentId
    );

    expect(
      call.revisionId
    ).toBe(revisionId);

    expect(
      call.deploymentId
    ).toBe(deploymentId);

    expect(call.provider).toBe(
      "gemini"
    );

    expect(call.direction).toBe(
      "inbound"
    );

    expect(
      call.callerNumber
    ).toBe("+923001234567");

    expect(
      call.destinationNumber
    ).toBe("+923009876543");

    expect(call.status).toBe(
      "active"
    );

    expect(call.endedAt).toBeNull();
  });

  it("reads only calls belonging to the organization", async () => {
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

    const ownResult =
      await getCall(
        organizationA,
        ownCall.id
      );

    expect(
      ownResult?.id
    ).toBe(ownCall.id);

    const foreignResult =
      await getCall(
        organizationB,
        ownCall.id
      );

    expect(
      foreignResult
    ).toBeNull();
  });

  it("lists calls only for the requested organization", async () => {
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

    const calls =
      await listCalls(
        organizationA
      );

    expect(
      calls.some(
        (call) =>
          call.id === callA.id
      )
    ).toBe(true);

    for (const call of calls) {
      expect(
        call.organizationId
      ).toBe(organizationA);
    }
  });

  it("completes only an active call", async () => {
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
      await completeCall(
        organizationA,
        call.id
      );

    expect(
      completed?.status
    ).toBe("completed");

    expect(
      completed?.endedAt
    ).toBeInstanceOf(Date);

    const secondAttempt =
      await completeCall(
        organizationA,
        call.id
      );

    expect(
      secondAttempt
    ).toBeNull();
  });

  it("fails only an active call", async () => {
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

    const failed =
      await failCall(
        organizationA,
        call.id,
        "runtime_error",
        "Gemini runtime disconnected"
      );

    expect(
      failed?.status
    ).toBe("failed");

    expect(
      failed?.failureCode
    ).toBe("runtime_error");

    expect(
      failed?.failureMessage
    ).toBe(
      "Gemini runtime disconnected"
    );

    expect(
      failed?.endedAt
    ).toBeInstanceOf(Date);

    const secondAttempt =
      await failCall(
        organizationA,
        call.id,
        "another_error",
        "Should not update"
      );

    expect(
      secondAttempt
    ).toBeNull();
  });

  it("does not allow a foreign organization to complete a call", async () => {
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

  it("rejects an empty provider", async () => {
    await expect(
      createCall({
        organizationId:
          organizationA,
        agentId,
        revisionId,
        deploymentId,
        provider:
          "   ",
      })
    ).rejects.toThrow(
      "Call provider is required"
    );
  });

  it("requires a failure code when failing a call", async () => {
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

    await expect(
      failCall(
        organizationA,
        call.id,
        "   ",
        "Missing failure code"
      )
    ).rejects.toThrow(
      "Call failure code is required"
    );
  });
});