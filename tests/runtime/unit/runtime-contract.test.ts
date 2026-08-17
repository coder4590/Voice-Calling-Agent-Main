import { describe, expect, it } from "vitest";
import {
  buildRuntimeContract,
} from "../../../src/runtime/contracts/builder";
import type { AgentCapability } from "../../../src/control-plane/agent-types/types";
import {
  RUNTIME_CONTRACT_VERSION,
  SUPPORTED_RUNTIME_CONTRACT_VERSIONS,
  isRuntimeContract,
  isRuntimeContractVersionCompatible,
} from "../../../src/runtime/contracts/types";
const languageProfile = {
  language: "ur" as const,
  locale: "ur-PK" as const,
  dialect: "pakistani" as const,
  script: "latin" as const,
  normalization: "roman_urdu" as const,
};
describe("Runtime contract", () => {
  it("builds a versioned provider-independent contract", () => {
    const contract = buildRuntimeContract({
      deploymentId: "deployment-1",
      organizationId: "organization-1",
      agentId: "agent-1",
      revisionId: "revision-1",

      agentTypeKey: "restaurant_order",
      agentTypeVersion: 1,

      provider: "gemini",
      runtimeProfile: "voice_ordering_v1",
      languageProfile,
      environment: "production",

      configuration: {
        business_name: "Test Restaurant",
        language: "roman_urdu",
        voice: "Kore",
      },

      capabilities: [
        "menu.read",
        "inventory.check",
        "order.create",
        "order.update",
        "promotion.apply",
      ],
    });

    expect(contract.contractVersion).toBe(
      RUNTIME_CONTRACT_VERSION
    );

    expect(contract.deploymentId).toBe(
      "deployment-1"
    );

    expect(contract.organizationId).toBe(
      "organization-1"
    );

    expect(contract.agentId).toBe("agent-1");
    expect(contract.revisionId).toBe("revision-1");

    expect(contract.provider).toBe("gemini");
    expect(contract.runtimeProfile).toBe(
      "voice_ordering_v1"
    );

    expect(contract.environment).toBe(
      "production"
    );

    expect(contract.configuration).toEqual({
      business_name: "Test Restaurant",
      language: "roman_urdu",
      voice: "Kore",
    });

    expect(contract.capabilities).toEqual([
      "menu.read",
      "inventory.check",
      "order.create",
      "order.update",
      "promotion.apply",
    ]);
  });
  it("rejects a contract with an invalid language profile", () => {
    const contract = buildRuntimeContract({
      deploymentId: "deployment-invalid-language",
      organizationId: "organization-invalid-language",
      agentId: "agent-invalid-language",
      revisionId: "revision-invalid-language",

      agentTypeKey: "restaurant_order",
      agentTypeVersion: 1,

      provider: "gemini",
      runtimeProfile: "voice_ordering_v1",
      environment: "production",

      languageProfile: {
        language: "ur",
        locale: "en-PK",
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
        "inventory.check",
        "order.create",
        "order.update",
        "promotion.apply",
      ],
    });

    expect(isRuntimeContract(contract)).toBe(false);
  });
  it("supports the future Devetroon provider", () => {
    const contract = buildRuntimeContract({
      deploymentId: "deployment-2",
      organizationId: "organization-1",
      agentId: "agent-2",
      revisionId: "revision-2",

      agentTypeKey: "restaurant_order",
      agentTypeVersion: 1,

      provider: "devetroon",
      runtimeProfile: "voice_ordering_v1",
      languageProfile,
      environment: "staging",

      configuration: {
        business_name: "Dev test",
        language: "roman_urdu",
        voice: "Kore",
      },

      capabilities: ["menu.read"],
    });

    expect(contract.provider).toBe("devetroon");
    expect(contract.contractVersion).toBe(1);
  });

  it("copies mutable configuration and capabilities", () => {
    const configuration = {
      business_name: "Test Restaurant",
      language: "roman_urdu",
      voice: "Kore",
    };

    const capabilities = [
      "menu.read",
      "order.create",
    ] as const;

    const contract = buildRuntimeContract({
      deploymentId: "deployment-3",
      organizationId: "organization-1",
      agentId: "agent-3",
      revisionId: "revision-3",

      agentTypeKey: "restaurant_order",
      agentTypeVersion: 1,

      provider: "gemini",
      runtimeProfile: "voice_ordering_v1",
      languageProfile,
      environment: "development",

      configuration,
      capabilities: [...capabilities],
    });

    configuration.business_name = "Changed";
    (capabilities as unknown as string[]).push(
      "promotion.apply"
    );

    expect(
      contract.configuration.business_name
    ).toBe("Test Restaurant");

    expect(contract.capabilities).toEqual([
      "menu.read",
      "order.create",
    ]);
  });

  it("rejects an unsupported provider", () => {
    expect(() =>
      buildRuntimeContract({
        deploymentId: "deployment-4",
        organizationId: "organization-1",
        agentId: "agent-4",
        revisionId: "revision-4",

        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,

        provider: "unknown-provider",
        runtimeProfile: "voice_ordering_v1",
        languageProfile,
        environment: "production",

        configuration: {},
        capabilities: [],
      })
    ).toThrow(
      "Unsupported runtime provider: unknown-provider"
    );
  });
});
describe("Runtime contract boundary invariants", () => {
  it("preserves agent type identity and runtime selection", () => {
    const contract = buildRuntimeContract({
      deploymentId: "deployment-boundary-1",
      organizationId: "organization-boundary-1",
      agentId: "agent-boundary-1",
      revisionId: "revision-boundary-1",
      agentTypeKey: "restaurant_order",
      agentTypeVersion: 1,
      provider: "gemini",
      runtimeProfile: "voice_ordering_v1",
      languageProfile,
      environment: "production",
      configuration: {
        business_name: "Boundary Restaurant",
        language: "roman_urdu",
        voice: "Kore",
      },
      capabilities: ["menu.read"],
    });

    expect(contract.agentTypeKey).toBe(
      "restaurant_order"
    );
    expect(contract.agentTypeVersion).toBe(1);
    expect(contract.provider).toBe("gemini");
    expect(contract.runtimeProfile).toBe(
      "voice_ordering_v1"
    );
    expect(contract.environment).toBe(
      "production"
    );
  });

  it("keeps contract-owned configuration and capabilities isolated", () => {
    const configuration = {
      business_name: "Boundary Restaurant",
      language: "roman_urdu",
      voice: "Kore",
    };

    const capabilities: AgentCapability[] = ["menu.read"];

    const contract = buildRuntimeContract({
      deploymentId: "deployment-boundary-2",
      organizationId: "organization-boundary-2",
      agentId: "agent-boundary-2",
      revisionId: "revision-boundary-2",
      agentTypeKey: "restaurant_order",
      agentTypeVersion: 1,
      provider: "gemini",
      runtimeProfile: "voice_ordering_v1",
      languageProfile,
      environment: "production",
      configuration,
      capabilities: [...capabilities],
    });

    configuration.business_name = "Mutated";
    capabilities.push("order.create");

    expect(
      contract.configuration.business_name
    ).toBe("Boundary Restaurant");

    expect(contract.capabilities).toEqual([
      "menu.read",
    ]);
  });

  it("always emits the current runtime contract version", () => {
    const contract = buildRuntimeContract({
      deploymentId: "deployment-boundary-3",
      organizationId: "organization-boundary-3",
      agentId: "agent-boundary-3",
      revisionId: "revision-boundary-3",
      agentTypeKey: "restaurant_order",
      agentTypeVersion: 1,
      provider: "gemini",
      runtimeProfile: "voice_ordering_v1",
      languageProfile,
      environment: "production",
      configuration: {
        business_name: "Boundary Restaurant",
        language: "roman_urdu",
        voice: "Kore",
      },
      capabilities: ["menu.read"],
    });

    expect(contract.contractVersion).toBe(
      RUNTIME_CONTRACT_VERSION
    );
  });
});


