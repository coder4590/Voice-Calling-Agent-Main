import { beforeAll, describe, expect, it } from "vitest";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";
import { db } from "../../../src/db/postgres/client";

import {
  createAgent,
  findAgent,
  updateAgent,
} from "../../../src/control-plane/agents/service";
import {
  createAgentRevision,
  getAgentRevision,
  getAgentRevisionById,
  listAgentRevisions,
} from "../../../src/control-plane/agents/revision-service";
import {
  createVoiceProfile,
  updateVoiceProfile,
} from "../../../src/control-plane/agents/voice-profile-service";


const validConfiguration = {
  business_name: "Revision Restaurant",
  language: "roman_urdu",
  voice: "Kore",
};
beforeAll(async () => {
  await runPostgresMigrations();
});
describe("Agent revisions database", () => {
    it("snapshots a voice profile into the revision and preserves the snapshot", async () => {
    const organizationResult =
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
          `Revision Voice Profile ${Date.now()}`,
          `revision-voice-profile-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 8)}`,
          "voice-ai",
        ]
      );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const agent =
        await createAgent({
          organizationId,
          agentTypeKey:
            "restaurant_order",
          agentTypeVersion: 1,
          name:
            "Revision Voice Profile Agent",
          configuration: {
            business_name:
              "Revision Voice Restaurant",
            language:
              "roman_urdu",
            voice:
              "Kore",
          },
        });

      const voiceProfile =
        await createVoiceProfile({
          organizationId,
          name:
            "Pakistani Warm Voice",
          language:
            "ur",
          locale:
            "ur-PK",
          dialect:
            "pakistani",
          script:
            "latin",
          normalization:
            "roman_urdu",
          voice:
            "female_1",
          style:
            "warm",
          speed:
            0.95,
        });

      const revision =
        await createAgentRevision(
          agent,
          null,
          voiceProfile
        );

      expect(
        revision.voiceProfile
      ).toEqual({
        id: voiceProfile.id,
        name:
          "Pakistani Warm Voice",
        language:
          "ur",
        locale:
          "ur-PK",
        dialect:
          "pakistani",
        script:
          "latin",
        normalization:
          "roman_urdu",
        voice:
          "female_1",
        style:
          "warm",
        speed:
          0.95,
      });

      await updateVoiceProfile(
        organizationId,
        voiceProfile.id,
        {
          name:
            "Updated Voice",
          voice:
            "voice_2",
          style:
            "professional",
          speed:
            1.1,
        }
      );

      const persistedRevision =
        await getAgentRevisionById(
          organizationId,
          agent.id,
          revision.id
        );

      expect(
        persistedRevision
      ).not.toBeNull();

      expect(
        persistedRevision!.voiceProfile
      ).toEqual({
        id: voiceProfile.id,
        name:
          "Pakistani Warm Voice",
        language:
          "ur",
        locale:
          "ur-PK",
        dialect:
          "pakistani",
        script:
          "latin",
        normalization:
          "roman_urdu",
        voice:
          "female_1",
        style:
          "warm",
        speed:
          0.95,
      });
    } finally {
      await db.query(
        `
          DELETE FROM organizations
          WHERE id = $1
        `,
        [organizationId]
      );
    }
  });




  it("returns the stored voice profile snapshot through revision reads", async () => {
    const organizationResult =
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
          `Revision Voice Read ${Date.now()}`,
          `revision-voice-read-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 8)}`,
          "voice-ai",
        ]
      );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const agent =
        await createAgent({
          organizationId,
          agentTypeKey: "restaurant_order",
          agentTypeVersion: 1,
          name: "Revision Voice Read Agent",
          configuration: validConfiguration,
        });

      const profile =
        await createVoiceProfile({
          organizationId,
          name: "Read Model Voice",
          language: "ur",
          locale: "ur-PK",
          dialect: "pakistani",
          script: "latin",
          normalization: "roman_urdu",
          voice: "female_1",
          style: "warm",
          speed: 0.95,
        });

      const revision =
        await createAgentRevision(
          agent,
          null,
          profile
        );

      const readRevision =
        await getAgentRevision(
          organizationId,
          agent.id,
          revision.revisionNumber
        );

      expect(
        readRevision?.voiceProfile
      ).toEqual(
        revision.voiceProfile
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("creates immutable revision snapshots", async () => {
    const slug = `agent-revision-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Agent Revision Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      const agent = await createAgent({
        organizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Revision Agent",
        configuration: validConfiguration,
      });

      const firstRevision = await createAgentRevision(
        agent,
        null
      );

      expect(firstRevision.revisionNumber).toBe(1);
      expect(firstRevision.agentId).toBe(agent.id);
      expect(firstRevision.organizationId).toBe(
        organizationId
      );
      expect(firstRevision.configuration).toEqual(
        validConfiguration
      );
      expect(firstRevision.runtimeProfile).toBe(
        "voice_ordering_v1"
      );

      const updated = await updateAgent(
        organizationId,
        agent.id,
        {
          configuration: {
            business_name: "Updated Revision Restaurant",
              language: "roman_urdu",
            voice: "Kore",
          },
        }
      );

      expect(updated?.configuration.business_name).toBe(
        "Updated Revision Restaurant"
      );

      const secondRevision = await createAgentRevision(
        updated!,
        null
      );

      expect(secondRevision.revisionNumber).toBe(2);

      const originalRevision = await getAgentRevision(
        organizationId,
        agent.id,
        1
      );

      expect(
        originalRevision?.configuration.business_name
      ).toBe("Revision Restaurant");

      expect(
        secondRevision.configuration.business_name
      ).toBe("Updated Revision Restaurant");
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("isolates revisions by organization", async () => {
    const timestamp = Date.now();

    const ownerResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Revision Owner Organization",
        `revision-owner-${timestamp}`,
        "voice-ai",
      ]
    );

    const otherResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Revision Other Organization",
        `revision-other-${timestamp}`,
        "voice-ai",
      ]
    );

    const ownerOrganizationId = ownerResult.rows[0].id;
    const otherOrganizationId = otherResult.rows[0].id;

    try {
      const agent = await createAgent({
        organizationId: ownerOrganizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Protected Revision Agent",
        configuration: validConfiguration,
      });

      const revision = await createAgentRevision(
        agent,
        null
      );

      const foundThroughWrongOrganization =
        await getAgentRevision(
          otherOrganizationId,
          agent.id,
          revision.revisionNumber
        );

      expect(
        foundThroughWrongOrganization
      ).toBeNull();

      const ownerRevisions =
        await listAgentRevisions(
          ownerOrganizationId,
          agent.id
        );

      expect(ownerRevisions).toHaveLength(1);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [ownerOrganizationId]
      );

      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [otherOrganizationId]
      );
    }
  });
});
