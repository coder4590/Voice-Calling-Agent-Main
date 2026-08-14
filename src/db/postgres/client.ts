import pg from "pg";

const { Pool } = pg;

export const db = new Pool({
  host: process.env.POSTGRES_HOST ?? "localhost",
  port: Number(process.env.POSTGRES_PORT ?? 5432),
  database: process.env.POSTGRES_DB ?? "nom_nosh",
  user: process.env.POSTGRES_USER ?? "nom_nosh",
  password: process.env.POSTGRES_PASSWORD ?? "nom_nosh_dev_password",
  max: 10,
});

export async function checkDatabaseConnection(): Promise<void> {
  const client = await db.connect();

  try {
    await client.query("SELECT 1");
  } finally {
    client.release();
  }
}