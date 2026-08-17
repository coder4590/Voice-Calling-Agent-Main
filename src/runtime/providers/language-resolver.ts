import type {
  ResolvedLanguageProfile,
} from "../language/types";
import {
  getRuntimeProviderLanguageCapabilities,
} from "./language-capabilities";
import type {
  RuntimeProviderKey,
} from "./types";

export type ResolvedProviderLanguage = {
  provider: RuntimeProviderKey;
  profile: ResolvedLanguageProfile;
};

export function resolveProviderLanguage(
  provider: RuntimeProviderKey,
  profile: ResolvedLanguageProfile
): ResolvedProviderLanguage {
  const capabilities =
    getRuntimeProviderLanguageCapabilities(
      provider
    );

  const supported =
    capabilities.profiles.find(
      (candidate) =>
        candidate.language ===
          profile.language &&
        candidate.locale ===
          profile.locale &&
        candidate.dialects.includes(
          profile.dialect
        ) &&
        candidate.scripts.includes(
          profile.script
        ) &&
        candidate.normalizations.includes(
          profile.normalization
        )
    );

  if (!supported) {
    throw new Error(
      `Provider does not support language profile: ${provider} ${profile.language}/${profile.locale}/${profile.dialect}/${profile.script}/${profile.normalization}`
    );
  }

  return {
    provider,
    profile,
  };
}
