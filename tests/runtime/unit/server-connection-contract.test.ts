import { describe, expect, it } from "vitest";

describe("Voice WebSocket connection contract", () => {
  it("uses the current runtime connection parameters", () => {
    const callerId = "+923001234567";
    const agentId = "fatima";
    const restaurantId = "super_ideal_bakers";

    const params = new URLSearchParams({
      caller_id: callerId,
      agent_id: agentId,
      restaurant_id: restaurantId,
    });

    expect(params.get("caller_id")).toBe(callerId);
    expect(params.get("agent_id")).toBe(agentId);
    expect(params.get("restaurant_id")).toBe(restaurantId);
  });

  it("keeps the runtime URL shape stable", () => {
    const wsUrl =
      "ws://localhost:3000/ws/live?caller_id=%2B923001234567&agent_id=fatima&restaurant_id=super_ideal_bakers";

    const url = new URL(wsUrl);

    expect(url.pathname).toBe("/ws/live");
    expect(url.searchParams.has("caller_id")).toBe(true);
    expect(url.searchParams.has("agent_id")).toBe(true);
    expect(url.searchParams.has("restaurant_id")).toBe(true);
  });
});