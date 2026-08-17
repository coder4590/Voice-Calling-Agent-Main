import { useCallback, useEffect, useState } from "react";
import {
  initializeKeycloak,
  loginWithKeycloak,
  logoutFromKeycloak,
  refreshKeycloakSession,
  type KeycloakSession,
} from "./session";
import {
  fetchControlPlaneMe,
  type ControlPlaneMe,
} from "../../api/control-plane-me";
import {
  getControlPlaneSession,
  clearControlPlaneSession,
} from "../control-plane-session";

export type ControlPlaneSessionState = {
  loading: boolean;
  authenticated: boolean;
  session: KeycloakSession | null;
  me: ControlPlaneMe | null;
  error: string | null;
};

export function useControlPlaneSession(): ControlPlaneSessionState & {
  login: () => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
} {
  const [state, setState] =
    useState<ControlPlaneSessionState>({
      loading: true,
      authenticated: false,
      session: null,
      me: null,
      error: null,
    });

  const load = useCallback(
    async () => {
      setState((prev) => ({
        ...prev,
        loading: true,
        error: null,
      }));

      try {
        const keycloakSession =
          await initializeKeycloak();

        if (!keycloakSession.authenticated) {
          clearControlPlaneSession();

          setState({
            loading: false,
            authenticated: false,
            session: null,
            me: null,
            error: null,
          });

          return;
        }

        const me =
          await fetchControlPlaneMe();

        const storedSession =
          getControlPlaneSession();

        setState({
          loading: false,
          authenticated: true,
          session: {
            authenticated: true,
            session: storedSession,
          },
          me,
          error: null,
        });
      } catch (error) {
        clearControlPlaneSession();

        setState({
          loading: false,
          authenticated: false,
          session: null,
          me: null,
          error:
            error instanceof Error
              ? error.message
              : "Failed to initialize Control Plane session",
        });
      }
    },
    []
  );

  useEffect(() => {
    void load();
  }, [load]);

  const login =
    useCallback(async () => {
      setState((prev) => ({
        ...prev,
        loading: true,
        error: null,
      }));

      try {
        await loginWithKeycloak();
      } catch (error) {
        setState((prev) => ({
          ...prev,
          loading: false,
          error:
            error instanceof Error
              ? error.message
              : "Keycloak login failed",
        }));
      }
    }, []);

  const logout =
    useCallback(async () => {
      try {
        await logoutFromKeycloak();

        setState({
          loading: false,
          authenticated: false,
          session: null,
          me: null,
          error: null,
        });
      } catch (error) {
        setState((prev) => ({
          ...prev,
          error:
            error instanceof Error
              ? error.message
              : "Keycloak logout failed",
        }));
      }
    }, []);

  const refresh =
    useCallback(async () => {
      try {
        await refreshKeycloakSession();

        const me =
          await fetchControlPlaneMe();

        const storedSession =
          getControlPlaneSession();

        setState({
          loading: false,
          authenticated: true,
          session: {
            authenticated: true,
            session: storedSession,
          },
          me,
          error: null,
        });
      } catch (error) {
        clearControlPlaneSession();

        setState({
          loading: false,
          authenticated: false,
          session: null,
          me: null,
          error:
            error instanceof Error
              ? error.message
              : "Failed to refresh Control Plane session",
        });
      }
    }, []);

  return {
    ...state,
    login,
    logout,
    refresh,
  };
}