export type RuntimeProviderKey =
  | "gemini"
  | "devetroon";

export type RuntimeProviderStatus =
  | "active"
  | "coming_soon"
  | "deprecated";

export type RuntimeEnvironment =
  | "development"
  | "staging"
  | "production";

export type RuntimeProvider = {
  key: RuntimeProviderKey;
  name: string;
  status: RuntimeProviderStatus;

  supportedEnvironments: RuntimeEnvironment[];

  supportedRuntimeProfiles: string[];
};