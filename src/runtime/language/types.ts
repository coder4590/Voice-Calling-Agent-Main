import type {
  LanguageCode,
  LanguageDialect,
  LanguageNormalization,
  LanguageScript,
  LocaleCode,
} from "../../control-plane/language/types";

export type ResolvedLanguageProfile = {
  language: LanguageCode;
  locale: LocaleCode;
  dialect: LanguageDialect;
  script: LanguageScript;
  normalization: LanguageNormalization;
};
