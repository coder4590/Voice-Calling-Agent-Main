import { describe, expect, it } from "vitest";
import {
  assertValidAgentStatusTransition,
  canTransitionAgentStatus,
  getAllowedAgentStatusTransitions,
} from "../../../src/control-plane/agents/lifecycle";

describe("Agent lifecycle", () => {
  it("allows draft to active", () => {
    expect(canTransitionAgentStatus("draft", "active")).toBe(true);
  });

  it("allows draft to archived", () => {
    expect(canTransitionAgentStatus("draft", "archived")).toBe(true);
  });

  it("allows active to paused", () => {
    expect(canTransitionAgentStatus("active", "paused")).toBe(true);
  });

  it("allows active to archived", () => {
    expect(canTransitionAgentStatus("active", "archived")).toBe(true);
  });

  it("allows paused to active", () => {
    expect(canTransitionAgentStatus("paused", "active")).toBe(true);
  });

  it("allows paused to archived", () => {
    expect(canTransitionAgentStatus("paused", "archived")).toBe(true);
  });

  it("treats archived as terminal", () => {
    expect(getAllowedAgentStatusTransitions("archived")).toEqual([]);
  });

  it("rejects draft to paused", () => {
    expect(canTransitionAgentStatus("draft", "paused")).toBe(false);
  });

  it("rejects active to draft", () => {
    expect(canTransitionAgentStatus("active", "draft")).toBe(false);
  });

  it("rejects archived to active", () => {
    expect(canTransitionAgentStatus("archived", "active")).toBe(false);
  });

  it("allows idempotent same-state transitions", () => {
    expect(canTransitionAgentStatus("active", "active")).toBe(true);
  });

  it("throws for invalid transitions", () => {
    expect(() =>
      assertValidAgentStatusTransition("active", "draft")
    ).toThrow("Invalid agent status transition: active -> draft");
  });
});