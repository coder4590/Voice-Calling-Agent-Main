import { describe, expect, it } from "vitest";
import { db } from "../../../src/db/postgres/client";

describe("Users database", () => {
  it("can create and read a user", async () => {
    const email = `test-${Date.now()}@example.com`;

    const insertResult = await db.query(
      `
      INSERT INTO users (email, full_name)
      VALUES ($1, $2)
      RETURNING id, email, full_name, status
      `,
      [email, "Test User"]
    );

    const user = insertResult.rows[0];

    expect(user.id).toBeDefined();
    expect(user.email).toBe(email);
    expect(user.full_name).toBe("Test User");
    expect(user.status).toBe("active");

    const readResult = await db.query(
      `
      SELECT id, email, full_name, status
      FROM users
      WHERE id = $1
      `,
      [user.id]
    );

    expect(readResult.rows).toHaveLength(1);
    expect(readResult.rows[0].id).toBe(user.id);

    await db.query(
      "DELETE FROM users WHERE id = $1",
      [user.id]
    );
  });

  it("enforces unique user emails", async () => {
    const email = `unique-${Date.now()}@example.com`;

    const first = await db.query(
      `
      INSERT INTO users (email, full_name)
      VALUES ($1, $2)
      RETURNING id
      `,
      [email, "First User"]
    );

    await expect(
      db.query(
        `
        INSERT INTO users (email, full_name)
        VALUES ($1, $2)
        `,
        [email, "Second User"]
      )
    ).rejects.toThrow();

    await db.query(
      "DELETE FROM users WHERE id = $1",
      [first.rows[0].id]
    );
  });
});