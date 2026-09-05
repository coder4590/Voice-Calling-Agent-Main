
import { apiFetch } from "./client";

export type PhoneNumber = Record<string, unknown>;

export type CreatePhoneNumberInput = {
  provider: "sip" | "twilio" | "telnyx" | "plivo";
  providerResourceId: string;
  phoneNumber: string;
  displayName?: string;
  countryCode?: string;
  status?: string;
  direction?: string;
  assignedDeploymentId?: string;
};

export async function listPhoneNumbers(): Promise<PhoneNumber[]> {
  const result =
    await apiFetch<{ phoneNumbers: PhoneNumber[] }>(
      "/api/phone-numbers",
    );

  return result.phoneNumbers;
}

export async function createPhoneNumber(
  input: CreatePhoneNumberInput,
): Promise<PhoneNumber> {
  const result =
    await apiFetch<{ phoneNumber: PhoneNumber }>(
      "/api/phone-numbers",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );

  return result.phoneNumber;
}

export async function assignPhoneNumber(
  phoneNumberId: string,
  deploymentId: string,
): Promise<PhoneNumber> {
  const result =
    await apiFetch<{ phoneNumber: PhoneNumber }>(
      `/api/phone-numbers/${encodeURIComponent(phoneNumberId)}/assign`,
      {
        method: "POST",
        body: JSON.stringify({ deploymentId }),
      },
    );

  return result.phoneNumber;
}

export async function unassignPhoneNumber(
  phoneNumberId: string,
): Promise<PhoneNumber> {
  const result =
    await apiFetch<{ phoneNumber: PhoneNumber }>(
      `/api/phone-numbers/${encodeURIComponent(phoneNumberId)}/unassign`,
      { method: "POST" },
    );

  return result.phoneNumber;
}
