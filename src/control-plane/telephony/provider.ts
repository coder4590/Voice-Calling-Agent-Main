import type {
  TelephonyPhoneNumber,
} from "./types";

export type TelephonyInboundCall = {
  provider: TelephonyPhoneNumber["provider"];

  providerCallId: string;

  callerNumber: string;

  destinationNumber: string;

  receivedAt: Date;

  metadata?: Record<
    string,
    unknown
  >;
};

export type TelephonyCallTarget = {
  organizationId: string;

  deploymentId: string;

  phoneNumberId: string;
};

export interface TelephonyProviderAdapter {
  readonly provider: TelephonyPhoneNumber["provider"];

  resolveInboundCall(
    input: unknown
  ): Promise<TelephonyInboundCall>;

  buildCallTarget(
    input: TelephonyInboundCall,
    phoneNumber: TelephonyPhoneNumber
  ): Promise<TelephonyCallTarget>;

  validateWebhook(
    input: unknown
  ): Promise<boolean>;
}