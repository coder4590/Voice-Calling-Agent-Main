import {
  Activity,
  BarChart3,
  Clock3,
  Coins,
  Database,
  Gauge,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  getUsage,
  type UsageAggregate,
  type UsageResponse,
} from "@/api/usage";

import {
  listAgents,
  type Agent,
} from "@/api/agents";

type PeriodKey =
  | "7d"
  | "30d"
  | "90d";

function getPeriod(
  period: PeriodKey,
) {
  const to = new Date();

  const days =
    period === "7d"
      ? 7
      : period === "30d"
        ? 30
        : 90;

  const from = new Date(
    to.getTime() -
      days *
        24 *
        60 *
        60 *
        1000,
  );

  return {
    from: from.toISOString(),
    to: to.toISOString(),
  };
}

function formatNumber(
  value: number,
) {
  return value.toLocaleString(
    undefined,
    {
      maximumFractionDigits: 2,
    },
  );
}

function formatMetric(
  metric: string,
  quantity: number,
) {
  if (
    metric === "call_duration"
  ) {
    const seconds =
      Math.round(quantity);

    const minutes =
      Math.floor(seconds / 60);

    const remainder =
      seconds % 60;

    return `${minutes}m ${String(
      remainder,
    ).padStart(2, "0")}s`;
  }

  if (
    metric === "input_tokens" ||
    metric === "output_tokens" ||
    metric === "total_tokens"
  ) {
    return `${formatNumber(
      quantity,
    )} tokens`;
  }

  return formatNumber(quantity);
}

function metricLabel(
  metric: string,
) {
  switch (metric) {
    case "call_duration":
      return "Call duration";

    case "input_tokens":
      return "Input tokens";

    case "output_tokens":
      return "Output tokens";

    case "total_tokens":
      return "Total tokens";

    default:
      return metric;
  }
}

function providerLabel(
  provider: string,
) {
  if (provider === "unknown") {
    return "Unknown provider";
  }

  return provider
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) =>
      char.toUpperCase(),
    );
}

function aggregateMetric(
  rows: UsageAggregate[],
  metric: string,
) {
  return rows
    .filter(
      (row) =>
        row.metric === metric,
    )
    .reduce(
      (total, row) =>
        total + row.quantity,
      0,
    );
}

