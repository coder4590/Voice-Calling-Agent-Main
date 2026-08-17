import {
  describe,
  expect,
  it,
} from "vitest";

import {
  resolveProviderLanguage,
} from "../../../src/runtime/providers/language-resolver";

describe("Runtime provider language resolver", () => {
  it("accepts the declared Gemini Roman Urdu profile", () => {
    expect(() =>
      resolveProviderLanguage(
        "gemini",
        {
          language: "ur",
          locale: "ur-PK",
          dialect: "pakistani",
          script: "latin",
          normalization: "roman_urdu",
        }
      )
    ).not.toThrow();
  });

  it("rejects an undeclared provider language profile", () => {
    expect(() =>
      resolveProviderLanguage(
        "gemini",
        {
          language: "en",
          locale: "en-PK",
          dialect: "pakistani",
          script: "latin",
          normalization: "none",
        }
      )
    ).toThrow(
      "Provider does not support language profile"
    );
  });
});
