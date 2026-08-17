import type { DeploymentStatus } from "./deployment-service";

const ALLOWED_TRANSITIONS: Record<
  DeploymentStatus,
  readonly DeploymentStatus[]
> = {
  pending: ["validating"],
  validating: ["deploying", "failed"],
  deploying: ["active", "failed"],
  active: ["stopping"],
  failed: ["validating"],
  stopping: ["stopped", "failed"],
  stopped: ["rolled_back"],
  rolled_back: [],
};

export function canTransitionDeploymentStatus(
  from: DeploymentStatus,
  to: DeploymentStatus
): boolean {
  if (from === to) {
    return true;
  }

  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function assertValidDeploymentStatusTransition(
  from: DeploymentStatus,
  to: DeploymentStatus
): void {
  if (from === to) {
    return;
  }

  if (!canTransitionDeploymentStatus(from, to)) {
    throw new Error(
      `Invalid deployment status transition: ${from} -> ${to}`
    );
  }
}

export function getAllowedDeploymentStatusTransitions(
  status: DeploymentStatus
): readonly DeploymentStatus[] {
  return ALLOWED_TRANSITIONS[status];
}