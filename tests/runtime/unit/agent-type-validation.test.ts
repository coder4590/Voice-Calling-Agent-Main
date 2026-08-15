import { describe, expect, it } from "vitest";
import { RESTAURANT_ORDER_AGENT_V1 } from "../../../src/control-plane/agent-types/catalog";
import { validateAgentConfiguration } from "../../../src/control-plane/agent-types/validation";

describe("Agent Type configuration validation", () => {
  it("accepts a valid restaurant order configuration", () => {
    expect(() =>
      validateAgentConfiguration(RESTAURANT_ORDER_AGENT_V1, {
        business_name: "Super Ideal Bakers",
        language: "roman_urdu",
        voice: "Kore",
      })
    ).not.toThrow();
  });

  it("rejects a missing required field", () => {
    expect(() =>
      validateAgentConfiguration(RESTAURANT_ORDER_AGENT_V1, {
        business_name: "Super Ideal Bakers",
        language: "roman_urdu",
      })
    ).toThrow(
      "Required configuration field is missing: voice"
    );
  });

  it("rejects an unknown configuration field", () => {
    expect(() =>
      validateAgentConfiguration(RESTAURANT_ORDER_AGENT_V1, {
        business_name: "Super Ideal Bakers",
        language: "roman_urdu",
        voice: "Kore",
        system_prompt: "You are an order taking agent",
      })
    ).toThrow(
      "Unknown configuration field: system_prompt"
    );
  });

  it("rejects an invalid field type", () => {
    expect(() =>
      validateAgentConfiguration(RESTAURANT_ORDER_AGENT_V1, {
        business_name: 123,
        language: "roman_urdu",
        voice: "Kore",
      })
    ).toThrow(
      "Invalid configuration type for field: business_name"
    );
  });

  it("allows optional configuration fields to be omitted", () => {
    expect(() =>
      validateAgentConfiguration(RESTAURANT_ORDER_AGENT_V1, {
        business_name: "Super Ideal Bakers",
        language: "roman_urdu",
        voice: "Kore",
      })
    ).not.toThrow();
  });
});