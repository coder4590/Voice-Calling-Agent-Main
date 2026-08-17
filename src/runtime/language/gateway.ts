import {
  validateLanguageProfile,
} from "../../control-plane/language/validation";
import type {
  LanguageProfile,
} from "../../control-plane/language/types";
import type {
  ResolvedLanguageProfile,
} from "./types";

export function resolveLanguageProfile(
  profile: LanguageProfile
): ResolvedLanguageProfile {
  validateLanguageProfile(profile);

  return {
    language: profile.language,
    locale: profile.locale,
    dialect: profile.dialect,
    script: profile.script,
    normalization: profile.normalization,
  };
}
