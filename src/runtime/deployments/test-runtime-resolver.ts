import {
  getTestExecution,
} from "../../control-plane/agents/test-execution-service";
import {
  getAgentRevisionById,
} from "../../control-plane/agents/revision-service";
import {
  buildTestRuntimeContract,
} from "../contracts/test-builder";
import {
  testExecutionToRuntimeAgent,
  type TestRuntimeAgent,
} from "../agents/test-adapter";

export async function resolveTestRuntimeAgent(
  organizationId: string,
  testExecutionId: string
): Promise<TestRuntimeAgent> {
  const execution =
    await getTestExecution(
      organizationId,
      testExecutionId
    );

  if (!execution) {
    throw new Error(
      `Test execution not found: ${testExecutionId}`
    );
  }

  if (
    execution.status !== "pending" &&
    execution.status !== "running"
  ) {
    throw new Error(
      `Test execution cannot be started from status: ${execution.status}`
    );
  }

  const revision =
    await getAgentRevisionById(
      organizationId,
      execution.agentId,
      execution.revisionId
    );

  if (!revision) {
    throw new Error(
      `Revision not found: ${execution.revisionId}`
    );
  }

  const contract =
    buildTestRuntimeContract({
      execution,
      revision,
      environment: "development",
    });

  return testExecutionToRuntimeAgent(
    execution,
    revision,
    contract
  );
}
