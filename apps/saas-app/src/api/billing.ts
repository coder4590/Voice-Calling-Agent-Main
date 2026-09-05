import { apiFetch } from "./client";

export async function getBillingOverview() {
  return apiFetch<{
    billing: Record<string, unknown>;
  }>("/api/billing");
}
