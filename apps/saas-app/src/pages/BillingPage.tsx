import {
  CheckCircle2,
  CreditCard,
  FileText,
  Gauge,
  Receipt,
  RefreshCw,
} from "lucide-react";
import { useEffect, useState } from "react";
import { getBillingOverview } from "../api/billing";

type BillingData = {
  billing: {
    billingPeriod: Record<string, any>;
    calculation: Record<string, any>;
    reconciliation: Record<string, any>;
  } | null;
  subscription: Record<string, any> | null;
};

function formatValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "—";
  }

  if (typeof value === "number") {
    return value.toLocaleString();
  }

  return String(value);
}

function findValue(
  object: Record<string, any> | undefined,
  keys: string[],
): unknown {
  if (!object) return undefined;

  for (const key of keys) {
    if (
      object[key] !== undefined &&
      object[key] !== null
    ) {
      return object[key];
    }
  }

  return undefined;
}

function formatDate(value: unknown): string {
  if (!value) return "—";

  const date = new Date(String(value));

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatMoney(value: unknown): string {
  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    return "—";
  }

  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return "—";
  }

  return `$${amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function BillingPage() {
  const [data, setData] =
    useState<BillingData | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);

    try {
      const result =
        await getBillingOverview();

      setData(result);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Failed to load billing.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (loading) {
    return (
      <div className="page">
        <section className="panel">
          Loading billing...
        </section>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page">
        <section className="panel">
          <h3>Billing unavailable</h3>
          <p>{error}</p>

          <button
            type="button"
            onClick={() => void load()}
          >
            <RefreshCw size={15} />
            Retry
          </button>
        </section>
      </div>
    );
  }

  if (!data?.subscription) {
    return (
      <div className="page">
        <section className="page-header compact">
          <div>
            <p className="eyebrow">
              Organization
            </p>

            <h2>Billing</h2>

            <p className="page-description">
              Manage your subscription and
              monitor billing activity.
            </p>
          </div>
        </section>

        <section className="panel billing-empty">
          <CreditCard size={22} />

          <h3>No active subscription</h3>

          <p>
            This organization does not
            currently have an active commercial
            subscription.
          </p>
        </section>
      </div>
    );
  }

  const subscription =
    data.subscription;

  const billing =
    data.billing;

  const period =
    billing?.billingPeriod;

  const calculation =
    billing?.calculation;

  const reconciliation =
    billing?.reconciliation;

  const planName =
    findValue(subscription, [
      "planName",
      "plan_name",
      "name",
    ]) ?? "Current plan";

  const status =
    findValue(subscription, [
      "status",
    ]) ?? "active";

  const interval =
    findValue(subscription, [
      "billingInterval",
      "billing_interval",
      "interval",
    ]);

  const periodStart =
    findValue(period, [
      "startsAt",
      "starts_at",
      "periodStart",
      "period_start",
    ]);

  const periodEnd =
    findValue(period, [
      "endsAt",
      "ends_at",
      "periodEnd",
      "period_end",
    ]);

  const total =
    findValue(calculation, [
      "total",
      "totalAmount",
      "total_amount",
      "amount",
      "subtotal",
    ]);

  const currency =
    findValue(calculation, [
      "currency",
    ]);

  const reconciled =
    findValue(reconciliation, [
      "reconciled",
      "isReconciled",
    ]);

  return (
    <div className="page billing-page">
      <section className="page-header compact">
        <div>
          <p className="eyebrow">
            Organization / Billing
          </p>

          <h2>Billing</h2>

          <p className="page-description">
            Manage your subscription and
            monitor the current billing period.
          </p>
        </div>

        <button
          type="button"
          className="secondary-button"
          onClick={() => void load()}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </section>

      <section className="billing-summary-grid">
        <article className="panel billing-plan-card">
          <div className="billing-card-icon">
            <CreditCard size={18} />
          </div>

          <span className="panel-kicker">
            Current plan
          </span>

          <h3>{formatValue(planName)}</h3>

          <div className="billing-status">
            <CheckCircle2 size={14} />
            {formatValue(status)}
          </div>

          {interval && (
            <p>
              Billing interval:{" "}
              <strong>
                {formatValue(interval)}
              </strong>
            </p>
          )}
        </article>

        <article className="panel billing-period-card">
          <div className="billing-card-icon">
            <Gauge size={18} />
          </div>

          <span className="panel-kicker">
            Current period
          </span>

          <h3>
            {formatDate(periodStart)}
          </h3>

          <p>
            through{" "}
            <strong>
              {formatDate(periodEnd)}
            </strong>
          </p>
        </article>

        <article className="panel billing-total-card">
          <div className="billing-card-icon">
            <Receipt size={18} />
          </div>

          <span className="panel-kicker">
            Current calculation
          </span>

          <h3>
            {formatMoney(total)}
          </h3>

          {currency && (
            <p>
              Currency:{" "}
              <strong>
                {formatValue(currency)}
              </strong>
            </p>
          )}
        </article>
      </section>

      <section className="billing-two-column">
        <article className="panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">
                Billing calculation
              </span>

              <h3>Current charges</h3>
            </div>

            <CreditCard size={17} />
          </div>

          <BillingObject
            value={calculation}
          />
        </article>

        <article className="panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">
                Reconciliation
              </span>

              <h3>Usage integrity</h3>
            </div>

            <CheckCircle2 size={17} />
          </div>

          <div className="billing-reconciliation">
            <div>
              <span>Status</span>

              <strong>
                {reconciled === true
                  ? "Reconciled"
                  : reconciled === false
                    ? "Needs review"
                    : "Available"}
              </strong>
            </div>

            <BillingObject
              value={reconciliation}
            />
          </div>
        </article>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">
              Subscription
            </span>

            <h3>Subscription details</h3>
          </div>

          <FileText size={17} />
        </div>

        <BillingObject
          value={subscription}
        />
      </section>
    </div>
  );
}

function BillingObject({
  value,
}: {
  value: Record<string, any> | null | undefined;
}) {
  if (!value) {
    return (
      <div className="billing-muted">
        No information available.
      </div>
    );
  }

  const entries =
    Object.entries(value);

  if (!entries.length) {
    return (
      <div className="billing-muted">
        No information available.
      </div>
    );
  }

  return (
    <div className="billing-details">
      {entries
        .filter(
          ([, entry]) =>
            typeof entry !== "object" ||
            entry === null,
        )
        .slice(0, 12)
        .map(([key, entry]) => (
          <div
            className="billing-detail-row"
            key={key}
          >
            <span>
              {key
                .replaceAll("_", " ")
                .replace(
                  /\b\w/g,
                  (char) =>
                    char.toUpperCase(),
                )}
            </span>

            <strong>
              {formatValue(entry)}
            </strong>
          </div>
        ))}
    </div>
  );
}
