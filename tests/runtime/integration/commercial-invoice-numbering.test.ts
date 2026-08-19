import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";

import {
  allocateCommercialInvoiceNumber,
} from "../../../src/control-plane/commercial/invoices/service";

describe(
  "Commercial invoice numbering",
  () => {
    const yearA = 2097;
    const yearB = 2098;

    beforeAll(async () => {
      await runPostgresMigrations();

      await db.query(
        `
          DELETE FROM commercial_invoice_number_counters
          WHERE invoice_year IN ($1, $2)
        `,
        [
          yearA,
          yearB,
        ]
      );
    });

    afterAll(async () => {
      await db.query(
        `
          DELETE FROM commercial_invoice_number_counters
          WHERE invoice_year IN ($1, $2)
        `,
        [
          yearA,
          yearB,
        ]
      );
    });

    it(
      "allocates unique sequential invoice numbers concurrently",
      async () => {
        const issuedAt =
          new Date(
            "2097-04-15T00:00:00.000Z"
          );

        const numbers =
          await Promise.all([
            allocateCommercialInvoiceNumber(
              issuedAt
            ),
            allocateCommercialInvoiceNumber(
              issuedAt
            ),
            allocateCommercialInvoiceNumber(
              issuedAt
            ),
          ]);

        expect(
          numbers
        ).toHaveLength(3);

        expect(
          new Set(numbers).size
        ).toBe(3);

        expect(
          numbers.sort()
        ).toEqual([
          "INV-2097-000001",
          "INV-2097-000002",
          "INV-2097-000003",
        ]);
      }
    );

    it(
      "starts a separate yearly counter",
      async () => {
        const number =
          await allocateCommercialInvoiceNumber(
            new Date(
              "2098-01-01T00:00:00.000Z"
            )
          );

        expect(
          number
        ).toBe(
          "INV-2098-000001"
        );
      }
    );

    it(
      "persists the counter state",
      async () => {
        const result =
          await db.query(
            `
              SELECT
                invoice_year,
                last_number
              FROM commercial_invoice_number_counters
              WHERE invoice_year IN (
                $1,
                $2
              )
              ORDER BY
                invoice_year ASC
            `,
            [
              yearA,
              yearB,
            ]
          );

        expect(
          result.rows
        ).toEqual([
          {
            invoice_year: yearA,
            last_number: "3",
          },
          {
            invoice_year: yearB,
            last_number: "1",
          },
        ]);
      }
    );
  }
);
