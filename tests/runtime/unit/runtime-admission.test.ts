import {
  describe,
  expect,
  it,
} from "vitest";
import {
  assertRuntimeAdmission,
  validateRuntimeAdmission,
} from "../../../src/runtime/admission/guard";
import type {
  RuntimeContract,
} from "../../../src/runtime/contracts/types";

function createValidContract(
  overrides: Partial<RuntimeContract> = {}
): RuntimeContract {
  return {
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

    configuration: {
      business_name: "Test Restaurant",
      language: "roman_urdu",
      voice: "Kore",
    },

    capabilities: [
      "menu.read",
      "order.create",
    ],

    ...overrides,
  };
}

describe("Runtime admission", () => {
  it("admits a valid runtime contract", () => {
    const result =
      validateRuntimeAdmission(
        createValidContract()
      );

    expect(result.admitted).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("accumulates multiple admission failures", () => {
    const result =
      validateRuntimeAdmission(
        createValidContract({
          contractVersion:
            999 as RuntimeContract["contractVersion"],
          deploymentId: "   ",
          organizationId: "   ",
          agentId: "   ",
          revisionId: "   ",
          agentTypeKey: "   ",
          agentTypeVersion: 0,
          runtimeProfile: "   ",
          configuration:
            [] as unknown as Record<string, unknown>,
          capabilities: [],
          provider:
            "unknown-provider" as RuntimeContract["provider"],
        })
      );

    expect(result.admitted).toBe(false);

    const issueCodes =
      result.issues.map(
        (issue) => issue.code
      );

    expect(issueCodes).toEqual(
      expect.arrayContaining([
        "UNSUPPORTED_CONTRACT_VERSION",
        "DEPLOYMENT_ID_MISSING",
        "ORGANIZATION_ID_MISSING",
        "AGENT_ID_MISSING",
        "REVISION_ID_MISSING",
        "AGENT_TYPE_MISSING",
        "AGENT_TYPE_VERSION_INVALID",
        "RUNTIME_PROFILE_MISSING",
        "CONFIGURATION_MISSING",
        "CAPABILITIES_MISSING",
        "PROVIDER_NOT_FOUND",
      ])
    );
  });

  it("rejects an unsupported contract version", () => {
    const result =
      validateRuntimeAdmission(
        createValidContract({
          contractVersion:
            999 as RuntimeContract["contractVersion"],
        })
      );

    expect(result.admitted).toBe(false);
    expect(
      result.issues.some(
        (issue) =>
          issue.code ===
          "UNSUPPORTED_CONTRACT_VERSION"
      )
    ).toBe(true);
  });

  it("assertRuntimeAdmission exposes failure codes without contract payload", () => {
    expect(() =>
      assertRuntimeAdmission(
        createValidContract({
          organizationId: " ",
          configuration: {
            business_name:
              "SECRET_SHOULD_NOT_APPEAR",
          },
        })
      )
    ).toThrow(
      "Runtime admission denied: ORGANIZATION_ID_MISSING"
    );
  });

  it("rejects an invalid agent type version", () => {
    const result =
      validateRuntimeAdmission(
        createValidContract({
          agentTypeVersion: 0,
        })
      );

    expect(result.admitted).toBe(false);
    expect(
      result.issues.some(
        (issue) =>
          issue.code ===
          "AGENT_TYPE_VERSION_INVALID"
      )
    ).toBe(true);
  });

  it("rejects an unknown provider", () => {
    const result =
      validateRuntimeAdmission(
        createValidContract({
          provider:
            "unknown-provider" as RuntimeContract["provider"],
        })
      );

    expect(result.admitted).toBe(false);
    expect(
      result.issues.some(
        (issue) =>
          issue.code ===
          "PROVIDER_NOT_FOUND"
      )
    ).toBe(true);
  });

  it("rejects an inactive provider", () => {
    const result =
      validateRuntimeAdmission(
        createValidContract({
          provider: "devetroon",
        })
      );

    expect(result.admitted).toBe(false);
    expect(
      result.issues.some(
        (issue) =>
          issue.code ===
          "PROVIDER_NOT_ACTIVE"
      )
    ).toBe(true);
  });

  it("rejects an unsupported provider environment", () => {
    const result =
      validateRuntimeAdmission(
        createValidContract({
          environment:
            "production",
          provider: "gemini",
        })
      );

    expect(result.admitted).toBe(true);
  });

  it("rejects an unsupported runtime profile", () => {
    const result =
      validateRuntimeAdmission(
        createValidContract({
          runtimeProfile:
            "unsupported_profile",
        })
      );

    expect(result.admitted).toBe(false);
    expect(
      result.issues.some(
        (issue) =>
          issue.code ===
          "PROVIDER_RUNTIME_PROFILE_UNSUPPORTED"
      )
    ).toBe(true);
  });

  it("rejects missing runtime profile", () => {
    const result =
      validateRuntimeAdmission(
        createValidContract({
          runtimeProfile: "",
        })
      );

    expect(result.admitted).toBe(false);
    expect(
      result.issues.some(
        (issue) =>
          issue.code ===
          "RUNTIME_PROFILE_MISSING"
      )
    ).toBe(true);
  });

  it("rejects invalid configuration structure", () => {
    const result =
      validateRuntimeAdmission(
        createValidContract({
          configuration:
            [] as unknown as Record<
              string,
              unknown
            >,
        })
      );

    expect(result.admitted).toBe(false);
    expect(
      result.issues.some(
        (issue) =>
          issue.code ===
          "CONFIGURATION_MISSING"
      )
    ).toBe(true);
  });

  it("rejects missing capabilities", () => {
    const result =
      validateRuntimeAdmission(
        createValidContract({
          capabilities: [],
        })
      );

    expect(result.admitted).toBe(false);
    expect(
      result.issues.some(
        (issue) =>
          issue.code ===
          "CAPABILITIES_MISSING"
      )
    ).toBe(true);
  });

  it("asserts admission for valid contracts", () => {
    expect(() =>
      assertRuntimeAdmission(
        createValidContract()
      )
    ).not.toThrow();
  });

  it("throws when admission is denied", () => {
    expect(() =>
      assertRuntimeAdmission(
        createValidContract({
          provider: "devetroon",
        })
      )
    ).toThrow(
      "Runtime admission denied: PROVIDER_NOT_ACTIVE"
    );
  });
});