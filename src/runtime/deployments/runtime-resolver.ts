import {
  resolveRuntimeDeployment,
} from "./resolver";
import {
  buildRuntimeContract,
} from "../contracts/builder";
import {
  assertRuntimeAdmission,
} from "../admission/guard";
import {
  deploymentToRuntimeAgent,
} from "../agents/deployment-adapter";
import {
  getAgentDeployment,
} from "../../control-plane/agents/deployment-service";
import type { RuntimeAgent } from "../agents/adapter";
import type { RuntimeContract } from "../contracts/types";
export async function resolveRuntimeAgent(
  organizationId: string,
  deploymentId: string
): Promise<RuntimeAgent> {
  const deployment =
    await getAgentDeployment(
      organizationId,
      deploymentId
    );

  if (!deployment) {
    throw new Error(
      `Deployment not found: ${deploymentId}`
    );
  }

  const resolved =
    await resolveRuntimeDeployment(
      organizationId,
      deploymentId
    );

  const contract =
    buildRuntimeContract({
      ...resolved,
      provider: resolved.provider,
    });

  assertRuntimeAdmission(contract);

  return deploymentToRuntimeAgent(
    deployment,
    contract
  );
}

export async function resolveRuntimeContract(
  organizationId: string,
  deploymentId: string
): Promise<RuntimeContract> {
  const resolved =
    await resolveRuntimeDeployment(
      organizationId,
      deploymentId
    );

  const contract =
    buildRuntimeContract({
      ...resolved,
      provider: resolved.provider,
    });

  assertRuntimeAdmission(contract);

  return contract;
}