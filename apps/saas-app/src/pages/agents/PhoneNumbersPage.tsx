
import {
  Loader2,
  Phone,
  Plus,
  Unplug,
} from "lucide-react";
import {
  FormEvent,
  useEffect,
  useState,
} from "react";
import { useOutletContext } from "react-router-dom";

import {
  assignPhoneNumber,
  createPhoneNumber,
  listPhoneNumbers,
  unassignPhoneNumber,
  type PhoneNumber,
} from "@/api/phone-numbers";
import type { Agent } from "@/types/agent";

type Context = {
  agent: Agent;
  ideState: import("@/types/agent").AgentIdeState | null;
  refreshIdeState: () => Promise<void>;
};

function text(
  value: unknown,
  fallback = "—",
): string {
  return typeof value === "string" && value
    ? value
    : fallback;
}

export function PhoneNumbersPage() {
  const {
    agent,
    ideState,
    refreshIdeState,
  } = useOutletContext<Context>();

  const [numbers, setNumbers] =
    useState<PhoneNumber[]>([]);

  const [provider, setProvider] =
    useState<
      "sip" | "twilio" | "telnyx" | "plivo"
    >("twilio");

  const [providerResourceId, setProviderResourceId] =
    useState("");
  const [phoneNumber, setPhoneNumber] =
    useState("");
  const [displayName, setDisplayName] =
    useState("");
  const [countryCode, setCountryCode] =
    useState("+92");

  const [loading, setLoading] =
    useState(true);
  const [working, setWorking] =
    useState(false);
  const [error, setError] =
    useState<string | null>(null);
  const [notice, setNotice] =
    useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);

    try {
      setNumbers(
        await listPhoneNumbers(),
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Failed to load phone numbers.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function create(
    event: FormEvent,
  ) {
    event.preventDefault();

    setWorking(true);
    setError(null);
    setNotice(null);

    try {
      const created =
        await createPhoneNumber({
          provider,
          providerResourceId:
            providerResourceId.trim(),
          phoneNumber:
            phoneNumber.trim(),
          displayName:
            displayName.trim() || undefined,
          countryCode:
            countryCode.trim() || undefined,
          status: "active",
          direction: "inbound",
        });

      setNumbers((current) => [
        created,
        ...current,
      ]);

      await refreshIdeState();

      setProviderResourceId("");
      setPhoneNumber("");
      setDisplayName("");

      setNotice(
        "Phone number connected to the organization.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Failed to create phone number.",
      );
    } finally {
      setWorking(false);
    }
  }

  async function assign(
    item: PhoneNumber,
  ) {
    const id = text(
      item.id,
      "",
    );

    if (!id) return;

    const deploymentId =
      ideState?.deployment.deploymentId ?? null;

    if (!deploymentId) {
      setError(
        "Deploy the current Agent revision before assigning a phone number.",
      );
      return;
    }

    if (
      ideState.deployment.revisionId &&
      ideState.revision.id &&
      ideState.deployment.revisionId !== ideState.revision.id
    ) {
      setError(
        "The live deployment belongs to an older Agent revision. Deploy the current revision first.",
      );
      return;
    }

    setWorking(true);
    setError(null);
    setNotice(null);

    try {
      const updated =
        await assignPhoneNumber(
          id,
          deploymentId.trim(),
        );

      setNumbers((current) =>
        current.map((row) =>
          row.id === updated.id
            ? updated
            : row,
        ),
      );

      await refreshIdeState();

      setNotice(
        `Phone number assigned to the active deployment for ${agent.name}.`,
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Failed to assign phone number.",
      );
    } finally {
      setWorking(false);
    }
  }

  async function unassign(
    item: PhoneNumber,
  ) {
    const id = text(
      item.id,
      "",
    );

    if (!id) return;

    setWorking(true);
    setError(null);
    setNotice(null);

    try {
      const updated =
        await unassignPhoneNumber(id);

      setNumbers((current) =>
        current.map((row) =>
          row.id === updated.id
            ? updated
            : row,
        ),
      );

      await refreshIdeState();

      setNotice(
        "Phone number unassigned.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Failed to unassign phone number.",
      );
    } finally {
      setWorking(false);
    }
  }

  if (loading) {
    return (
      <div className="workspace-loading">
        <Loader2 className="spin" size={22} />
        Loading phone numbers...
      </div>
    );
  }

  return (
    <div className="page">
      <section className="page-header compact">
        <div>
          <p className="eyebrow">
            Agent workspace / Phone Numbers
          </p>
          <h2>Phone Numbers</h2>
          <p className="page-description">
            Manage organization telephony and
            assign active numbers to deployments.
          </p>
        </div>
      </section>

      <section className="panel phone-lifecycle-status">
        <div>
          <span className="panel-kicker">
            Agent telephony state
          </span>
          <strong>
            {ideState?.deployment.status === "live"
              ? "Live deployment available"
              : "Deployment required"}
          </strong>
          <small>
            {ideState?.deployment.status === "live"
              ? "Phone numbers can be assigned to the current live deployment."
              : "Deploy the current tested Agent revision before assigning a phone number."}
          </small>
        </div>

        <span
          className={`status-badge ${
            ideState?.deployment.status === "live"
              ? "active"
              : "draft"
          }`}
        >
          <span />
          {ideState?.deployment.status === "live"
            ? "Live"
            : "Not live"}
        </span>
      </section>

      {error && (
        <div className="form-error">
          {error}
        </div>
      )}

      {notice && (
        <div className="success-banner">
          {notice}
        </div>
      )}

      <form
        className="panel"
        onSubmit={create}
      >
        <div className="panel-header">
          <div>
            <span className="panel-kicker">
              Connect number
            </span>
            <h3>
              Add organization phone number
            </h3>
          </div>
          <Plus size={18} />
        </div>

        <div className="form-grid">
          <label className="form-field">
            <span>Provider</span>
            <select
              value={provider}
              onChange={(event) =>
                setProvider(
                  event.target.value as typeof provider,
                )
              }
            >
              <option value="twilio">
                Twilio
              </option>
              <option value="telnyx">
                Telnyx
              </option>
              <option value="plivo">
                Plivo
              </option>
              <option value="sip">
                SIP
              </option>
            </select>
          </label>

          <label className="form-field">
            <span>Provider resource ID</span>
            <input
              value={providerResourceId}
              onChange={(event) =>
                setProviderResourceId(
                  event.target.value,
                )
              }
              required
            />
          </label>

          <label className="form-field">
            <span>Phone number</span>
            <input
              value={phoneNumber}
              onChange={(event) =>
                setPhoneNumber(
                  event.target.value,
                )
              }
              placeholder="+92..."
              required
            />
          </label>

          <label className="form-field">
            <span>Display name</span>
            <input
              value={displayName}
              onChange={(event) =>
                setDisplayName(
                  event.target.value,
                )
              }
            />
          </label>
        </div>

        <button
          className="primary-button"
          type="submit"
          disabled={working}
        >
          {working ? (
            <Loader2
              className="spin"
              size={15}
            />
          ) : (
            <Plus size={15} />
          )}
          Connect number
        </button>
      </form>

      <section className="agents-list">
        {numbers.length === 0 ? (
          <div className="panel feature-placeholder">
            <Phone size={20} />
            <h3>No phone numbers connected</h3>
            <p>
              Connect an organization phone
              number above.
            </p>
          </div>
        ) : (
          numbers.map((item) => {
            const id =
              text(item.id, "");

            const assigned =
              Boolean(
                item.assignedDeploymentId ??
                  item.deploymentId ??
                  item.assigned_deployment_id,
              );

            return (
              <article
                className="panel"
                key={id}
              >
                <div className="panel-header">
                  <div>
                    <span className="panel-kicker">
                      {text(
                        item.provider,
                        "telephony",
                      )}
                    </span>

                    <h3>
                      {text(
                        item.phoneNumber,
                        "Phone number",
                      )}
                    </h3>
                  </div>

                  <span
                    className={`status-badge ${
                      assigned
                        ? "active"
                        : "draft"
                    }`}
                  >
                    <span />
                    {assigned
                      ? "Assigned"
                      : "Available"}
                  </span>
                </div>

                <div className="agent-card-meta">
                  <span>
                    Resource{" "}
                    {text(
                      item.providerResourceId,
                    )}
                  </span>

                  <span>
                    {text(
                      item.displayName,
                    )}
                  </span>
                </div>

                <div className="form-actions">
                  <button
                    className="primary-button"
                    type="button"
                    disabled={working}
                    onClick={() =>
                      void assign(item)
                    }
                  >
                    <Phone size={15} />
                    Assign to deployment
                  </button>

                  {assigned && (
                    <button
                      className="secondary-button"
                      type="button"
                      disabled={working}
                      onClick={() =>
                        void unassign(item)
                      }
                    >
                      <Unplug size={15} />
                      Unassign
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
