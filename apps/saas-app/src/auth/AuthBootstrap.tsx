import type { PropsWithChildren } from "react";
import { useEffect, useState } from "react";
import { initializeApp2Auth } from "./keycloak";

export function AuthBootstrap({
  children,
}: PropsWithChildren) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    initializeApp2Auth()
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Failed to initialize authentication.",
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <main
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#0a0d12",
          color: "#e5e7eb",
          padding: 24,
        }}
      >
        <div
          style={{
            maxWidth: 560,
            border: "1px solid #2a3038",
            borderRadius: 12,
            padding: 24,
            background: "#11151b",
          }}
        >
          <h1 style={{ margin: "0 0 8px" }}>
            App #2 authentication failed
          </h1>
          <p style={{ color: "#8b95a3", lineHeight: 1.7 }}>
            {error}
          </p>
        </div>
      </main>
    );
  }

  if (!ready) {
    return (
      <main
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#0a0d12",
          color: "#8b95a3",
        }}
      >
        Initializing Devetroon authentication…
      </main>
    );
  }

  return <>{children}</>;
}
