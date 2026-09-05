import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock3,
  PhoneCall,
  TrendingUp,
  XCircle,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  getAnalytics,
  type AnalyticsResponse,
} from "@/api/analytics";

type PeriodKey =
  | "7d"
  | "30d"
  | "90d";

function periodRange(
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
      days * 24 * 60 * 60 * 1000,
  );

  return {
    from: from.toISOString(),
    to: to.toISOString(),
  };
}

function percentage(
  value: number | null,
) {
  return value === null
    ? "—"
    : `${(value * 100).toFixed(1)}%`;
}

function duration(
  seconds: number | null,
) {
  if (seconds === null) return "—";

  const total = Math.round(seconds);
  const minutes = Math.floor(total / 60);
  const remaining = total % 60;

  return `${minutes}m ${remaining
    .toString()
    .padStart(2, "0")}s`;
}

function label(value: string) {
  return value
    .replaceAll("_", " ")
    .replaceAll(".", " ")
    .replace(/\b\w/g, (char) =>
      char.toUpperCase(),
    );
}

function maxValue(
  values: number[],
) {
  return Math.max(
    1,
    ...values,
  );
}

export function AnalyticsPage() {
  const [period, setPeriod] =
    useState<PeriodKey>("7d");

  const [data, setData] =
    useState<AnalyticsResponse | null>(
      null,
    );

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);

    try {
      const range =
        periodRange(period);

      setData(
        await getAnalytics(
          range.from,
          range.to,
        ),
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Failed to load analytics.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [period]);

  const seriesMax = useMemo(
    () =>
      maxValue(
        data?.timeSeries.map(
          (item) => item.totalCalls,
        ) ?? [],
      ),
    [data],
  );

  return (
    <div className="page analytics-page">
      <section className="page-header compact">
        <div>
          <p className="eyebrow">
            Agent workspace / Analytics
          </p>

          <h2>Analytics</h2>

          <p className="page-description">
            Understand call volume, quality,
            outcomes, and runtime performance
            across your organization.
          </p>
        </div>

        <select
          value={period}
          onChange={(event) =>
            setPeriod(
              event.target.value as PeriodKey,
            )
          }
          aria-label="Analytics period"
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
          <p>Loading analytics...</p>
        </section>
      ) : data ? (
        <>
          <section className="analytics-metric-grid">
            <Metric
              icon={<PhoneCall size={18} />}
              label="Total calls"
              value={data.callVolume.totalCalls.toLocaleString()}
              detail={`${data.callVolume.inboundCalls.toLocaleString()} inbound · ${data.callVolume.outboundCalls.toLocaleString()} outbound`}
            />

            <Metric
              icon={<CheckCircle2 size={18} />}
              label="Answer rate"
              value={percentage(
                data.answerRate.answerRate,
              )}
              detail={`${data.answerRate.answeredCalls.toLocaleString()} answered`}
            />

            <Metric
              icon={<TrendingUp size={18} />}
              label="Completion rate"
              value={percentage(
                data.completionRate.completionRate,
              )}
              detail={`${data.completionRate.completedCalls.toLocaleString()} completed`}
            />

            <Metric
              icon={<XCircle size={18} />}
              label="Failure rate"
              value={percentage(
                data.failureRate.failureRate,
              )}
              detail={`${data.failureRate.failedCalls.toLocaleString()} failed`}
            />

            <Metric
              icon={<Clock3 size={18} />}
              label="Average call"
              value={duration(
                data.averageCallDuration
                  .averageDurationSeconds,
              )}
              detail={`${data.averageCallDuration.eligibleCalls.toLocaleString()} eligible calls`}
            />

            <Metric
              icon={<Activity size={18} />}
              label="Deployments"
              value={data.deploymentHealth.totalDeployments.toLocaleString()}
              detail={`${data.deploymentHealth.healthyDeployments} healthy`}
            />
          </section>

          <section className="panel">
            <div className="panel-header">
              <div>
                <span className="panel-kicker">
                  Activity
                </span>
                <h3>Call volume</h3>
              </div>
            </div>

            {data.timeSeries.length === 0 ? (
              <div className="analytics-empty">
                No calls in this period.
              </div>
            ) : (
              <div className="analytics-chart">
                {data.timeSeries.map(
                  (item) => (
                    <div
                      className="analytics-bar-column"
                      key={item.periodStart}
                    >
                      <div
                        className="analytics-bar"
                        style={{
                          height: `${Math.max(
                            4,
                            (item.totalCalls /
                              seriesMax) *
                              100,
                          )}%`,
                        }}
                        title={`${item.totalCalls} calls`}
                      />
                      <span>
                        {new Date(
                          item.periodStart,
                        ).toLocaleDateString(
                          undefined,
                          {
                            month: "short",
                            day: "numeric",
                          },
                        )}
                      </span>
                    </div>
                  ),
                )}
              </div>
            )}
          </section>

          <section className="analytics-two-column">
            <DimensionPanel
              title="Outcomes"
              icon={<BarChart3 size={17} />}
              rows={data.outcomes.map(
                (item) => ({
                  label: label(
                    item.outcomeKey,
                  ),
                  value:
                    item.totalCalls,
                }),
              )}
            />

            <DimensionPanel
              title="Languages"
              rows={data.languages.map(
                (item) => ({
                  label: label(
                    item.dimension,
                  ),
                  value:
                    item.totalCalls,
                }),
              )}
            />

            <DimensionPanel
              title="Voices"
              rows={data.voices.map(
                (item) => ({
                  label: label(
                    item.dimension,
                  ),
                  value:
                    item.totalCalls,
                }),
              )}
            />

            <DimensionPanel
              title="Providers"
              rows={data.providers.map(
                (item) => ({
                  label: label(
                    item.dimension,
                  ),
                  value:
                    item.totalCalls,
                }),
              )}
            />
          </section>

          <section className="analytics-two-column">
            <DimensionPanel
              title="Agent utilization"
              rows={data.agentUtilization.map(
                (item) => ({
                  label: item.agentId,
                  value: Math.round(
                    item.totalCallSeconds /
                      60,
                  ),
                  suffix: " min",
                }),
              )}
            />

            <DimensionPanel
              title="Deployment health"
              rows={[
                {
                  label: "Healthy",
                  value:
                    data.deploymentHealth
                      .healthyDeployments,
                },
                {
                  label: "Degraded",
                  value:
                    data.deploymentHealth
                      .degradedDeployments,
                },
                {
                  label: "Unhealthy",
                  value:
                    data.deploymentHealth
                      .unhealthyDeployments,
                },
                {
                  label: "Unknown",
                  value:
                    data.deploymentHealth
                      .unknownDeployments,
                },
              ]}
            />
          </section>
        </>
      ) : null}
    </div>
  );
}

function Metric({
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
    <section className="panel analytics-metric">
      <div className="analytics-metric-icon">
        {icon}
      </div>

      <span>{label}</span>

      <strong>{value}</strong>

      <small>{detail}</small>
    </section>
  );
}

function DimensionPanel({
  title,
  icon,
  rows,
}: {
  title: string;
  icon?: React.ReactNode;
  rows: Array<{
    label: string;
    value: number;
    suffix?: string;
  }>;
}) {
  const maximum = maxValue(
    rows.map((row) => row.value),
  );

  return (
    <section className="panel analytics-dimension">
      <div className="panel-header">
        <div>
          <span className="panel-kicker">
            Analytics
          </span>

          <h3>
            {icon}
            {title}
          </h3>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="analytics-empty">
          No data available.
        </div>
      ) : (
        <div className="analytics-rows">
          {rows.map((row) => (
            <div
              className="analytics-row"
              key={row.label}
            >
              <div className="analytics-row-heading">
                <span>{row.label}</span>
                <strong>
                  {row.value.toLocaleString()}
                  {row.suffix ?? ""}
                </strong>
              </div>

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
          ))}
        </div>
      )}
    </section>
  );
}
