import type { AgentRevision } from "../../control-plane/agents/revision-service";
import type { TestExecution } from "../../control-plane/agents/test-execution-service";
import {
  RUNTIME_CONTRACT_VERSION,
} from "./types";
import type { TestRuntimeContract } from "./test-types";

export type TestRuntimeContractInput = {
  execution: TestExecution;
  revision: AgentRevision;
  environment: "development";
};

export function buildTestRuntimeContract(
  input: TestRuntimeContractInput
): TestRuntimeContract {
  if (
    input.execution.organizationId !==
    input.revision.organizationId
  ) {
    throw new Error(
      "Test execution/revision organization mismatch"
    );
  }

  if (
    input.execution.agentId !==
    input.revision.agentId
  ) {
    throw new Error(
      "Test execution/revision agent mismatch"
    );
  }

  if (
    input.execution.revisionId !==
    input.revision.id
  ) {
    throw new Error(
      "Test execution/revision identity mismatch"
    );
  }


  if (
    input.execution.runtimeProfile !==
    input.revision.runtimeProfile
  ) {
    throw new Error(
      "Test execution runtime profile mismatch"
    );
  }

  return {
    contractVersion:
      RUNTIME_CONTRACT_VERSION,

    testExecutionId:
      input.execution.id,

    organizationId:
      input.execution.organizationId,

    agentId:
      input.execution.agentId,

    revisionId:
      input.execution.revisionId,

    agentTypeKey:
      input.revision.agentTypeKey,

    agentTypeVersion:
      input.revision.agentTypeVersion,

    environment:
      input.environment,

    provider:
      input.execution.provider,

    runtimeProfile:
      input.execution.runtimeProfile,

    configuration: {
      ...input.revision.configuration,
    },

    capabilities: [
      ...input.revision.capabilities,
    ],
  };
}
