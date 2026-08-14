import { describe, expect, it } from "vitest";
import { db } from "../../../src/db/postgres/client";

describe("Organizations database", () => {
  it("can create and read an organization", async () => {
    const slug = `test-org-${Date.now()}`;

    const insertResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id, name, slug, industry, status
      `,
      ["Test Organization", slug, "restaurant"]
    );

    const organization = insertResult.rows[0];

    expect(organization.id).toBeDefined();
    expect(organization.name).toBe("Test Organization");
    expect(organization.slug).toBe(slug);
    expect(organization.industry).toBe("restaurant");
    expect(organization.status).toBe("active");

    const readResult = await db.query(
      `
      SELECT id, name, slug, industry, status
      FROM organizations
      WHERE id = $1
      `,
      [organization.id]
    );

    expect(readResult.rows).toHaveLength(1);
    expect(readResult.rows[0].id).toBe(organization.id);

    await db.query(
      "DELETE FROM organizations WHERE id = $1",
      [organization.id]
    );
  });

  it("enforces unique organization slugs", async () => {
    const slug = `unique-test-${Date.now()}`;

    await db.query(
      `
      INSERT INTO organizations (name, slug)
      VALUES ($1, $2)
      `,
      ["First Organization", slug]
    );

    await expect(
      db.query(
        `
        INSERT INTO organizations (name, slug)
        VALUES ($1, $2)
        `,
        ["Second Organization", slug]
      )
    ).rejects.toThrow();

    await db.query(
      "DELETE FROM organizations WHERE slug = $1",
      [slug]
    );
  });
});