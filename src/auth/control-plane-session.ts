export type ControlPlaneSession = {
  accessToken: string;
  organizationId: string;
};

const STORAGE_KEY =
  "control_plane_session";

export function getControlPlaneSession():
  | ControlPlaneSession
  | null {
  const raw =
    localStorage.getItem(STORAGE_KEY);

  if (!raw) {
    return null;
  }

  try {
    const parsed =
      JSON.parse(raw);

    if (
      typeof parsed?.accessToken !==
        "string" ||
      typeof parsed?.organizationId !==
        "string"
    ) {
      return null;
    }

    return {
      accessToken: parsed.accessToken,
      organizationId:
        parsed.organizationId,
    };
  } catch {
    return null;
  }
}

export function setControlPlaneSession(
  session: ControlPlaneSession
): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(session)
  );
}

export function clearControlPlaneSession(): void {
  localStorage.removeItem(
    STORAGE_KEY
  );
}