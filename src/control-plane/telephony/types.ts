export type TelephonyProvider =
  | "sip"
  | "twilio"
  | "telnyx"
  | "plivo";

export type TelephonyNumberStatus =
  | "active"
  | "inactive"
  | "pending"
  | "failed";

export type TelephonyNumberDirection =
  | "inbound"
  | "outbound"
  | "bidirectional";

export type TelephonyPhoneNumber = {
  id: string;

  organizationId: string;

  provider: TelephonyProvider;

  providerResourceId: string;

  phoneNumber: string;

  displayName: string | null;

  countryCode: string | null;

  status: TelephonyNumberStatus;

  direction: TelephonyNumberDirection;

  assignedDeploymentId: string | null;

  createdAt: Date;

  updatedAt: Date;
};

export type CreateTelephonyPhoneNumberInput = {
  organizationId: string;

  provider: TelephonyProvider;

  providerResourceId: string;

  phoneNumber: string;

  displayName?: string | null;

  countryCode?: string | null;

  status?: TelephonyNumberStatus;

  direction?: TelephonyNumberDirection;

  assignedDeploymentId?: string | null;
};