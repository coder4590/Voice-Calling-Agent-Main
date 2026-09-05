import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Phone,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useNavigate, useOutletContext } from "react-router-dom";

import {
  listCalls,
  type Call,
  type CallDirection,
  type CallStatus,
} from "@/api/calls";
import type { Agent } from "@/types/agent";

type Context = {
  agent: Agent;
};

function formatDate(value: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatDuration(call: Call) {
  const start = new Date(call.startedAt).getTime();
  const end = call.endedAt
    ? new Date(call.endedAt).getTime()
    : Date.now();

  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return "—";
  }

  const seconds = Math.max(
    0,
    Math.floor((end - start) / 1000),
  );

  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;

  if (minutes === 0) {
    return `${remainder}s`;
  }

  return `${minutes}m ${String(remainder).padStart(2, "0")}s`;
}

function formatNumber(value: string | null) {
  if (!value) return "Unknown";
  return value;
}

function statusLabel(status: CallStatus) {
  if (status === "active") return "Live";
  if (status === "completed") return "Completed";
  return "Failed";
}

function statusClass(status: CallStatus) {
  return `call-status ${status}`;
}

function directionLabel(direction: CallDirection) {
  return direction === "inbound"
    ? "Inbound"
    : "Outbound";
}

export function CallsPage() {
  const navigate = useNavigate();
  const { agent } = useOutletContext<Context>();

  const [calls, setCalls] = useState<Call[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);

  const [status, setStatus] =
    useState<CallStatus | "">("");
  const [direction, setDirection] =
    useState<CallDirection | "">("");
  const [provider, setProvider] =
    useState("");
  const [search, setSearch] =
    useState("");

  const [loading, setLoading] =
    useState(true);
  const [refreshing, setRefreshing] =
    useState(false);
  const [error, setError] =
    useState<string | null>(null);

  const load = useCallback(
    async (refresh = false) => {
      if (refresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError(null);

      try {
        const result = await listCalls({
          page,
          limit: 25,
          status: status || undefined,
          direction: direction || undefined,
          provider:
            provider.trim() || undefined,
          agentId: agent.id,
        });

        setCalls(result.calls);
        setTotal(result.pagination.total);
        setTotalPages(result.pagination.totalPages);
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : "Failed to load calls.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [
      agent.id,
      page,
      provider,
      status,
      direction,
    ],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [status, direction, provider]);

  const visibleCalls = useMemo(() => {
    const query = search
      .trim()
      .toLowerCase();

    if (!query) {
      return calls;
    }

    return calls.filter((call) =>
      [
        call.id,
        call.provider,
        call.direction,
        call.status,
        call.callerNumber ?? "",
        call.destinationNumber ?? "",
        call.failureCode ?? "",
        call.failureMessage ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [calls, search]);

  const hasFilters =
    Boolean(status) ||
    Boolean(direction) ||
    Boolean(provider) ||
    Boolean(search);

  function clearFilters() {
    setStatus("");
    setDirection("");
    setProvider("");
    setSearch("");
    setPage(1);
  }

  return (
    <div className="page calls-page">
      <section className="page-header compact">
        <div>
          <p className="eyebrow">
            Agent workspace / Calls
          </p>

          <h2>Calls</h2>

          <p className="page-description">
            Review conversations handled by{" "}
            <strong>{agent.name}</strong>,
            including status, direction,
            duration, and failures.
          </p>
        </div>

        <button
          type="button"
          className="secondary-button"
          onClick={() => void load(true)}
          disabled={refreshing}
        >
          <RefreshCw
            size={15}
            className={
              refreshing ? "spin" : undefined
            }
          />
          Refresh
        </button>
      </section>

      {error && (
        <div className="form-error">
          {error}
        </div>
      )}

      <section className="knowledge-summary-grid calls-summary-grid">
        <div className="summary-card">
          <span>Total calls</span>
          <strong>{total}</strong>
          <small>Matching this agent</small>
        </div>

        <div className="summary-card">
          <span>Current page</span>
          <strong>{calls.length}</strong>
          <small>Calls loaded</small>
        </div>

        <div className="summary-card">
          <span>Page</span>
          <strong>
            {totalPages > 0 ? page : 0}
          </strong>
          <small>
            of {totalPages || 0}
          </small>
        </div>

        <div className="summary-card">
          <span>Agent</span>
          <strong>
            {agent.name || "Agent"}
          </strong>
          <small>Active workspace</small>
        </div>
      </section>

      <section className="panel calls-panel">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">
              Call history
            </span>
            <h3>
              Conversations
            </h3>
          </div>

          <Phone size={18} />
        </div>

        <div className="calls-toolbar">
          <label className="calls-search">
            <Search size={16} />
            <input
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search number, provider, status..."
            />
          </label>

          <select
            value={status}
            onChange={(event) =>
              setStatus(
                event.target.value as
                  | CallStatus
                  | "",
              )
            }
          >
            <option value="">
              All statuses
            </option>
            <option value="active">
              Live
            </option>
            <option value="completed">
              Completed
            </option>
            <option value="failed">
              Failed
            </option>
          </select>

          <select
            value={direction}
            onChange={(event) =>
              setDirection(
                event.target.value as
                  | CallDirection
                  | "",
              )
            }
          >
            <option value="">
              All directions
            </option>
            <option value="inbound">
              Inbound
            </option>
            <option value="outbound">
              Outbound
            </option>
          </select>

          <input
            className="calls-provider-filter"
            value={provider}
            onChange={(event) =>
              setProvider(event.target.value)
            }
            placeholder="Provider"
          />

          {hasFilters && (
            <button
              type="button"
              className="ghost-button"
              onClick={clearFilters}
            >
              <X size={14} />
              Clear
            </button>
          )}
        </div>

        {loading ? (
          <div className="workspace-loading">
            <Loader2
              className="spin"
              size={22}
            />
            Loading calls...
          </div>
        ) : visibleCalls.length === 0 ? (
          <div className="calls-empty">
            <div className="empty-icon">
              <Phone size={20} />
            </div>

            <h3>
              {hasFilters
                ? "No matching calls"
                : "No calls yet"}
            </h3>

            <p>
              {hasFilters
                ? "Try changing or clearing your filters."
                : "Calls handled by this agent will appear here once they are received."}
            </p>

            {hasFilters && (
              <button
                type="button"
                className="secondary-button"
                onClick={clearFilters}
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="calls-table-wrap">
              <table className="calls-table">
                <thead>
                  <tr>
                    <th>Call</th>
                    <th>Direction</th>
                    <th>Status</th>
                    <th>Duration</th>
                    <th>Provider</th>
                    <th>Started</th>
                  </tr>
                </thead>

                <tbody>
                  {visibleCalls.map((call) => (
                    <tr
                      key={call.id}
                      className="call-row-clickable"
                      onClick={() =>
                        navigate(
                          `./calls/${call.id}`,
                        )
                      }
                      onKeyDown={(event) => {
                        if (
                          event.key === "Enter" ||
                          event.key === " "
                        ) {
                          event.preventDefault();
                          navigate(
                            `./calls/${call.id}`,
                          );
                        }
                      }}
                      tabIndex={0}
                      role="button"
                    >
                      <td>
                        <div className="call-primary">
                          <span className="call-number">
                            {formatNumber(
                              call.callerNumber,
                            )}
                          </span>

                          <span className="call-destination">
                            →{" "}
                            {formatNumber(
                              call.destinationNumber,
                            )}
                          </span>
                        </div>

                        <span className="call-id">
                          {call.id.slice(0, 8)}
                        </span>
                      </td>

                      <td>
                        <span className="call-direction">
                          {call.direction ===
                          "inbound" ? (
                            <ArrowDownLeft
                              size={14}
                            />
                          ) : (
                            <ArrowUpRight
                              size={14}
                            />
                          )}

                          {directionLabel(
                            call.direction,
                          )}
                        </span>
                      </td>

                      <td>
                        <span
                          className={statusClass(
                            call.status,
                          )}
                        >
                          <span className="call-status-dot" />
                          {statusLabel(
                            call.status,
                          )}
                        </span>
                      </td>

                      <td>
                        {formatDuration(call)}
                      </td>

                      <td>
                        <span className="call-provider">
                          {call.provider}
                        </span>
                      </td>

                      <td>
                        <span className="call-date">
                          {formatDate(
                            call.startedAt,
                          )}
                        </span>

                        {call.status ===
                          "failed" &&
                          call.failureMessage && (
                            <span className="call-failure">
                              {call.failureMessage}
                            </span>
                          )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="calls-pagination">
              <span>
                {total === 0
                  ? "0 calls"
                  : `Showing ${(page - 1) * 25 + 1}–${Math.min(
                      page * 25,
                      total,
                    )} of ${total}`}
              </span>

              <div>
                <button
                  type="button"
                  className="ghost-button"
                  disabled={
                    page <= 1 || loading
                  }
                  onClick={() =>
                    setPage((current) =>
                      Math.max(1, current - 1),
                    )
                  }
                >
                  <ChevronLeft size={15} />
                  Previous
                </button>

                <button
                  type="button"
                  className="ghost-button"
                  disabled={
                    page >= totalPages ||
                    totalPages === 0 ||
                    loading
                  }
                  onClick={() =>
                    setPage((current) =>
                      Math.min(
                        totalPages,
                        current + 1,
                      ),
                    )
                  }
                >
                  Next
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
