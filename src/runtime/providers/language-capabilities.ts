import type {
  LanguageCode,
  LanguageDialect,
  LanguageNormalization,
  LanguageScript,
  LocaleCode,
} from "../../control-plane/language/types";
import type { RuntimeProviderKey } from "./types";

export type RuntimeLanguageCapability = {
  language: LanguageCode;
  locale: LocaleCode;
  dialects: LanguageDialect[];
  scripts: LanguageScript[];
  normalizations: LanguageNormalization[];
};

export type RuntimeProviderLanguageCapabilities = {
  provider: RuntimeProviderKey;
  profiles: RuntimeLanguageCapability[];
};

const RUNTIME_PROVIDER_LANGUAGE_CAPABILITIES:
  RuntimeProviderLanguageCapabilities[] = [
    {
  provider: "gemini",
  profiles: [
    {
      language: "ur",
      locale: "ur-PK",
      dialects: ["pakistani"],
      scripts: ["latin"],
      normalizations: ["roman_urdu"],
    },
  ],
},
    {
      provider: "devetroon",
      profiles: [],
    },
  ];

export function getRuntimeProviderLanguageCapabilities(
  provider: RuntimeProviderKey
): RuntimeProviderLanguageCapabilities {
  return (
    RUNTIME_PROVIDER_LANGUAGE_CAPABILITIES.find(
      (entry) => entry.provider === provider
    ) ?? {
      provider,
      profiles: [],
    }
  );
}
