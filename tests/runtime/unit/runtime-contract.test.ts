import { describe, expect, it } from "vitest";
import {
  buildRuntimeContract,
} from "../../../src/runtime/contracts/builder";
import type { AgentCapability } from "../../../src/control-plane/agent-types/types";
import {
  RUNTIME_CONTRACT_VERSION,
} from "../../../src/runtime/contracts/types";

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
