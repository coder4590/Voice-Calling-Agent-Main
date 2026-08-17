import {
  afterEach,
  describe,
  expect,
  it,
} from "vitest";
import {
  EnvironmentSecretResolver,
} from "../../../src/runtime/secrets/resolver";

describe("Runtime secret resolver", () => {
  const originalGeminiKey =
    process.env.GEMINI_API_KEY;

  afterEach(() => {
    if (originalGeminiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY =
        originalGeminiKey;
    }
  });

  it("resolves the Gemini API key from the environment", async () => {
    process.env.GEMINI_API_KEY =
      "test-gemini-secret";

    const resolver =
      new EnvironmentSecretResolver();

    const value = await resolver.resolve({
      name: "gemini_api_key",
    });

    expect(value).toBe(
      "test-gemini-secret"
    );
  });

  it("rejects a missing Gemini API key", async () => {
    delete process.env.GEMINI_API_KEY;

    const resolver =
      new EnvironmentSecretResolver();

    await expect(
      resolver.resolve({
        name: "gemini_api_key",
      })
    ).rejects.toThrow(
      "Runtime secret is not configured: gemini_api_key"
    );
  });
});