import {
  describe,
  expect,
  it,
} from "vitest";

import {
  evaluateCommercialSubscriptionState,
  evaluateCommercialEntitlement,
  evaluateCommercialLimit,
} from "../../../src/control-plane/commercial/enforcement/facade";

describe(
  "Commercial enforcement foundation",
  () => {
    it(
      "exposes the authoritative enforcement surface",
      () => {
        expect(
          typeof evaluateCommercialSubscriptionState
        ).toBe("function");

        expect(
          typeof evaluateCommercialEntitlement
        ).toBe("function");

        expect(
          typeof evaluateCommercialLimit
        ).toBe("function");
      }
    );
  }
);
