import {
  describe,
  expect,
  it,
} from "vitest";

import * as paymentFacade
  from "../../../src/control-plane/commercial/payments/facade";

describe(
  "Commercial payment facade",
  () => {
    it(
      "exposes the complete public payment application surface",
      () => {
        expect(
          typeof paymentFacade.createCommercialPayment
        ).toBe("function");

        expect(
          typeof paymentFacade.getCommercialPayment
        ).toBe("function");

        expect(
          typeof paymentFacade.listCommercialInvoicePayments
        ).toBe("function");

        expect(
          typeof paymentFacade.allocateCommercialPaymentToInvoice
        ).toBe("function");

        expect(
          typeof paymentFacade.getCommercialInvoicePaymentBalance
        ).toBe("function");

        expect(
          typeof paymentFacade.reconcileCommercialInvoicePayments
        ).toBe("function");

        expect(
          typeof paymentFacade.canTransitionCommercialPaymentStatus
        ).toBe("function");

        expect(
          typeof paymentFacade.assertValidCommercialPaymentStatusTransition
        ).toBe("function");

        expect(
          typeof paymentFacade.getAllowedCommercialPaymentStatusTransitions
        ).toBe("function");
      }
    );
  }
);
