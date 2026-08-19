import {
  describe,
  expect,
  it,
} from "vitest";

import * as invoiceFacade
  from "../../../src/control-plane/commercial/invoices/facade";

describe(
  "Commercial invoice facade",
  () => {
    it(
      "exposes the public invoice application surface",
      () => {
        expect(
          typeof invoiceFacade.createCommercialInvoice
        ).toBe("function");

        expect(
          typeof invoiceFacade.getCommercialInvoice
        ).toBe("function");

        expect(
          typeof invoiceFacade.listCommercialInvoiceLineItems
        ).toBe("function");

        expect(
          typeof invoiceFacade.reconcileCommercialInvoice
        ).toBe("function");

        expect(
          typeof invoiceFacade.allocateCommercialInvoiceNumber
        ).toBe("function");

        expect(
          typeof invoiceFacade.canTransitionCommercialInvoiceStatus
        ).toBe("function");

        expect(
          typeof invoiceFacade.canTransitionCommercialInvoicePaymentStatus
        ).toBe("function");
      }
    );
  }
);
