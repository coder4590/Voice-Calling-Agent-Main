import type {
  LanguageCode,
  LanguageDialect,
  LanguageNormalization,
  LanguageProfile,
  LanguageScript,
  LocaleCode,
} from "./types";

const LANGUAGE_LOCALES:
  Readonly<Record<
    LanguageCode,
    readonly LocaleCode[]
  >> = {
  en: ["en-PK"],
  ur: ["ur-PK"],
  pa: ["pa-PK"],
  sd: ["sd-PK"],
  ps: ["ps-PK"],
  skr: ["skr-PK"],
};

const LANGUAGE_DIALECTS:
  Readonly<Record<
    LanguageCode,
    readonly LanguageDialect[]
  >> = {
  en: ["standard", "pakistani"],
  ur: ["standard", "pakistani"],
  pa: ["punjabi"],
  sd: ["sindhi"],
  ps: ["pashto"],
  skr: ["saraiki"],
};

const LANGUAGE_SCRIPTS:
  Readonly<Record<
    LanguageCode,
    readonly LanguageScript[]
  >> = {
  en: ["latin"],
  ur: ["arabic", "latin"],
  pa: ["arabic", "latin"],
  sd: ["arabic", "latin"],
  ps: ["arabic", "latin"],
  skr: ["arabic", "latin"],
};

export function validateLanguageProfile(
  profile: LanguageProfile
): void {
  if (
    !LANGUAGE_LOCALES[
      profile.language
    ]?.includes(profile.locale)
  ) {
    throw new Error(
      `Locale is not supported for language: ${profile.language} -> ${profile.locale}`
    );
  }

  if (
    !LANGUAGE_DIALECTS[
      profile.language
    ]?.includes(profile.dialect)
  ) {
    throw new Error(
      `Dialect is not supported for language: ${profile.language} -> ${profile.dialect}`
    );
  }

  if (
    !LANGUAGE_SCRIPTS[
      profile.language
    ]?.includes(profile.script)
  ) {
    throw new Error(
      `Script is not supported for language: ${profile.language} -> ${profile.script}`
    );
  }

  if (
    profile.normalization ===
      "roman_urdu" &&
    (
      profile.language !== "ur" ||
      profile.script !== "latin"
    )
  ) {
    throw new Error(
      "roman_urdu normalization requires Urdu language with Latin script"
    );
  }
}

export function isLanguageCode(
  value: string
): value is LanguageCode {
  return value === "en"
    || value === "ur"
    || value === "pa"
    || value === "sd"
    || value === "ps"
    || value === "skr";
}

export function isLocaleCode(
  value: string
): value is LocaleCode {
  return value === "en-PK"
    || value === "ur-PK"
    || value === "pa-PK"
    || value === "sd-PK"
    || value === "ps-PK"
    || value === "skr-PK";
}
