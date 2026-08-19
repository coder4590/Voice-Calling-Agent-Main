import {
  describe,
  expect,
  it,
} from "vitest";

import {
  getCachedCommercialAdmission,
  setCachedCommercialAdmission,
  clearCommercialEnforcementCache,
} from "../../../src/control-plane/commercial/enforcement/cache";

describe(
  "Commercial enforcement cache",
  () => {
    it(
      "stores and reads a decision",
      () => {
        clearCommercialEnforcementCache();

        const key =
          "test:commercial:admission";

        const value = {
          allowed: true,
          reason:
            "allowed" as const,
          organizationId:
            "org",
          subscriptionId:
            "sub",
          operationKind:
            "runtime" as const,
          operationKey:
            "voice.call.start",
          entitlementKey:
            "voice.call.start",
          allowanceKey:
            null,
          remainingQuantity:
            null,
          graceUntil:
            null,
        };

        setCachedCommercialAdmission(
          key,
          value
        );

        expect(
          getCachedCommercialAdmission(
            key
          )
        ).toEqual(value);
      }
    );

    it(
      "can clear decisions explicitly",
      () => {
        clearCommercialEnforcementCache();

        expect(
          getCachedCommercialAdmission(
            "missing"
          )
        ).toBeNull();
      }
    );
  }
);
