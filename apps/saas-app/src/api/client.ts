import {
  getApp2OrganizationId,
  refreshApp2Token,
} from "../auth/keycloak";

export type ApiErrorBody = {
  error?: string;
  message?: string;
};

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(
    status: number,
    body: ApiErrorBody = {},
  ) {
    super(
      body.message ||
        `Request failed with status ${status}`,
    );
    this.name = "ApiError";
    this.status = status;
    this.code = body.error;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = await refreshApp2Token();
  const headers = new Headers(options.headers);

  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }

  headers.set("Authorization", `Bearer ${token}`);

  const organizationId = getApp2OrganizationId();
  if (
    organizationId &&
    !headers.has("x-organization-id")
  ) {
    headers.set("x-organization-id", organizationId);
  }

  const response = await fetch(path, {
    ...options,
    credentials: "include",
    headers,
  });

  if (!response.ok) {
    let body: ApiErrorBody = {};
    try {
      body = (await response.json()) as ApiErrorBody;
    } catch {
      // Preserve HTTP status when response has no JSON body.
    }
    throw new ApiError(response.status, body);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
