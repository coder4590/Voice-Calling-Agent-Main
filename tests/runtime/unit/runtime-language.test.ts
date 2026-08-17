import {
  describe,
  expect,
  it,
} from "vitest";

import type { RuntimeContract } from "../../../src/runtime/contracts/types";
import type { RuntimeAgent } from "../../../src/runtime/agents/adapter";

import {
  resolveRuntimeLanguage,
} from "../../../src/runtime/language/runtime-language";

const runtimeAgent: RuntimeAgent = {
  id: "deployment-1",
  organizationId: "organization-1",
  revisionId: "revision-1",
  deploymentId: "deployment-1",

  agentTypeKey: "restaurant_order",
  agentTypeVersion: 1,

  name: "Test Agent",
  voiceName: "Kore",
  language: "roman_urdu",

  businessName: "Test Restaurant",

  status: "active",

  capabilities: [],
};

const runtimeContract: RuntimeContract = {
  contractVersion: 1,

  deploymentId: "deployment-1",
  organizationId: "organization-1",
  agentId: "agent-1",
  revisionId: "revision-1",

  agentTypeKey: "restaurant_order",
  agentTypeVersion: 1,

  environment: "production",

  provider: "gemini",
  runtimeProfile: "voice_ordering_v1",

  languageProfile: {
    language: "ur",
    locale: "ur-PK",
    dialect: "pakistani",
    script: "latin",
    normalization: "roman_urdu",
  },

  configuration: {},

  capabilities: [],
};

describe("Runtime language integration", () => {
  it("prefers the canonical RuntimeContract Roman Urdu profile", () => {
    expect(
      resolveRuntimeLanguage(
        runtimeContract,
        {
          ...runtimeAgent,
          language: "en",
        }
      )
    ).toBe("roman_urdu");
  });

  it("falls back to the canonical contract language", () => {
    expect(
      resolveRuntimeLanguage(
        {
          ...runtimeContract,
          languageProfile: {
            language: "en",
            locale: "en-PK",
            dialect: "pakistani",
            script: "latin",
            normalization: "none",
          },
        },
        runtimeAgent
      )
    ).toBe("en");
  });

  it("falls back to the legacy RuntimeAgent language", () => {
    expect(
      resolveRuntimeLanguage(
        undefined,
        {
          ...runtimeAgent,
          language: "ur",
        }
      )
    ).toBe("ur");
  });
});
