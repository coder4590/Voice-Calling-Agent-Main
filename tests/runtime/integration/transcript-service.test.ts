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
  getTranscript,
  getTranscriptByCall,
  appendTranscriptTurn,
  listTranscriptTurns,
  completeTranscript,
  failTranscript,
} from "../../../src/control-plane/transcripts/service";

describe("Transcript service", () => {
  let organizationA: string;
  let organizationB: string;

  let agentId: string;
  let revisionId: string;
  let deploymentId: string;

  beforeAll(async () => {
    await runPostgresMigrations();

    const orgA =
      await createOrganization({
        name: `Transcript Service A ${Date.now()}`,
        slug: `transcript-service-a-${Date.now()}`,
        industry: "voice-ai",
      });

    organizationA = orgA.id;

    const orgB =
      await createOrganization({
        name: `Transcript Service B ${Date.now()}`,
        slug: `transcript-service-b-${Date.now()}`,
        industry: "voice-ai",
      });

    organizationB = orgB.id;

    const agent =
      await createAgent({
        organizationId: organizationA,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Transcript Service Test Agent",
        configuration: {
          business_name:
            "Transcript Service Test Restaurant",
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
        WHERE id IN ($1, $2)
      `,
      [
        organizationA,
        organizationB,
      ]
    );
  });

  async function createTestCall(
    organizationId: string
  ) {
    return createCall({
      organizationId,
      agentId,
      revisionId,
      deploymentId,
      provider: "gemini",
      direction: "inbound",
    });
  }

  it("creates and reads an organization-scoped transcript", async () => {
    const call =
      await createTestCall(
        organizationA
      );

    const transcript =
      await createTranscript(
        organizationA,
        call.id
      );

    expect(transcript.id).toBeTruthy();
    expect(
      transcript.organizationId
    ).toBe(organizationA);

    expect(
      transcript.callId
    ).toBe(call.id);

    expect(
      transcript.status
    ).toBe("active");

    const read =
      await getTranscript(
        organizationA,
        transcript.id
      );

    expect(read?.id).toBe(
      transcript.id
    );

    const byCall =
      await getTranscriptByCall(
        organizationA,
        call.id
      );

    expect(byCall?.id).toBe(
      transcript.id
    );
  });

  it("prevents cross-organization transcript reads", async () => {
    const call =
      await createTestCall(
        organizationA
      );

    const transcript =
      await createTranscript(
        organizationA,
        call.id
      );

    const foreignRead =
      await getTranscript(
        organizationB,
        transcript.id
      );

    expect(
      foreignRead
    ).toBeNull();

    const foreignByCall =
      await getTranscriptByCall(
        organizationB,
        call.id
      );

    expect(
      foreignByCall
    ).toBeNull();
  });

  it("appends ordered transcript turns", async () => {
    const call =
      await createTestCall(
        organizationA
      );

    const transcript =
      await createTranscript(
        organizationA,
        call.id
      );

    const first =
      await appendTranscriptTurn({
        organizationId:
          organizationA,
        transcriptId:
          transcript.id,
        sequenceNumber: 1,
        speakerRole:
          "customer",
        speakerIdentity:
          "CUSTOMER",
        text:
          "Assalam-o-Alaikum",
      });

    const second =
      await appendTranscriptTurn({
        organizationId:
          organizationA,
        transcriptId:
          transcript.id,
        sequenceNumber: 2,
        speakerRole:
          "agent",
        speakerIdentity:
          "FATIMA",
        text:
          "Wa Alaikum Assalam",
      });

    expect(
      first.sequenceNumber
    ).toBe(1);

    expect(
      second.sequenceNumber
    ).toBe(2);

    const turns =
      await listTranscriptTurns(
        organizationA,
        transcript.id
      );

    expect(
      turns.map(
        (turn) =>
          turn.sequenceNumber
      )
    ).toEqual([1, 2]);

    expect(
      turns[0].speakerRole
    ).toBe("customer");

    expect(
      turns[1].speakerRole
    ).toBe("agent");
  });

  it("rejects invalid transcript turns", async () => {
    const call =
      await createTestCall(
        organizationA
      );

    const transcript =
      await createTranscript(
        organizationA,
        call.id
      );

    await expect(
      appendTranscriptTurn({
        organizationId:
          organizationA,
        transcriptId:
          transcript.id,
        sequenceNumber: 0,
        speakerRole:
          "customer",
        speakerIdentity:
          "CUSTOMER",
        text:
          "Invalid",
      })
    ).rejects.toThrow(
      "Transcript sequence number must be a positive integer"
    );

    await expect(
      appendTranscriptTurn({
        organizationId:
          organizationA,
        transcriptId:
          transcript.id,
        sequenceNumber: 1,
        speakerRole:
          "customer",
        speakerIdentity:
          "CUSTOMER",
        text: "   ",
      })
    ).rejects.toThrow(
      "Transcript text is required"
    );
  });

  it("completes an active transcript", async () => {
    const call =
      await createTestCall(
        organizationA
      );

    const transcript =
      await createTranscript(
        organizationA,
        call.id
      );

    const completed =
      await completeTranscript(
        organizationA,
        transcript.id
      );

    expect(
      completed?.status
    ).toBe("completed");

    const second =
      await completeTranscript(
        organizationA,
        transcript.id
      );

    expect(second).toBeNull();
  });

  it("fails an active transcript", async () => {
    const call =
      await createTestCall(
        organizationA
      );

    const transcript =
      await createTranscript(
        organizationA,
        call.id
      );

    const failed =
      await failTranscript(
        organizationA,
        transcript.id
      );

    expect(
      failed?.status
    ).toBe("failed");

    const second =
      await failTranscript(
        organizationA,
        transcript.id
      );

    expect(second).toBeNull();
  });
});
