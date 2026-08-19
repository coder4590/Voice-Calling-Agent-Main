import {
  beforeAll,
  afterAll,
  describe,
  expect,
  it,
} from "vitest";

import { db } from "../../../src/db/postgres/client";
import {
  runPostgresMigrations,
} from "../../../src/db/postgres/migrator";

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

import {
  createCall,
} from "../../../src/control-plane/calls/service";

import {
  createTranscript,
  completeTranscript,
  failTranscript,
  getTranscript,
} from "../../../src/control-plane/transcripts/service";

describe("Runtime transcript lifecycle", () => {
  let organizationId: string;
  let agentId: string;
  let revisionId: string;
  let deploymentId: string;

  beforeAll(async () => {
    await runPostgresMigrations();

    const organization =
      await createOrganization({
        name: `Transcript Lifecycle ${Date.now()}`,
        slug: `transcript-lifecycle-${Date.now()}`,
        industry: "voice-ai",
      });

    organizationId = organization.id;

    const agent =
      await createAgent({
        organizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Transcript Lifecycle Test Agent",
        configuration: {
          business_name:
            "Transcript Lifecycle Restaurant",
          language: "roman_urdu",
          voice: "Kore",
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
          environment: "production",
          provider: "gemini",
        }
      );

    deploymentId = deployment.id;
  });

  afterAll(async () => {
    await db.query(
      `
        DELETE FROM organizations
        WHERE id = $1
      `,
      [organizationId]
    );
  });

  async function createTranscriptForCall() {
    const call =
      await createCall({
        organizationId,
        agentId,
        revisionId,
        deploymentId,
        provider: "gemini",
        direction: "inbound",
      });

    return createTranscript(
      organizationId,
      call.id
    );
  }

  it("completes an active transcript exactly once", async () => {
    const transcript =
      await createTranscriptForCall();

    const completed =
      await completeTranscript(
        organizationId,
        transcript.id
      );

    expect(
      completed?.status
    ).toBe("completed");

    const persisted =
      await getTranscript(
        organizationId,
        transcript.id
      );

    expect(
      persisted?.status
    ).toBe("completed");

    const secondCompletion =
      await completeTranscript(
        organizationId,
        transcript.id
      );

    expect(
      secondCompletion
    ).toBeNull();
  });

  it("fails an active transcript exactly once", async () => {
    const transcript =
      await createTranscriptForCall();

    const failed =
      await failTranscript(
        organizationId,
        transcript.id
      );

    expect(
      failed?.status
    ).toBe("failed");

    const persisted =
      await getTranscript(
        organizationId,
        transcript.id
      );

    expect(
      persisted?.status
    ).toBe("failed");

    const secondFailure =
      await failTranscript(
        organizationId,
        transcript.id
      );

    expect(
      secondFailure
    ).toBeNull();
  });
});
