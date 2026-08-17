import { describe, expect, it } from "vitest";
import { RESTAURANT_ORDER_AGENT_V1 } from "../../../src/control-plane/agent-types/catalog";
import { validateAgentConfiguration } from "../../../src/control-plane/agent-types/validation";

describe("Agent Type configuration validation", () => {
  it("accepts a valid restaurant order configuration", () => {
    expect(() =>
      validateAgentConfiguration(RESTAURANT_ORDER_AGENT_V1, {
        business_name: "Super Ideal Bakers",
        business_description: "Gourmet pizzas and bakery specialties.",
        business_tagline: "Freshly baked. Always welcoming.",
        business_alias: "Super Ideal",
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

  it("accepts the expanded business profile fields", () => {
    expect(() =>
      validateAgentConfiguration(RESTAURANT_ORDER_AGENT_V1, {
        business_name: "Super Ideal Bakers",
        business_description:
          "Gourmet pizzas and bakery specialties.",
        business_tagline:
          "Freshly baked. Always welcoming.",
        business_alias: "Super Ideal",
        language: "roman_urdu",
        voice: "Kore",
      })
    ).not.toThrow();
  });

  it("accepts every supported language configuration", () => {
    for (const language of [
      "roman_urdu",
      "urdu",
      "punjabi",
      "saraiki",
      "sindhi",
      "pashto",
      "english",
    ]) {
      expect(() =>
        validateAgentConfiguration(RESTAURANT_ORDER_AGENT_V1, {
          business_name: "Super Ideal Bakers",
          language,
          voice: "Kore",
        })
      ).not.toThrow();
    }
  });

  it("rejects an unsupported language configuration", () => {
    expect(() =>
      validateAgentConfiguration(RESTAURANT_ORDER_AGENT_V1, {
        business_name: "Super Ideal Bakers",
        language: "french",
        voice: "Kore",
      })
    ).toThrow(
      "Invalid configuration option for field: language"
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

  it("uses the configuration schema of the supplied agent type", () => {
    const supportAgentType: typeof RESTAURANT_ORDER_AGENT_V1 = {
      ...RESTAURANT_ORDER_AGENT_V1,
      key: "support",
      name: "Support Agent",
      configurationSchema: [
        {
          key: "business_name",
          label: "Business Name",
          type: "text",
          required: true,
          customerEditable: true,
        },
        {
          key: "support_mode",
          label: "Support Mode",
          type: "select",
          required: true,
          customerEditable: true,
          options: [
            "general",
            "technical",
          ],
        },
      ],
    };

    expect(() =>
      validateAgentConfiguration(supportAgentType, {
        business_name: "Support Company",
        support_mode: "technical",
      })
    ).not.toThrow();

    expect(() =>
      validateAgentConfiguration(supportAgentType, {
        business_name: "Support Company",
        language: "roman_urdu",
        voice: "Kore",
      })
    ).toThrow(
      "Unknown configuration field: language"
    );
  });

  it("normalizes configuration string values", () => {
    const normalized =
      validateAgentConfiguration(RESTAURANT_ORDER_AGENT_V1, {
        business_name:
          "  Super Ideal Bakers  ",
        business_description:
          "  Gourmet bakery  ",
        business_tagline:
          "  Freshly baked.  ",
        business_alias:
          "  Super Ideal  ",
        language:
          "  roman_urdu  ",
        voice:
          "  Kore  ",
        greeting_text:
          "  Assalam-o-Alaikum!  ",
        behavior_tone:
          "  warm  ",
        behavior_response_length:
          "  concise  ",
        behavior_confirmation_style:
          "  standard  ",
      });

    expect(normalized).toEqual({
      business_name: "Super Ideal Bakers",
      business_description: "Gourmet bakery",
      business_tagline: "Freshly baked.",
      business_alias: "Super Ideal",
      language: "roman_urdu",
      voice: "Kore",
      greeting_text: "Assalam-o-Alaikum!",
      behavior_tone: "warm",
      behavior_response_length: "concise",
      behavior_confirmation_style: "standard",
    });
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