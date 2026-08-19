import {
  describe,
  expect,
  it,
} from "vitest";

import {
  assertValidCommercialBillingPeriodStatusTransition,
  canTransitionCommercialBillingPeriodStatus,
  getAllowedCommercialBillingPeriodStatusTransitions,
} from "../../../src/control-plane/commercial/billing/lifecycle";

describe(
  "Commercial billing period lifecycle",
  () => {
    it(
      "allows open to finalized",
      () => {
        expect(
          canTransitionCommercialBillingPeriodStatus(
            "open",
            "finalized"
          )
        ).toBe(true);

        expect(() =>
          assertValidCommercialBillingPeriodStatusTransition(
            "open",
            "finalized"
          )
        ).not.toThrow();
      }
    );

    it(
      "allows same-state transitions",
      () => {
        expect(
          canTransitionCommercialBillingPeriodStatus(
            "open",
            "open"
          )
        ).toBe(true);

        expect(
          canTransitionCommercialBillingPeriodStatus(
            "finalized",
            "finalized"
          )
        ).toBe(true);
      }
    );

    it(
      "makes finalized terminal",
      () => {
        expect(
          getAllowedCommercialBillingPeriodStatusTransitions(
            "finalized"
          )
        ).toEqual([]);

        expect(() =>
          assertValidCommercialBillingPeriodStatusTransition(
            "finalized",
            "open"
          )
        ).toThrow(
          "Invalid commercial billing period status transition: finalized -> open"
        );
      }
    );

    it(
      "rejects invalid open transitions",
      () => {
        expect(() =>
          assertValidCommercialBillingPeriodStatusTransition(
            "open",
            "open"
          )
        ).not.toThrow();

        expect(
          getAllowedCommercialBillingPeriodStatusTransitions(
            "open"
          )
        ).toEqual([
          "finalized",
        ]);
      }
    );
  }
);
