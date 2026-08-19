import fs from "fs";
import path from "path";
import { db } from "./client";

const MIGRATIONS_DIR = path.join(
  process.cwd(),
  "src",
  "db",
  "postgres",
  "migrations"
);

export async function runPostgresMigrations(): Promise<void> {
  const client = await db.connect();

  try {
    await client.query(
      "SELECT pg_advisory_lock(hashtext($1))",
      ["nom_nosh_postgres_migrations"]
    );

    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const files = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((file) =>
        file.endsWith(".sql")
      )
      .sort();

    for (const file of files) {
      const version =
        file.replace(/\.sql$/, "");

      const existing =
        await client.query(
          `
            SELECT 1
            FROM schema_migrations
            WHERE version = $1
            LIMIT 1
          `,
          [version]
        );

      if (
        existing.rows.length > 0
      ) {
        continue;
      }

      const migrationPath =
        path.join(
          MIGRATIONS_DIR,
          file
        );

      const sql =
        fs.readFileSync(
          migrationPath,
          "utf8"
        ).trim();

      if (!sql) {
        throw new Error(
          `Migration is empty: ${file}`
        );
      }

      try {
        await client.query("BEGIN");

        await client.query(sql);

        await client.query(
          `
            INSERT INTO schema_migrations (
              version
            )
            VALUES ($1)
          `,
          [version]
        );

        await client.query(
          "COMMIT"
        );

        console.log(
          `[POSTGRES MIGRATION] Applied ${file}`
        );
      } catch (error) {
        await client.query(
          "ROLLBACK"
        );

        throw new Error(
          `PostgreSQL migration failed: ${file}: ${
            error instanceof Error
              ? error.message
              : String(error)
          }`
        );
      }
    }
  } finally {
    try {
      await client.query(
        "SELECT pg_advisory_unlock(hashtext($1))",
        ["nom_nosh_postgres_migrations"]
      );
    } finally {
      client.release();
    }
  }
}
