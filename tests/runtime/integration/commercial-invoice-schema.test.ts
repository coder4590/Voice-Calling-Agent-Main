import {
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";

describe(
  "Commercial invoice schema",
  () => {
    beforeAll(async () => {
      await runPostgresMigrations();
    });

    it(
      "creates the commercial invoice table",
      async () => {
        const result =
          await db.query(
            `
              SELECT
                column_name,
                data_type
              FROM information_schema.columns
              WHERE table_name = 'commercial_invoices'
              ORDER BY ordinal_position
            `
          );

        expect(
          result.rows.length
        ).toBeGreaterThan(0);

        const columns =
          new Set(
            result.rows.map(
              (row) =>
                row.column_name
            )
          );

        expect(
          columns.has("id")
        ).toBe(true);

        expect(
          columns.has("invoice_number")
        ).toBe(true);

        expect(
          columns.has("billing_period_id")
        ).toBe(true);

        expect(
          columns.has("subtotal_minor")
        ).toBe(true);

        expect(
          columns.has("total_minor")
        ).toBe(true);

        expect(
          columns.has("status")
        ).toBe(true);

        expect(
          columns.has("payment_status")
        ).toBe(true);
      }
    );

    it(
      "enforces one invoice per billing period",
      async () => {
        const constraint =
          await db.query(
            `
              SELECT indexname
              FROM pg_indexes
              WHERE tablename =
                'commercial_invoices'
                AND indexname =
                'commercial_invoices_unique_period'
            `
          );

        expect(
          constraint.rows
        ).toHaveLength(1);
      }
    );

    it(
      "enforces customer-facing invoice-number uniqueness",
      async () => {
        const result =
          await db.query(
            `
              SELECT indexname
              FROM pg_indexes
              WHERE tablename =
                'commercial_invoices'
                AND indexname =
                'idx_commercial_invoices_invoice_number'
            `
          );

        expect(
          result.rows
        ).toHaveLength(1);
      }
    );
  }
);
