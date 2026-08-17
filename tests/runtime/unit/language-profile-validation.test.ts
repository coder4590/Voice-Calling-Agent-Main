import {
  describe,
  expect,
  it,
} from "vitest";

import {
  validateLanguageProfile,
} from "../../../src/control-plane/language/validation";

describe("Language profile validation", () => {
  it("accepts Pakistani Roman Urdu", () => {
    expect(() =>
      validateLanguageProfile({
        language: "ur",
        locale: "ur-PK",
        dialect: "pakistani",
        script: "latin",
        normalization: "roman_urdu",
      })
    ).not.toThrow();
  });

  it("accepts Pakistani English", () => {
    expect(() =>
      validateLanguageProfile({
        language: "en",
        locale: "en-PK",
        dialect: "pakistani",
        script: "latin",
        normalization: "none",
      })
    ).not.toThrow();
  });

  it("rejects a locale that does not belong to the language", () => {
    expect(() =>
      validateLanguageProfile({
        language: "ur",
        locale: "en-PK",
        dialect: "pakistani",
        script: "latin",
        normalization: "none",
      })
    ).toThrow(
      "Locale is not supported for language"
    );
  });

  it("rejects an invalid dialect", () => {
    expect(() =>
      validateLanguageProfile({
        language: "ur",
        locale: "ur-PK",
        dialect: "punjabi",
        script: "arabic",
        normalization: "none",
      })
    ).toThrow(
      "Dialect is not supported for language"
    );
  });

  it("rejects an invalid script", () => {
    expect(() =>
      validateLanguageProfile({
        language: "en",
        locale: "en-PK",
        dialect: "pakistani",
        script: "arabic",
        normalization: "none",
      })
    ).toThrow(
      "Script is not supported for language"
    );
  });

  it("requires Roman Urdu normalization to use Urdu with Latin script", () => {
    expect(() =>
      validateLanguageProfile({
        language: "ur",
        locale: "ur-PK",
        dialect: "pakistani",
        script: "arabic",
        normalization: "roman_urdu",
      })
    ).toThrow(
      "roman_urdu normalization requires Urdu language with Latin script"
    );
  });

  it("allows Urdu without Roman Urdu normalization", () => {
    expect(() =>
      validateLanguageProfile({
        language: "ur",
        locale: "ur-PK",
        dialect: "pakistani",
        script: "arabic",
        normalization: "none",
      })
    ).not.toThrow();
  });
});
