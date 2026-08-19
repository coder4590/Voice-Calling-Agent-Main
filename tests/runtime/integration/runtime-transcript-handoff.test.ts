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
  appendTranscriptTurn,
  listTranscriptTurns,
} from "../../../src/control-plane/transcripts/service";

import {
  buildRuntimeTranscriptTurn,
} from "../../../src/runtime/transcripts/runtime-transcript";

describe("Runtime transcript handoff", () => {
  let organizationId: string;
  let agentId: string;
  let revisionId: string;
  let deploymentId: string;
  let callId: string;
  let transcriptId: string;

  beforeAll(async () => {
    await runPostgresMigrations();

    const organization =
      await createOrganization({
        name: `Runtime Transcript ${Date.now()}`,
        slug: `runtime-transcript-${Date.now()}`,
        industry: "voice-ai",
      });

    organizationId = organization.id;

    const agent =
      await createAgent({
        organizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Runtime Transcript Test Agent",
        configuration: {
          business_name:
            "Runtime Transcript Restaurant",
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

    const call =
      await createCall({
        organizationId,
        agentId,
        revisionId,
        deploymentId,
        provider: "gemini",
        direction: "inbound",
      });

    callId = call.id;

    const transcript =
      await createTranscript(
        organizationId,
        callId
      );

    transcriptId = transcript.id;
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

  it("persists the exact runtime transcript handoff", async () => {
    const occurredAt =
      new Date("2026-08-19T00:00:00.000Z");

    const runtimeTurn =
      buildRuntimeTranscriptTurn({
        organizationId,
        transcriptId,
        sequenceNumber: 1,
        speakerRole: "customer",
        speakerIdentity: "CUSTOMER",
        text: "Assalam-o-Alaikum",
        occurredAt,
        isFinal: true,
      });

    const persisted =
      await appendTranscriptTurn(
        runtimeTurn
      );

    expect(persisted.organizationId)
      .toBe(organizationId);

    expect(persisted.transcriptId)
      .toBe(transcriptId);

    expect(persisted.sequenceNumber)
      .toBe(1);

    expect(persisted.speakerRole)
      .toBe("customer");

    expect(persisted.speakerIdentity)
      .toBe("CUSTOMER");

    expect(persisted.text)
      .toBe("Assalam-o-Alaikum");

    expect(persisted.occurredAt)
      .toEqual(occurredAt);

    expect(persisted.isFinal)
      .toBe(true);

    const turns =
      await listTranscriptTurns(
        organizationId,
        transcriptId
      );

    expect(turns).toHaveLength(1);
    expect(turns[0].id)
      .toBe(persisted.id);
  });
});
