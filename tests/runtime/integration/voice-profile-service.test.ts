import {
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";

import {
  createVoiceProfile,
  getVoiceProfile,
  listVoiceProfiles,
  updateVoiceProfile,
} from "../../../src/control-plane/agents/voice-profile-service";

beforeAll(async () => {
  await runPostgresMigrations();
});

async function createOrganization(
  slug: string
): Promise<string> {
  const result = await db.query(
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
      `Voice Profile ${slug}`,
      `voice-profile-${slug}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`,
      "voice-ai",
    ]
  );

  return result.rows[0].id;
}

describe("Voice profile service", () => {
  it("creates a voice profile with normalized values", async () => {
    const organizationId =
      await createOrganization("create");

    try {
      const profile =
        await createVoiceProfile({
          organizationId,
          name: " Pakistani Warm Voice ",
          language: "ur",
          locale: "ur-PK",
          dialect: "pakistani",
          script: "latin",
          normalization: "roman_urdu",
          voice: " female_1 ",
          style: " warm ",
          speed: 0.95,
        });

      expect(profile.id).toBeTruthy();
      expect(profile.organizationId).toBe(
        organizationId
      );
      expect(profile.name).toBe(
        "Pakistani Warm Voice"
      );
      expect(profile.language).toBe(
        "ur"
      );

      expect(profile.locale).toBe(
        "ur-PK"
      );

      expect(profile.dialect).toBe(
        "pakistani"
      );

      expect(profile.script).toBe(
        "latin"
      );

      expect(profile.normalization).toBe(
        "roman_urdu"
      );
      expect(profile.dialect).toBe(
        "pakistani"
      );
      expect(profile.voice).toBe(
        "female_1"
      );
      expect(profile.style).toBe(
        "warm"
      );
      expect(profile.speed).toBe(0.95);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("uses the default speed when omitted", async () => {
    const organizationId =
      await createOrganization("default-speed");

    try {
      const profile =
        await createVoiceProfile({
          organizationId,
          name: "Default Speed Voice",
          language: "en",
          locale: "en-PK",
          dialect: "standard",
          script: "latin",
          normalization: "none",
          voice: "voice_1",
        });

      expect(profile.speed).toBe(1);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects invalid speed", async () => {
    const organizationId =
      await createOrganization("invalid-speed");

    try {
      await expect(
        createVoiceProfile({
          organizationId,
          name: "Invalid Speed Voice",
          language: "en",
          locale: "en-PK",
          dialect: "standard",
          script: "latin",
          normalization: "none",
          voice: "voice_1",
          speed: 2.1,
        })
      ).rejects.toThrow(
        "Voice profile speed must be greater than 0 and less than or equal to 2"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects missing required text fields", async () => {
    const organizationId =
      await createOrganization("required");

    try {
      await expect(
        createVoiceProfile({
          organizationId,
          name: "   ",
          language: "en",
          locale: "en-PK",
          dialect: "standard",
          script: "latin",
          normalization: "none",
          voice: "voice_1",
        })
      ).rejects.toThrow(
        "Voice profile name is required"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects an invalid locale for the selected language", async () => {
    const organizationId =
      await createOrganization("invalid-locale");

    try {
      await expect(
        createVoiceProfile({
          organizationId,
          name: "Invalid Locale Voice",
          language: "ur",
          locale: "en-PK",
          dialect: "pakistani",
          script: "latin",
          normalization: "roman_urdu",
          voice: "female_1",
        })
      ).rejects.toThrow(
        "Locale is not supported for language"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects invalid Roman Urdu normalization combinations", async () => {
    const organizationId =
      await createOrganization("invalid-normalization");

    try {
      await expect(
        createVoiceProfile({
          organizationId,
          name: "Invalid Normalization Voice",
          language: "ur",
          locale: "ur-PK",
          dialect: "pakistani",
          script: "arabic",
          normalization: "roman_urdu",
          voice: "female_1",
        })
      ).rejects.toThrow(
        "roman_urdu normalization requires Urdu language with Latin script"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("updates a voice profile", async () => {
    const organizationId =
      await createOrganization("update");

    try {
      const created =
        await createVoiceProfile({
          organizationId,
          name: "Original Voice",
          language: "en",
          locale: "en-PK",
          dialect: "standard",
          script: "latin",
          normalization: "none",
          voice: "voice_1",
          style: "professional",
          speed: 1,
        });

      const updated =
        await updateVoiceProfile(
          organizationId,
          created.id,
          {
            name: "Updated Voice",
            language: "ur",
            locale: "ur-PK",
            dialect: "pakistani",
            script: "latin",
            normalization: "roman_urdu",
            voice: "female_1",
            style: "warm",
            speed: 0.9,
          }
        );

      expect(updated).toBeDefined();
      expect(updated?.name).toBe(
        "Updated Voice"
      );
      expect(updated?.language).toBe(
        "ur"
      );
      expect(updated?.dialect).toBe(
        "pakistani"
      );
      expect(updated?.voice).toBe(
        "female_1"
      );
      expect(updated?.style).toBe(
        "warm"
      );
      expect(updated?.speed).toBe(0.9);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("reads and lists only profiles belonging to the organization", async () => {
    const organizationA =
      await createOrganization("scope-a");

    const organizationB =
      await createOrganization("scope-b");

    try {
      const profileA =
        await createVoiceProfile({
          organizationId:
            organizationA,
          name: "Organization A Voice",
          language: "ur",
          locale: "ur-PK",
          dialect: "pakistani",
          script: "latin",
          normalization: "roman_urdu",
          voice: "female_1",
        });

      await createVoiceProfile({
        organizationId:
          organizationB,
        name: "Organization B Voice",
        language: "en",
        locale: "en-PK",
        dialect: "standard",
        script: "latin",
        normalization: "none",
        voice: "voice_2",
      });

      const own =
        await getVoiceProfile(
          organizationA,
          profileA.id
        );

      expect(own?.id).toBe(
        profileA.id
      );

      const crossTenant =
        await getVoiceProfile(
          organizationB,
          profileA.id
        );

      expect(
        crossTenant
      ).toBeNull();

      const list =
        await listVoiceProfiles(
          organizationA
        );

      expect(list).toHaveLength(1);
      expect(list[0].id).toBe(
        profileA.id
      );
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
  });
});