export function UsagePage() {
  const [period, setPeriod] =
    useState<PeriodKey>("30d");

  const [data, setData] =
    useState<UsageResponse | null>(
      null,
    );

  const [agents, setAgents] =
    useState<Agent[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);

    try {
      const range =
        getPeriod(period);

      const [
        usage,
        agentResult,
      ] = await Promise.all([
        getUsage(
          range.from,
          range.to,
        ),
        listAgents(),
      ]);

      setData(usage);
      setAgents(agentResult);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Failed to load usage.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [period]);

  const agentNames =
    useMemo(() => {
      const map =
        new Map<string, string>();

      for (const agent of agents) {
        map.set(
          agent.id,
          agent.name,
        );
      }

      return map;
    }, [agents]);

  const duration =
    data
      ? aggregateMetric(
          data.byMetric,
          "call_duration",
        )
      : 0;

  const inputTokens =
    data
      ? aggregateMetric(
          data.byMetric,
          "input_tokens",
        )
      : 0;

  const outputTokens =
    data
      ? aggregateMetric(
          data.byMetric,
          "output_tokens",
        )
      : 0;

  return (
    <div className="page usage-page">
      <section className="page-header compact">
        <div>
          <p className="eyebrow">
            Agent workspace / Usage
          </p>

          <h2>Usage</h2>

          <p className="page-description">
            Monitor voice, model, provider,
            and agent usage across your
            organization.
          </p>
        </div>

        <select
          value={period}
          onChange={(event) =>
            setPeriod(
              event.target.value as PeriodKey,
            )
          }
          aria-label="Usage period"
        >
          <option value="7d">
            Last 7 days
          </option>

          <option value="30d">
            Last 30 days
          </option>

          <option value="90d">
            Last 90 days
          </option>
        </select>
      </section>

      {error && (
        <div className="form-error">
          {error}
        </div>
      )}

      {loading && !data ? (
        <section className="panel">
          Loading usage...
        </section>
      ) : data ? (
        <>
          <section className="usage-metric-grid">
            <UsageMetricCard
              icon={
                <Clock3 size={18} />
              }
              label="Call duration"
              value={formatMetric(
                "call_duration",
                duration,
              )}
              detail={`${formatNumber(
                data.summary.eventCount,
              )} usage events`}
            />

            <UsageMetricCard
              icon={
                <Database size={18} />
              }
              label="Input tokens"
              value={formatNumber(
                inputTokens,
              )}
              detail="Measured token input"
            />

            <UsageMetricCard
              icon={
                <Activity size={18} />
              }
              label="Output tokens"
              value={formatNumber(
                outputTokens,
              )}
              detail="Measured token output"
            />

            <UsageMetricCard
              icon={
                <Gauge size={18} />
              }
              label="Total usage"
              value={formatNumber(
                data.summary.totalQuantity,
              )}
              detail="All recorded quantities"
            />
          </section>

          <section className="usage-two-column">
            <UsageBreakdown
              title="Usage by Agent"
              icon={
                <BarChart3 size={17} />
              }
              rows={data.byAgent.map(
                (row) => ({
                  label:
                    agentNames.get(
                      row.dimension,
                    ) ??
                    `Agent ${row.dimension.slice(
                      0,
                      8,
                    )}`,
                  value:
                    row.quantity,
                  suffix:
                    row.unit,
                  metric:
                    metricLabel(
                      row.metric,
                    ),
                }),
              )}
            />

            <UsageBreakdown
              title="Usage by Provider"
              rows={data.byProvider.map(
                (row) => ({
                  label:
                    providerLabel(
                      row.dimension,
                    ),
                  value:
                    row.quantity,
                  suffix:
                    row.unit,
                  metric:
                    metricLabel(
                      row.metric,
                    ),
                }),
              )}
            />
          </section>

          <section className="panel">
            <div className="panel-header">
              <div>
                <span className="panel-kicker">
                  Recorded activity
                </span>

                <h3>
                  Usage history
                </h3>
              </div>

              <span>
                {data.events.length} events
              </span>
            </div>

            {data.events.length ===
            0 ? (
              <div className="analytics-empty">
                No usage recorded for
                this period.
              </div>
            ) : (
              <div className="usage-table-wrap">
                <table className="usage-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Metric</th>
                      <th>Quantity</th>
                      <th>Provider</th>
                      <th>Quality</th>
                    </tr>
                  </thead>

                  <tbody>
                    {data.events.map(
                      (event) => (
                        <tr
                          key={event.id}
                        >
                          <td>
                            {new Date(
                              event.recordedAt,
                            ).toLocaleString(
                              undefined,
                              {
                                month:
                                  "short",
                                day:
                                  "numeric",
                                hour:
                                  "numeric",
                                minute:
                                  "2-digit",
                              },
                            )}
                          </td>

                          <td>
                            {metricLabel(
                              event.metric,
                            )}
                          </td>

                          <td>
                            {formatMetric(
                              event.metric,
                              event.quantity,
                            )}
                          </td>

                          <td>
                            {providerLabel(
                              event.provider ??
                                "unknown",
                            )}
                          </td>

                          <td>
                            <span className="usage-quality">
                              {event.measurementQuality}
                            </span>
                          </td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

function UsageMetricCard({
  icon,
  label,
  value,
  detail,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <section className="panel usage-metric-card">
      <div className="usage-metric-icon">
        {icon}
      </div>

      <span>{label}</span>

      <strong>{value}</strong>

      <small>{detail}</small>
    </section>
  );
}

function UsageBreakdown({
  title,
  icon,
  rows,
}: {
  title: string;
  icon?: React.ReactNode;
  rows: Array<{
    label: string;
    value: number;
    suffix: string;
    metric: string;
  }>;
}) {
  const maximum =
    Math.max(
      1,
      ...rows.map(
        (row) => row.value,
      ),
    );

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <span className="panel-kicker">
            Usage
          </span>

          <h3>
            {icon}
            {title}
          </h3>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="analytics-empty">
          No usage available.
        </div>
      ) : (
        <div className="usage-breakdown">
          {rows.map(
            (row, index) => (
              <div
                className="usage-breakdown-row"
                key={`${row.label}-${row.metric}-${index}`}
              >
                <div>
                  <strong>
                    {row.label}
                  </strong>

                  <small>
                    {row.metric}
                  </small>
                </div>

                <strong>
                  {formatNumber(
                    row.value,
                  )}{" "}
                  {row.suffix}
                </strong>

                <div className="analytics-progress">
                  <span
                    style={{
                      width: `${Math.max(
                        3,
                        (row.value /
                          maximum) *
                          100,
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ),
          )}
        </div>
      )}
    </section>
  );
}