describe("Runtime contract version policy", () => {
  it("declares the current version as supported", () => {
    expect(
      SUPPORTED_RUNTIME_CONTRACT_VERSIONS
    ).toContain(RUNTIME_CONTRACT_VERSION);
  });

  it("declares the current builder version as the current protocol version", () => {
    const contract = buildRuntimeContract({
      deploymentId: "deployment-version-policy-1",
      organizationId: "organization-version-policy-1",
      agentId: "agent-version-policy-1",
      revisionId: "revision-version-policy-1",
      agentTypeKey: "restaurant_order",
      agentTypeVersion: 1,
      provider: "gemini",
      runtimeProfile: "voice_ordering_v1",
      languageProfile,
      environment: "production",
      configuration: {
        business_name: "Version Policy Restaurant",
        language: "roman_urdu",
        voice: "Kore",
      },
      capabilities: ["menu.read"],
    });

    expect(contract.contractVersion).toBe(
      RUNTIME_CONTRACT_VERSION
    );
  });
});

describe("Runtime contract compatibility", () => {
  it("accepts the current supported contract version", () => {
    expect(
      isRuntimeContractVersionCompatible(
        RUNTIME_CONTRACT_VERSION
      )
    ).toBe(true);
  });

  it("rejects an unsupported contract version", () => {
    expect(
      isRuntimeContractVersionCompatible(999)
    ).toBe(false);
  });

  it("rejects a non-integer contract version", () => {
    expect(
      isRuntimeContractVersionCompatible(1.5)
    ).toBe(false);
  });

  it("keeps compatibility policy aligned with supported versions", () => {
    for (
      const version of
        SUPPORTED_RUNTIME_CONTRACT_VERSIONS
    ) {
      expect(
        isRuntimeContractVersionCompatible(
          version
        )
      ).toBe(true);
    }
  });
});

