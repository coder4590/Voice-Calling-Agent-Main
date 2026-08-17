export type LanguageCode =
  | "en"
  | "ur"
  | "pa"
  | "sd"
  | "ps"
  | "skr";

export type LocaleCode =
  | "en-PK"
  | "ur-PK"
  | "pa-PK"
  | "sd-PK"
  | "ps-PK"
  | "skr-PK";

export type LanguageDialect =
  | "pakistani"
  | "punjabi"
  | "saraiki"
  | "sindhi"
  | "pashto"
  | "standard";

export type LanguageScript =
  | "latin"
  | "arabic";

export type LanguageNormalization =
  | "none"
  | "roman_urdu";

export type LanguageProfile = {
  language: LanguageCode;
  locale: LocaleCode;
  dialect: LanguageDialect;
  script: LanguageScript;
  normalization: LanguageNormalization;
};
