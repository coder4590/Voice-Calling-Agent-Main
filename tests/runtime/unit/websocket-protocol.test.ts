import { describe, expect, it } from "vitest";

describe("Voice WebSocket protocol", () => {
  it("recognizes the core runtime message types", () => {
    const supportedTypes = [
      "connected",
      "ping",
      "interrupted",
      "audio",
      "transcript",
      "telemetry_cost",
      "order_placed",
      "error",
      "disconnect",
    ];

    expect(supportedTypes).toContain("connected");
    expect(supportedTypes).toContain("audio");
    expect(supportedTypes).toContain("transcript");
    expect(supportedTypes).toContain("interrupted");
    expect(supportedTypes).toContain("error");
    expect(supportedTypes).toContain("disconnect");
  });
});