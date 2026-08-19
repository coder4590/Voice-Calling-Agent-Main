import {
  describe,
  expect,
  it,
} from "vitest";

import {
  assertValidCommercialSubscriptionStatusTransition,
  canTransitionCommercialSubscriptionStatus,
  getAllowedCommercialSubscriptionStatusTransitions,
} from "../../../src/control-plane/commercial/subscriptions/lifecycle";

describe("Commercial subscription lifecycle", () => {
  it("allows trialing to become active or canceled", () => {
    expect(
      canTransitionCommercialSubscriptionStatus(
        "trialing",
        "active"
      )
    ).toBe(true);

    expect(
      canTransitionCommercialSubscriptionStatus(
        "trialing",
        "canceled"
      )
    ).toBe(true);
  });

  it("allows active to become past_due or canceled", () => {
    expect(
      canTransitionCommercialSubscriptionStatus(
        "active",
        "past_due"
      )
    ).toBe(true);

    expect(
      canTransitionCommercialSubscriptionStatus(
        "active",
        "canceled"
      )
    ).toBe(true);
  });

  it("allows past_due to recover to active", () => {
    expect(
      canTransitionCommercialSubscriptionStatus(
        "past_due",
        "active"
      )
    ).toBe(true);
  });

  it("makes canceled terminal", () => {
    expect(
      getAllowedCommercialSubscriptionStatusTransitions(
        "canceled"
      )
    ).toEqual([]);
  });

  it("rejects invalid transitions", () => {
    expect(() =>
      assertValidCommercialSubscriptionStatusTransition(
        "trialing",
        "past_due"
      )
    ).toThrow(
      "Invalid commercial subscription status transition"
    );

    expect(() =>
      assertValidCommercialSubscriptionStatusTransition(
        "canceled",
        "active"
      )
    ).toThrow(
      "Invalid commercial subscription status transition"
    );
  });

  it("allows same-state transitions", () => {
    expect(() =>
      assertValidCommercialSubscriptionStatusTransition(
        "active",
        "active"
      )
    ).not.toThrow();
  });
});
