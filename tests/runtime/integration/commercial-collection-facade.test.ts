import {
  describe,
  expect,
  it,
} from "vitest";

import * as invoiceFacade
  from "../../../src/control-plane/commercial/invoices/facade";

import * as paymentFacade
  from "../../../src/control-plane/commercial/payments/facade";

describe(
  "Commercial collection facade",
  () => {
    it(
      "exposes the complete 5G commercial collection surface",
      () => {
        expect(
          typeof invoiceFacade.getCommercialInvoiceCollectionState
        ).toBe("function");

        expect(
          typeof invoiceFacade.evaluateCommercialInvoiceCollectionState
        ).toBe("function");

        expect(
          typeof invoiceFacade.scheduleCommercialInvoiceCollectionRetry
        ).toBe("function");

        expect(
          typeof invoiceFacade.canTransitionCommercialInvoiceCollectionStatus
        ).toBe("function");

        expect(
          typeof invoiceFacade.assertValidCommercialInvoiceCollectionStatusTransition
        ).toBe("function");

        expect(
          typeof invoiceFacade.getAllowedCommercialInvoiceCollectionStatusTransitions
        ).toBe("function");

        expect(
          typeof paymentFacade.createCommercialPaymentRefund
        ).toBe("function");

        expect(
          typeof paymentFacade.listCommercialPaymentRefunds
        ).toBe("function");

        expect(
          typeof paymentFacade.createCommercialCredit
        ).toBe("function");

        expect(
          typeof paymentFacade.getCommercialCredit
        ).toBe("function");

        expect(
          typeof paymentFacade.allocateCommercialCreditToInvoice
        ).toBe("function");

        expect(
          typeof paymentFacade.createCommercialInvoiceAdjustment
        ).toBe("function");

        expect(
          typeof paymentFacade.listCommercialInvoiceAdjustments
        ).toBe("function");
      }
    );
  }
);
