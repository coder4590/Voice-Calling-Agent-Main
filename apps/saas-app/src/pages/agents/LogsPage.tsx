
import {
  AlertCircle,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  listOperationalEvents,
  type OperationalEvent,
} from "@/api/operations";
import type { Agent } from "@/types/agent";

type Context = {
  agent: Agent;
};

function text(
  value: unknown,
  fallback = "—",
): string {
  return value === undefined ||
    value === null ||
    value === ""
    ? fallback
    : String(value);
}

export function LogsPage() {
  const { agent } =
    useOutletContext<Context>();

  const [events, setEvents] =
    useState<OperationalEvent[]>([]);
  const [level, setLevel] =
    useState<
      "all" | "debug" | "info" | "warn" | "error"
    >("all");
  const [loading, setLoading] =
    useState(true);
  const [error, setError] =
    useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const rows =
        await listOperationalEvents({
          level:
            level === "all"
              ? undefined
              : level,
          limit: 100,
        });

      setEvents(rows);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Failed to load operational events.",
      );
    } finally {
      setLoading(false);
    }
  }, [level]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="page">
      <section className="page-header compact">
        <div>
          <p className="eyebrow">
            Agent workspace / Logs
          </p>
          <h2>Operational Logs</h2>
          <p className="page-description">
            Organization-scoped control-plane and
            runtime operational events.
          </p>
        </div>

        <button
          className="secondary-button"
          type="button"
          onClick={() => void load()}
          disabled={loading}
        >
          <RefreshCw
            size={15}
          />
          Refresh
        </button>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">
              Filter
            </span>
            <h3>
              {agent.name}
            </h3>
          </div>

          <ShieldCheck size={18} />
        </div>

        <label className="form-field">
          <span>Level</span>
          <select
            value={level}
            onChange={(event) =>
              setLevel(
                event.target.value as typeof level,
              )
            }
          >
            <option value="all">All levels</option>
            <option value="debug">Debug</option>
            <option value="info">Info</option>
            <option value="warn">Warn</option>
            <option value="error">Error</option>
          </select>
        </label>
      </section>

      {error && (
        <div className="form-error">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      <section className="panel">
        {loading ? (
          <div className="empty-state">
            <Loader2
              className="spin"
              size={20}
            />
            <h3>Loading events</h3>
          </div>
        ) : events.length === 0 ? (
          <div className="empty-state">
            <h3>No operational events</h3>
            <p>
              No events match the current
              organization scope and filter.
            </p>
          </div>
        ) : (
          <div className="agents-list">
            {events.map((event, index) => (
              <article
                className="panel"
                key={
                  text(
                    event.id,
                    String(index),
                  )
                }
              >
                <div className="panel-header">
                  <div>
                    <span className="panel-kicker">
                      {text(
                        event.level,
                        "event",
                      )}
                    </span>

                    <h3>
                      {text(
                        event.event ??
                          event.action ??
                          event.type,
                        "Operational event",
                      )}
                    </h3>
                  </div>
                </div>

                <div className="agent-card-meta">
                  <span>
                    {text(
                      event.createdAt ??
                        event.created_at,
                    )}
                  </span>

                  <span>
                    Call{" "}
                    {text(
                      event.callId ??
                        event.call_id,
                    )}
                  </span>

                  <span>
                    Deployment{" "}
                    {text(
                      event.deploymentId ??
                        event.deployment_id,
                    )}
                  </span>
                </div>

                <pre
                  style={{
                    whiteSpace: "pre-wrap",
                    overflowX: "auto",
                    marginTop: 14,
                  }}
                >
                  {JSON.stringify(
                    event,
                    null,
                    2,
                  )}
                </pre>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
