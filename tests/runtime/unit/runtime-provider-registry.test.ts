import { describe, expect, it } from "vitest";
import {
  findRuntimeProvider,
  listRuntimeProviders,
} from "../../../src/runtime/providers/registry";

describe("Runtime provider registry", () => {
  it("lists only active runtime providers", () => {
    const providers = listRuntimeProviders();

    expect(
      providers.some((provider) => provider.key === "gemini")
    ).toBe(true);

    expect(
      providers.some((provider) => provider.key === "devetroon")
    ).toBe(false);
  });

  it("finds a registered provider", () => {
    const provider = findRuntimeProvider("gemini");

    expect(provider?.key).toBe("gemini");
    expect(provider?.status).toBe("active");
  });

  it("can resolve a future Devetroon provider", () => {
    const provider = findRuntimeProvider("devetroon");

    expect(provider?.key).toBe("devetroon");
    expect(provider?.status).toBe("coming_soon");
  });

  it("returns null for an unknown provider", () => {
    expect(
      findRuntimeProvider("unknown")
    ).toBeNull();
  });
});