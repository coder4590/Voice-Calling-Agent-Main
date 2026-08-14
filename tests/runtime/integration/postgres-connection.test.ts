import { describe, expect, it } from "vitest";
import { db, checkDatabaseConnection } from "../../../src/db/postgres/client";

describe("PostgreSQL connection", () => {
  it("connects to the development database", async () => {
    await expect(checkDatabaseConnection()).resolves.toBeUndefined();
  });

  it("can execute a basic query", async () => {
    const result = await db.query("SELECT 1 AS value");

    expect(result.rows[0].value).toBe(1);
  });
});