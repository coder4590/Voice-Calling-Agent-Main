import type {
  AgentConfigurationField,
  AgentType,
} from "./types";

export type AgentConfiguration = Record<string, unknown>;

export function validateAgentConfiguration(
  agentType: AgentType,
  configuration: AgentConfiguration
): AgentConfiguration {
  const allowedFields = new Map(
    agentType.configurationSchema.map(
      (field) => [field.key, field] as const
    )
  );

  for (const key of Object.keys(configuration)) {
    if (!allowedFields.has(key)) {
      throw new Error(
        `Unknown configuration field: ${key}`
      );
    }
  }

  for (const field of agentType.configurationSchema) {
    if (!field.required) {
      continue;
    }

    const value = configuration[field.key];

    if (
      value === undefined ||
      value === null ||
      (typeof value === "string" && value.trim() === "")
    ) {
      throw new Error(
        `Required configuration field is missing: ${field.key}`
      );
    }
  }

  const normalizedConfiguration: AgentConfiguration = {};

  for (const [key, value] of Object.entries(configuration)) {
    const field = allowedFields.get(key);

    if (!field || value === undefined || value === null) {
      continue;
    }

    const normalizedValue =
      typeof value === "string"
        ? value.trim()
        : value;

    if (
      typeof normalizedValue === "string" &&
      normalizedValue === ""
    ) {
      continue;
    }

    validateFieldType(field, normalizedValue);

    normalizedConfiguration[key] =
      normalizedValue;
  }

  return normalizedConfiguration;
}

function validateFieldType(
  field: AgentConfigurationField,
  value: unknown
): void {
  const valid =
    (field.type === "text" && typeof value === "string") ||
    (field.type === "textarea" && typeof value === "string") ||
    (field.type === "number" &&
      typeof value === "number" &&
      Number.isFinite(value)) ||
    (field.type === "boolean" && typeof value === "boolean") ||
    (field.type === "select" && typeof value === "string") ||
    (field.type === "multiselect" &&
      Array.isArray(value) &&
      value.every((item) => typeof item === "string"));

  if (!valid) {
    throw new Error(
      `Invalid configuration type for field: ${field.key}`
    );
  }

  if (
    field.type === "select" &&
    field.options &&
    !field.options.includes(value as string)
  ) {
    throw new Error(
      `Invalid configuration option for field: ${field.key}`
    );
  }
}