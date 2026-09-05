
import { apiFetch } from "./client";

export type OperationalEvent = Record<string, unknown>;

export async function listOperationalEvents(
  options: {
    callId?: string;
    deploymentId?: string;
    level?: "debug" | "info" | "warn" | "error";
    limit?: number;
  } = {},
): Promise<OperationalEvent[]> {
  const params = new URLSearchParams();

  if (options.callId) {
    params.set("callId", options.callId);
  }

  if (options.deploymentId) {
    params.set("deploymentId", options.deploymentId);
  }

  if (options.level) {
    params.set("level", options.level);
  }

  if (options.limit !== undefined) {
    params.set("limit", String(options.limit));
  }

  const query = params.toString();

  const result =
    await apiFetch<{ events: OperationalEvent[] }>(
      `/api/operations/events${query ? `?${query}` : ""}`,
    );

  return result.events;
}
