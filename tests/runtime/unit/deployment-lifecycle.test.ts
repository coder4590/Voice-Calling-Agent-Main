import { describe, expect, it } from "vitest";
import {
  assertValidDeploymentStatusTransition,
  canTransitionDeploymentStatus,
  getAllowedDeploymentStatusTransitions,
} from "../../../src/control-plane/agents/deployment-lifecycle";

describe("Deployment lifecycle", () => {
  it("allows pending to validating", () => {
    expect(
      canTransitionDeploymentStatus("pending", "validating")
    ).toBe(true);
  });

  it("allows validating to deploying", () => {
    expect(
      canTransitionDeploymentStatus("validating", "deploying")
    ).toBe(true);
  });

  it("allows validating to failed", () => {
    expect(
      canTransitionDeploymentStatus("validating", "failed")
    ).toBe(true);
  });

  it("allows deploying to active", () => {
    expect(
      canTransitionDeploymentStatus("deploying", "active")
    ).toBe(true);
  });

  it("allows deploying to failed", () => {
    expect(
      canTransitionDeploymentStatus("deploying", "failed")
    ).toBe(true);
  });

  it("allows active to stopping", () => {
    expect(
      canTransitionDeploymentStatus("active", "stopping")
    ).toBe(true);
  });

  it("allows stopping to stopped", () => {
    expect(
      canTransitionDeploymentStatus("stopping", "stopped")
    ).toBe(true);
  });

  it("allows stopping to failed", () => {
    expect(
      canTransitionDeploymentStatus("stopping", "failed")
    ).toBe(true);
  });

  it("allows failed to validating", () => {
    expect(
      canTransitionDeploymentStatus("failed", "validating")
    ).toBe(true);
  });

  it("allows stopped to rolled_back", () => {
    expect(
      canTransitionDeploymentStatus("stopped", "rolled_back")
    ).toBe(true);
  });

  it("treats rolled_back as terminal", () => {
    expect(
      getAllowedDeploymentStatusTransitions("rolled_back")
    ).toEqual([]);
  });

  it("rejects active to pending", () => {
    expect(
      canTransitionDeploymentStatus("active", "pending")
    ).toBe(false);
  });

  it("rejects rolled_back to active", () => {
    expect(
      canTransitionDeploymentStatus("rolled_back", "active")
    ).toBe(false);
  });

  it("allows idempotent same-state transitions", () => {
    expect(
      canTransitionDeploymentStatus("active", "active")
    ).toBe(true);
  });

  it("throws for an invalid transition", () => {
    expect(() =>
      assertValidDeploymentStatusTransition(
        "active",
        "pending"
      )
    ).toThrow(
      "Invalid deployment status transition: active -> pending"
    );
  });
});