import {
  isRuntimeContractVersionCompatible,
  type RuntimeContract,
} from "../contracts/types";
import {
  findRuntimeProvider,
  isProviderEnvironmentSupported,
  isProviderRuntimeProfileSupported,
} from "../providers/registry";

export type RuntimeAdmissionIssue = {
  code:
    | "UNSUPPORTED_CONTRACT_VERSION"
    | "DEPLOYMENT_ID_MISSING"
    | "ORGANIZATION_ID_MISSING"
    | "AGENT_ID_MISSING"
    | "REVISION_ID_MISSING"
    | "AGENT_TYPE_MISSING"
    | "AGENT_TYPE_VERSION_INVALID"
    | "RUNTIME_PROFILE_MISSING"
    | "PROVIDER_NOT_FOUND"
    | "PROVIDER_NOT_ACTIVE"
    | "PROVIDER_ENVIRONMENT_UNSUPPORTED"
    | "PROVIDER_RUNTIME_PROFILE_UNSUPPORTED"
    | "CONFIGURATION_MISSING"
    | "CAPABILITIES_MISSING";
  message: string;
};

export type RuntimeAdmissionResult = {
  admitted: boolean;
  issues: RuntimeAdmissionIssue[];
};

export function validateRuntimeAdmission(
  contract: RuntimeContract
): RuntimeAdmissionResult {
  const issues: RuntimeAdmissionIssue[] = [];

  if (
    !isRuntimeContractVersionCompatible(
      contract.contractVersion
    )
  ) {
    issues.push({
      code: "UNSUPPORTED_CONTRACT_VERSION",
      message:
        `Unsupported runtime contract version: ${contract.contractVersion}`,
    });
  }

  if (!contract.deploymentId.trim()) {
    issues.push({
      code: "DEPLOYMENT_ID_MISSING",
      message:
        "Runtime contract deployment ID is required",
    });
  }

  if (!contract.organizationId.trim()) {
    issues.push({
      code: "ORGANIZATION_ID_MISSING",
      message:
        "Runtime contract organization ID is required",
    });
  }

  if (!contract.agentId.trim()) {
    issues.push({
      code: "AGENT_ID_MISSING",
      message:
        "Runtime contract agent ID is required",
    });
  }

  if (!contract.revisionId.trim()) {
    issues.push({
      code: "REVISION_ID_MISSING",
      message:
        "Runtime contract revision ID is required",
    });
  }

  if (!contract.agentTypeKey.trim()) {
    issues.push({
      code: "AGENT_TYPE_MISSING",
      message:
        "Runtime contract agent type is required",
    });
  }

  if (
    !Number.isInteger(
      contract.agentTypeVersion
    ) ||
    contract.agentTypeVersion <= 0
  ) {
    issues.push({
      code: "AGENT_TYPE_VERSION_INVALID",
      message:
        "Runtime contract agent type version must be a positive integer",
    });
  }

  if (!contract.runtimeProfile.trim()) {
    issues.push({
      code: "RUNTIME_PROFILE_MISSING",
      message:
        "Runtime contract profile is required",
    });
  }

  if (
    !contract.configuration ||
    typeof contract.configuration !== "object" ||
    Array.isArray(contract.configuration)
  ) {
    issues.push({
      code: "CONFIGURATION_MISSING",
      message:
        "Runtime contract configuration must be an object",
    });
  }

  const provider = findRuntimeProvider(
    contract.provider
  );

  if (!provider) {
    issues.push({
      code: "PROVIDER_NOT_FOUND",
      message:
        `Runtime provider is not registered: ${contract.provider}`,
    });
  } else {
    if (provider.status !== "active") {
      issues.push({
        code: "PROVIDER_NOT_ACTIVE",
        message:
          `Runtime provider is not active: ${contract.provider}`,
      });
    }

    if (
      !isProviderEnvironmentSupported(
        contract.provider,
        contract.environment
      )
    ) {
      issues.push({
        code:
          "PROVIDER_ENVIRONMENT_UNSUPPORTED",
        message:
          `Runtime provider does not support environment: ${contract.provider} -> ${contract.environment}`,
      });
    }

    if (
      !isProviderRuntimeProfileSupported(
        contract.provider,
        contract.runtimeProfile
      )
    ) {
      issues.push({
        code:
          "PROVIDER_RUNTIME_PROFILE_UNSUPPORTED",
        message:
          `Runtime provider does not support runtime profile: ${contract.provider} -> ${contract.runtimeProfile}`,
      });
    }
  }

  if (
    !Array.isArray(contract.capabilities) ||
    contract.capabilities.length === 0
  ) {
    issues.push({
      code: "CAPABILITIES_MISSING",
      message:
        "Runtime contract must contain at least one capability",
    });
  }

  return {
    admitted: issues.length === 0,
    issues,
  };
}

export function assertRuntimeAdmission(
  contract: RuntimeContract
): void {
  const result =
    validateRuntimeAdmission(contract);

  if (!result.admitted) {
    throw new Error(
      `Runtime admission denied: ${result.issues
        .map((issue) => issue.code)
        .join(", ")}`
    );
  }
}