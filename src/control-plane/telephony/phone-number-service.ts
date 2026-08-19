import { db } from "../../db/postgres/client";
import type {
  CreateTelephonyPhoneNumberInput,
  TelephonyNumberDirection,
  TelephonyNumberStatus,
  TelephonyPhoneNumber,
} from "./types";
import {
  getAgentDeployment,
} from "../agents/deployment-service";
function mapTelephonyPhoneNumber(
  row: any
): TelephonyPhoneNumber {
  return {
    id: row.id,

    organizationId:
      row.organization_id,

    provider:
      row.provider,

    providerResourceId:
      row.provider_resource_id,

    phoneNumber:
      row.phone_number,

    displayName:
      row.display_name ?? null,

    countryCode:
      row.country_code ?? null,

    status:
      row.status,

    direction:
      row.direction,

    assignedDeploymentId:
      row.assigned_deployment_id ??
      null,

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,
  };
}

function validateText(
  value: string,
  field: string
): string {
  const normalized =
    value.trim();

  if (!normalized) {
    throw new Error(
      `${field} is required`
    );
  }

  return normalized;
}

function normalizeCountryCode(
  countryCode?: string | null
): string | null {
  if (
    countryCode === undefined ||
    countryCode === null
  ) {
    return null;
  }

  const normalized =
    countryCode.trim();

  if (!normalized) {
    return null;
  }

  if (
    !/^\+[0-9]{1,4}$/.test(
      normalized
    )
  ) {
    throw new Error(
      "Phone country code must use international format such as +92"
    );
  }

  return normalized;
}

function validateStatus(
  status: TelephonyNumberStatus
): TelephonyNumberStatus {
  if (
    ![
      "active",
      "inactive",
      "pending",
      "failed",
    ].includes(status)
  ) {
    throw new Error(
      `Invalid phone number status: ${status}`
    );
  }

  return status;
}

function validateDirection(
  direction: TelephonyNumberDirection
): TelephonyNumberDirection {
  if (
    ![
      "inbound",
      "outbound",
      "bidirectional",
    ].includes(direction)
  ) {
    throw new Error(
      `Invalid phone number direction: ${direction}`
    );
  }

  return direction;
}

function normalizeProvider(
  provider: string
): string {
  return validateText(
    provider,
    "Phone number provider"
  ).toLowerCase();
}

function normalizePhoneNumber(
  phoneNumber: string
): string {
  const normalized =
    validateText(
      phoneNumber,
      "Phone number"
    );

  if (
    !/^\+[1-9][0-9]{6,14}$/.test(
      normalized
    )
  ) {
    throw new Error(
      "Phone number must use international E.164 format"
    );
  }

  return normalized;
}

export async function createTelephonyPhoneNumber(
  input: CreateTelephonyPhoneNumberInput
): Promise<TelephonyPhoneNumber> {
  const provider =
    normalizeProvider(
      input.provider
    );

  const providerResourceId =
    validateText(
      input.providerResourceId,
      "Phone number provider resource ID"
    );

  const phoneNumber =
    normalizePhoneNumber(
      input.phoneNumber
    );

  const countryCode =
    normalizeCountryCode(
      input.countryCode
    );

  const displayName =
    input.displayName?.trim() ||
    null;

  const status =
    validateStatus(
      input.status ??
        "pending"
    );

  const direction =
    validateDirection(
      input.direction ??
        "bidirectional"
    );

  const result =
    await db.query(
      `
        INSERT INTO phone_numbers (
          organization_id,
          provider,
          provider_resource_id,
          phone_number,
          display_name,
          country_code,
          status,
          direction,
          assigned_deployment_id
        )
        VALUES (
          $1,
          $2,
          $3,
          $4,
          $5,
          $6,
          $7,
          $8,
          $9
        )
        RETURNING *
      `,
      [
        input.organizationId,
        provider,
        providerResourceId,
        phoneNumber,
        displayName,
        countryCode,
        status,
        direction,
        input.assignedDeploymentId ??
          null,
      ]
    );

  return mapTelephonyPhoneNumber(
    result.rows[0]
  );
}

export async function getTelephonyPhoneNumber(
  organizationId: string,
  phoneNumberId: string
): Promise<TelephonyPhoneNumber | null> {
  const result =
    await db.query(
      `
        SELECT *
        FROM phone_numbers
        WHERE organization_id = $1
          AND id = $2
        LIMIT 1
      `,
      [
        organizationId,
        phoneNumberId,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapTelephonyPhoneNumber(
    result.rows[0]
  );
}

export async function listTelephonyPhoneNumbers(
  organizationId: string
): Promise<TelephonyPhoneNumber[]> {
  const result =
    await db.query(
      `
        SELECT *
        FROM phone_numbers
        WHERE organization_id = $1
        ORDER BY
          created_at DESC,
          id DESC
      `,
      [organizationId]
    );

  return result.rows.map(
    mapTelephonyPhoneNumber
  );
}

export async function getTelephonyPhoneNumberByNumber(
  organizationId: string,
  phoneNumber: string
): Promise<TelephonyPhoneNumber | null> {
  const normalized =
    normalizePhoneNumber(
      phoneNumber
    );

  const result =
    await db.query(
      `
        SELECT *
        FROM phone_numbers
        WHERE organization_id = $1
          AND phone_number = $2
        LIMIT 1
      `,
      [
        organizationId,
        normalized,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapTelephonyPhoneNumber(
    result.rows[0]
  );
}
export async function assignTelephonyPhoneNumber(
  organizationId: string,
  phoneNumberId: string,
  deploymentId: string
): Promise<TelephonyPhoneNumber | null> {
  const phoneNumber =
    await getTelephonyPhoneNumber(
      organizationId,
      phoneNumberId
    );

  if (!phoneNumber) {
    return null;
  }

  const deployment =
    await getAgentDeployment(
      organizationId,
      deploymentId
    );

  if (!deployment) {
    throw new Error(
      "Deployment not found"
    );
  }

  if (
    deployment.status !==
    "active"
  ) {
    throw new Error(
      "Only an active deployment can receive a phone number"
    );
  }

  if (
    phoneNumber.direction ===
    "outbound"
  ) {
    throw new Error(
      "An outbound-only phone number cannot be assigned for inbound deployment routing"
    );
  }

  const result =
    await db.query(
      `
        UPDATE phone_numbers
        SET
          assigned_deployment_id = $3,
          updated_at = NOW()
        WHERE organization_id = $1
          AND id = $2
        RETURNING *
      `,
      [
        organizationId,
        phoneNumberId,
        deploymentId,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapTelephonyPhoneNumber(
    result.rows[0]
  );
}
export async function unassignTelephonyPhoneNumber(
  organizationId: string,
  phoneNumberId: string
): Promise<TelephonyPhoneNumber | null> {
  const result =
    await db.query(
      `
        UPDATE phone_numbers
        SET
          assigned_deployment_id = NULL,
          updated_at = NOW()
        WHERE organization_id = $1
          AND id = $2
        RETURNING *
      `,
      [
        organizationId,
        phoneNumberId,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapTelephonyPhoneNumber(
    result.rows[0]
  );
}