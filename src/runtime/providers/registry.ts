import type {
  RuntimeProvider,
} from "./types";

const RUNTIME_PROVIDERS: RuntimeProvider[] = [
  {
    key: "gemini",
    name: "Google Gemini",
    status: "active",
    supportedEnvironments: [
      "development",
      "staging",
      "production",
    ],
    supportedRuntimeProfiles: [
      "voice_ordering_v1",
    ],
  },
  {
    key: "devetroon",
    name: "Devetroon Runtime",
    status: "coming_soon",
    supportedEnvironments: [
      "development",
      "staging",
      "production",
    ],
    supportedRuntimeProfiles: [
      "voice_ordering_v1",
    ],
  },
];

export function listRuntimeProviders(): RuntimeProvider[] {
  return RUNTIME_PROVIDERS.filter(
    (provider) => provider.status === "active"
  );
}

export function findRuntimeProvider(
  key: string
): RuntimeProvider | null {
  return (
    RUNTIME_PROVIDERS.find(
      (provider) => provider.key === key
    ) ?? null
  );
}

export function isProviderEnvironmentSupported(
  providerKey: string,
  environment: string
): boolean {
  const provider =
    findRuntimeProvider(providerKey);

  if (!provider) {
    return false;
  }

  return provider.supportedEnvironments.includes(
    environment as RuntimeProvider["supportedEnvironments"][number]
  );
}

export function isProviderRuntimeProfileSupported(
  providerKey: string,
  runtimeProfile: string
): boolean {
  const provider =
    findRuntimeProvider(providerKey);

  if (!provider) {
    return false;
  }

  return provider.supportedRuntimeProfiles.includes(
    runtimeProfile
  );
}