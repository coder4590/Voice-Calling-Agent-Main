import {
  describe,
  expect,
  it,
} from "vitest";

import {
  buildTestRuntimeContract,
} from "../../../src/runtime/contracts/test-builder";

import type { AgentCapability } from "../../../src/control-plane/agent-types/types";

import {
  isTestRuntimeContract,
} from "../../../src/runtime/contracts/test-types";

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
    provider: "gemini",
    runtimeProfile: "voice_ordering_v1",
    status: "pending",
    purpose: "test",

    createdBy: null,
    createdAt: new Date(),
    metadata: {},
  } as const;
}

describe("Test runtime contract", () => {
  it("builds a valid revision-bound test contract", () => {
    const contract =
      buildTestRuntimeContract({
        execution: createExecution(),
        revision: createRevision(),
        environment: "development",
      });

    expect(contract.testExecutionId).toBe(
      "execution-1"
    );

    expect(contract.organizationId).toBe(
      "organization-1"
    );

    expect(contract.agentId).toBe(
      "agent-1"
    );

    expect(contract.revisionId).toBe(
      "revision-1"
    );

    expect(contract.provider).toBe(
      "gemini"
    );

    expect(contract.runtimeProfile).toBe(
      "voice_ordering_v1"
    );

    expect(contract.configuration).toEqual(
      createRevision().configuration
    );

    expect(contract.capabilities).toEqual(
      createRevision().capabilities
    );

    expect(
      isTestRuntimeContract(contract)
    ).toBe(true);
  });

  it("isolates the configuration snapshot", () => {
    const revision =
      createRevision();

    const contract =
      buildTestRuntimeContract({
        execution: createExecution(),
        revision,
        environment: "development",
      });

    expect(
      contract.configuration
    ).not.toBe(
      revision.configuration
    );

    expect(
      contract.capabilities
    ).not.toBe(
      revision.capabilities
    );
  });

  it("rejects an organization mismatch", () => {
    expect(() =>
      buildTestRuntimeContract({
        execution: {
          ...createExecution(),
          organizationId:
            "organization-2",
        },
        revision:
          createRevision(),
        environment: "development",
      })
    ).toThrow(
      "Test execution/revision organization mismatch"
    );
  });

  it("rejects an agent mismatch", () => {
    expect(() =>
      buildTestRuntimeContract({
        execution: {
          ...createExecution(),
          agentId: "agent-2",
        },
        revision:
          createRevision(),
        environment: "development",
      })
    ).toThrow(
      "Test execution/revision agent mismatch"
    );
  });

  it("rejects a revision mismatch", () => {
    expect(() =>
      buildTestRuntimeContract({
        execution: {
          ...createExecution(),
          revisionId: "revision-2",
        },
        revision:
          createRevision(),
        environment: "development",
      })
    ).toThrow(
      "Test execution/revision identity mismatch"
    );
  });

  it("rejects a runtime profile mismatch", () => {
    expect(() =>
      buildTestRuntimeContract({
        execution: {
          ...createExecution(),
          runtimeProfile:
            "wrong_profile",
        },
        revision:
          createRevision(),
        environment: "development",
      })
    ).toThrow(
      "Test execution runtime profile mismatch"
    );
  });

  it("does not require a production deployment identity", () => {
    const contract =
      buildTestRuntimeContract({
        execution:
          createExecution(),
        revision:
          createRevision(),
        environment: "development",
      });

    expect(
      "deploymentId" in contract
    ).toBe(false);

    expect(
      contract.testExecutionId
    ).toBeTruthy();
  });
});