describe("Runtime contract structural validation", () => {
  it("accepts the canonical runtime contract shape", () => {
    const contract = buildRuntimeContract({
      deploymentId: "deployment-struct-1",
      organizationId: "organization-struct-1",
      agentId: "agent-struct-1",
      revisionId: "revision-struct-1",
      agentTypeKey: "restaurant_order",
      agentTypeVersion: 1,
      provider: "gemini",
      runtimeProfile: "voice_ordering_v1",
      languageProfile,
      environment: "production",
      configuration: {
        business_name: "Test Restaurant",
        language: "roman_urdu",
        voice: "Kore",
      },
      capabilities: ["menu.read"],
    });

    expect(isRuntimeContract(contract)).toBe(true);
  });

  it("rejects a malformed runtime contract", () => {
    expect(
      isRuntimeContract({
        contractVersion: RUNTIME_CONTRACT_VERSION,
        deploymentId: "",
      })
    ).toBe(false);
  });

  it("rejects an invalid agent type version", () => {
    const contract = buildRuntimeContract({
      deploymentId: "deployment-struct-2",
      organizationId: "organization-struct-2",
      agentId: "agent-struct-2",
      revisionId: "revision-struct-2",
      agentTypeKey: "restaurant_order",
      agentTypeVersion: 1,
      provider: "gemini",
      runtimeProfile: "voice_ordering_v1",
      languageProfile,
      environment: "production",
      configuration: {
        business_name: "Test Restaurant",
        language: "roman_urdu",
        voice: "Kore",
      },
      capabilities: ["menu.read"],
    });

    expect(
      isRuntimeContract({
        ...contract,
        agentTypeVersion: 0,
      })
    ).toBe(false);
  });

  it("rejects an array as the configuration payload", () => {
    const contract = buildRuntimeContract({
      deploymentId: "deployment-struct-3",
      organizationId: "organization-struct-3",
      agentId: "agent-struct-3",
      revisionId: "revision-struct-3",
      agentTypeKey: "restaurant_order",
      agentTypeVersion: 1,
      provider: "gemini",
      runtimeProfile: "voice_ordering_v1",
      languageProfile,
      environment: "production",
      configuration: {
        business_name: "Test Restaurant",
        language: "roman_urdu",
        voice: "Kore",
      },
      capabilities: ["menu.read"],
    });

    expect(
      isRuntimeContract({
        ...contract,
        configuration: [],
      })
    ).toBe(false);
  });
});
