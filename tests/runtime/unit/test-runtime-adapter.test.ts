import {
  describe,
  expect,
  it,
} from "vitest";

import {
  testExecutionToRuntimeAgent,
} from "../../../src/runtime/agents/test-adapter";

import {
  buildTestRuntimeContract,
} from "../../../src/runtime/contracts/test-builder";

import type { AgentCapability } from "../../../src/control-plane/agent-types/types";

function createRevision() {
  const capabilities: AgentCapability[] = [
    "menu.read",
    "order.create",
  ];

  return {
    id: "revision-1",
    organizationId: "organization-1",
    agentId: "agent-1",
    revisionNumber: 1,
    agentName: "Test Agent",
    agentTypeKey: "restaurant_order",
    agentTypeVersion: 1,
    configuration: {
      business_name: "Test Restaurant",
      language: "roman_urdu",
      voice: "Kore",
      business_description: "Test description",
    },
    capabilities,
    runtimeProfile: "voice_ordering_v1",
    createdBy: null,
    createdAt: new Date(),
    voiceProfile: null,
  };
}

function createExecution() {
  return {
    id: "execution-1",
    organizationId: "organization-1",
    agentId: "agent-1",
    revisionId: "revision-1",
    provider: "gemini" as const,
    runtimeProfile: "voice_ordering_v1",
    status: "pending" as const,
    createdBy: null,
    createdAt: new Date(),
    metadata: {},
  };
}

function createContract() {
  const revision = createRevision();
  const execution = createExecution();

  return {
    revision,
    execution,
    contract: buildTestRuntimeContract({
      revision,
      execution,
      environment: "development",
    }),
  };
}

describe("Test runtime adapter", () => {
  it("converts a test execution and revision into a runtime agent", () => {
    const {
      revision,
      execution,
      contract,
    } = createContract();

    const runtimeAgent =
      testExecutionToRuntimeAgent(
        execution,
        revision,
        contract
      );

    expect(runtimeAgent.id).toBe(
      revision.agentId
    );

    expect(
      runtimeAgent.organizationId
    ).toBe(
      revision.organizationId
    );

    expect(
      runtimeAgent.revisionId
    ).toBe(
      revision.id
    );

    expect(
      runtimeAgent.testExecutionId
    ).toBe(
      execution.id
    );

    expect(
      runtimeAgent.agentTypeKey
    ).toBe(
      revision.agentTypeKey
    );

    expect(
      runtimeAgent.voiceName
    ).toBe("Kore");

    expect(
      runtimeAgent.businessName
    ).toBe("Test Restaurant");

    expect(
      runtimeAgent.capabilities
    ).toEqual(
      revision.capabilities
    );
  });

  it("isolates runtime configuration from the revision", () => {
    const {
      revision,
      execution,
      contract,
    } = createContract();

    const runtimeAgent =
      testExecutionToRuntimeAgent(
        execution,
        revision,
        contract
      );

    expect(
      runtimeAgent.businessName
    ).toBe(
      "Test Restaurant"
    );

    contract.configuration.business_name =
      "Changed Runtime Value";

    expect(
      runtimeAgent.businessName
    ).toBe(
      "Test Restaurant"
    );
  });

  it("rejects a test execution identity mismatch", () => {
    const {
      revision,
      execution,
      contract,
    } = createContract();

    expect(() =>
      testExecutionToRuntimeAgent(
        {
          ...execution,
          id: "execution-2",
        },
        revision,
        contract
      )
    ).toThrow(
      "Test execution/runtime contract identity mismatch: execution"
    );
  });

  it("rejects an organization mismatch", () => {
    const {
      revision,
      execution,
      contract,
    } = createContract();

    expect(() =>
      testExecutionToRuntimeAgent(
        execution,
        revision,
        {
          ...contract,
          organizationId:
            "organization-2",
        }
      )
    ).toThrow(
      "Test execution/runtime contract identity mismatch: organization"
    );
  });

  it("rejects an agent mismatch", () => {
    const {
      revision,
      execution,
      contract,
    } = createContract();

    expect(() =>
      testExecutionToRuntimeAgent(
        execution,
        revision,
        {
          ...contract,
          agentId: "agent-2",
        }
      )
    ).toThrow(
      "Test execution/runtime contract identity mismatch: agent"
    );
  });

  it("rejects a revision mismatch", () => {
    const {
      revision,
      execution,
      contract,
    } = createContract();

    expect(() =>
      testExecutionToRuntimeAgent(
        execution,
        revision,
        {
          ...contract,
          revisionId: "revision-2",
        }
      )
    ).toThrow(
      "Test execution/runtime contract identity mismatch: revision"
    );
  });

  it("rejects a runtime profile mismatch", () => {
    const {
      revision,
      execution,
      contract,
    } = createContract();

    expect(() =>
      testExecutionToRuntimeAgent(
        execution,
        revision,
        {
          ...contract,
          runtimeProfile:
            "wrong_profile",
        }
      )
    ).toThrow(
      "Test execution/runtime contract runtime profile mismatch"
    );
  });

  it("does not expose a production deployment identity", () => {
    const {
      revision,
      execution,
      contract,
    } = createContract();

    const runtimeAgent =
      testExecutionToRuntimeAgent(
        execution,
        revision,
        contract
      );

    expect(
      "deploymentId" in runtimeAgent
    ).toBe(false);

    expect(
      runtimeAgent.testExecutionId
    ).toBe(
      execution.id
    );
  });
});
