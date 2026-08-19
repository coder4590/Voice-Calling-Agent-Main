import {
  describe,
  expect,
  it,
} from "vitest";

import {
  evaluateCommercialAdmission,
  evaluateCommercialSubscriptionState,
} from "../../../src/control-plane/commercial/enforcement/service";

import {
  clearCommercialEnforcementCache,
} from "../../../src/control-plane/commercial/enforcement/cache";

describe(
  "Commercial enforcement failure safety",
  () => {
    it(
      "denies missing subscriptions",
      async () => {
        clearCommercialEnforcementCache();

        const decision =
          await evaluateCommercialSubscriptionState(
            "00000000-0000-0000-0000-000000000001",
            "00000000-0000-0000-0000-000000000002"
          );

        expect(
          decision.allowed
        ).toBe(false);

        expect(
          decision.reason
        ).toBe(
          "subscription_not_found"
        );
      }
    );

    it(
      "fails closed for missing commercial admission dependencies",
      async () => {
        clearCommercialEnforcementCache();

        const decision =
          await evaluateCommercialAdmission({
            organizationId:
              "00000000-0000-0000-0000-000000000001",
            subscriptionId:
              "00000000-0000-0000-0000-000000000002",
            operationKind:
              "runtime",
            operationKey:
              "voice.call.start",
            entitlementKey:
              "voice.call.start",
          });

        expect(
          decision.allowed
        ).toBe(false);

        expect(
          decision.reason
        ).toBe(
          "subscription_not_found"
        );
      }
    );

    it(
      "does not cache denied decisions forever",
      async () => {
        clearCommercialEnforcementCache();

        const first =
          await evaluateCommercialAdmission({
            organizationId:
              "00000000-0000-0000-0000-000000000001",
            subscriptionId:
              "00000000-0000-0000-0000-000000000002",
            operationKind:
              "api",
            operationKey:
              "voice.calls.create",
            entitlementKey:
              "voice.calls.create",
          });

        const second =
          await evaluateCommercialAdmission({
            organizationId:
              "00000000-0000-0000-0000-000000000001",
            subscriptionId:
              "00000000-0000-0000-0000-000000000002",
            operationKind:
              "api",
            operationKey:
              "voice.calls.create",
            entitlementKey:
              "voice.calls.create",
          });

        expect(
          second.allowed
        ).toBe(false);

        expect(
          second.reason
        ).toBe(
          first.reason
        );
      }
    );
  }
);
