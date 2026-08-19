import {
  getAgentDeployment,
} from "../agents/deployment-service";

import {
  getTelephonyPhoneNumberByNumber,
} from "./phone-number-service";

export type InboundPhoneRoutingTarget = {
  phoneNumberId: string;
  organizationId: string;
  deploymentId: string;
};

export async function resolveInboundPhoneRoute(
  organizationId: string,
  phoneNumber: string
): Promise<InboundPhoneRoutingTarget> {
  const phone =
    await getTelephonyPhoneNumberByNumber(
      organizationId,
      phoneNumber
    );

  if (!phone) {
    throw new Error(
      "Phone number not found"
    );
  }

  if (
    phone.status !== "active"
  ) {
    throw new Error(
      `Phone number is not active: ${phone.id}`
    );
  }

  if (
    phone.direction ===
    "outbound"
  ) {
    throw new Error(
      `Phone number does not accept inbound calls: ${phone.id}`
    );
  }

  if (
    !phone.assignedDeploymentId
  ) {
    throw new Error(
      `Phone number has no assigned deployment: ${phone.id}`
    );
  }

  const deployment =
    await getAgentDeployment(
      organizationId,
      phone.assignedDeploymentId
    );

  if (!deployment) {
    throw new Error(
      `Assigned deployment not found: ${phone.assignedDeploymentId}`
    );
  }

  if (
    deployment.status !== "active"
  ) {
    throw new Error(
      `Assigned deployment is not active: ${deployment.id}`
    );
  }

  if (
    deployment.organizationId !==
    organizationId
  ) {
    throw new Error(
      "Phone routing organization mismatch"
    );
  }

  return {
    phoneNumberId:
      phone.id,

    organizationId,

    deploymentId:
      deployment.id,
  };
}
