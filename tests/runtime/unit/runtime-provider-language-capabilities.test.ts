import {
  describe,
  expect,
  it,
} from "vitest";

import {
  getRuntimeProviderLanguageCapabilities,
} from "../../../src/runtime/providers/language-capabilities";

describe("Runtime provider language capabilities", () => {
  it("returns the declared capability boundary for Gemini", () => {
    const result =
      getRuntimeProviderLanguageCapabilities(
        "gemini"
      );

    expect(result.provider).toBe("gemini");
    expect(Array.isArray(result.profiles)).toBe(true);
  });

  it("returns the declared capability boundary for Devetroon", () => {
    const result =
      getRuntimeProviderLanguageCapabilities(
        "devetroon"
      );

    expect(result.provider).toBe("devetroon");
    expect(Array.isArray(result.profiles)).toBe(true);
  });
});
