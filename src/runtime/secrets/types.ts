export type RuntimeSecretName =
  | "gemini_api_key";

export type RuntimeSecretReference = {
  name: RuntimeSecretName;
};