import type {
  RuntimeSecretName,
  RuntimeSecretReference,
} from "./types";

export interface RuntimeSecretResolver {
  resolve(
    reference: RuntimeSecretReference
  ): Promise<string>;
}

export class EnvironmentSecretResolver
  implements RuntimeSecretResolver
{
  async resolve(
    reference: RuntimeSecretReference
  ): Promise<string> {
    const environmentVariable =
      getEnvironmentVariableName(reference.name);

    const value =
      process.env[environmentVariable];

    if (!value) {
      throw new Error(
        `Runtime secret is not configured: ${reference.name}`
      );
    }

    return value;
  }
}

function getEnvironmentVariableName(
  name: RuntimeSecretName
): string {
  switch (name) {
    case "gemini_api_key":
      return "GEMINI_API_KEY";
  }
}