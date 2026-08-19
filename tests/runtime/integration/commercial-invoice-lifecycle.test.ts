import {
  describe,
  expect,
  it,
} from "vitest";

import {
  assertValidCommercialInvoicePaymentStatusTransition,
  assertValidCommercialInvoiceStatusTransition,
  canTransitionCommercialInvoicePaymentStatus,
  canTransitionCommercialInvoiceStatus,
  getAllowedCommercialInvoicePaymentStatusTransitions,
  getAllowedCommercialInvoiceStatusTransitions,
} from "../../../src/control-plane/commercial/invoices/lifecycle";

describe(
  "Commercial invoice lifecycle",
  () => {
    it(
      "allows draft invoices to become issued or void",
      () => {
        expect(
          canTransitionCommercialInvoiceStatus(
            "draft",
            "issued"
          )
        ).toBe(true);

        expect(
          canTransitionCommercialInvoiceStatus(
            "draft",
            "void"
          )
        ).toBe(true);

        expect(() =>
          assertValidCommercialInvoiceStatusTransition(
            "draft",
            "issued"
          )
        ).not.toThrow();
      }
    );

    it(
      "allows issued invoices to become void",
      () => {
        expect(
          canTransitionCommercialInvoiceStatus(
            "issued",
            "void"
          )
        ).toBe(true);
      }
    );

    it(
      "makes void invoice terminal",
      () => {
        expect(
          getAllowedCommercialInvoiceStatusTransitions(
            "void"
          )
        ).toEqual([]);

        expect(() =>
          assertValidCommercialInvoiceStatusTransition(
            "void",
            "issued"
          )
        ).toThrow(
          "Invalid commercial invoice status transition: void -> issued"
        );
      }
    );

    it(
      "rejects invalid invoice status transitions",
      () => {
        expect(() =>
          assertValidCommercialInvoiceStatusTransition(
            "issued",
            "draft"
          )
        ).toThrow(
          "Invalid commercial invoice status transition"
        );
      }
    );

    it(
      "allows same-state invoice status transitions",
      () => {
        expect(
          canTransitionCommercialInvoiceStatus(
            "issued",
            "issued"
          )
        ).toBe(true);
      }
    );

    it(
      "allows payment progression toward paid",
      () => {
        expect(
          canTransitionCommercialInvoicePaymentStatus(
            "not_paid",
            "partially_paid"
          )
        ).toBe(true);

        expect(
          canTransitionCommercialInvoicePaymentStatus(
            "not_paid",
            "paid"
          )
        ).toBe(true);

        expect(
          canTransitionCommercialInvoicePaymentStatus(
            "partially_paid",
            "paid"
          )
        ).toBe(true);
      }
    );

    it(
      "makes paid payment status terminal",
      () => {
        expect(
          getAllowedCommercialInvoicePaymentStatusTransitions(
            "paid"
          )
        ).toEqual([]);

        expect(() =>
          assertValidCommercialInvoicePaymentStatusTransition(
            "paid",
            "not_paid"
          )
        ).toThrow(
          "Invalid commercial invoice payment status transition"
        );
      }
    );

    it(
      "rejects payment regression",
      () => {
        expect(() =>
          assertValidCommercialInvoicePaymentStatusTransition(
            "partially_paid",
            "not_paid"
          )
        ).toThrow(
          "Invalid commercial invoice payment status transition"
        );
      }
    );

    it(
      "allows same-state payment transitions",
      () => {
        expect(
          canTransitionCommercialInvoicePaymentStatus(
            "paid",
            "paid"
          )
        ).toBe(true);
      }
    );
  }
);
