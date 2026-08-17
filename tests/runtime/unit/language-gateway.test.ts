import {
  describe,
  expect,
  it,
} from "vitest";

import {
  resolveLanguageProfile,
} from "../../../src/runtime/language/gateway";

describe("Language gateway", () => {
  it("resolves a canonical Roman Urdu profile", () => {
    expect(
      resolveLanguageProfile({
        language: "ur",
        locale: "ur-PK",
        dialect: "pakistani",
        script: "latin",
        normalization: "roman_urdu",
      })
    ).toEqual({
      language: "ur",
      locale: "ur-PK",
      dialect: "pakistani",
      script: "latin",
      normalization: "roman_urdu",
    });
  });

  it("rejects an invalid language profile", () => {
    expect(() =>
      resolveLanguageProfile({
        language: "ur",
        locale: "en-PK",
        dialect: "pakistani",
        script: "latin",
        normalization: "roman_urdu",
      })
    ).toThrow(
      "Locale is not supported for language"
    );
  });
});
