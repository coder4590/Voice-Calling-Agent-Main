
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Rocket,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useOutletContext, useParams } from "react-router-dom";

import {
  createDeployment,
  deployDeployment,
  listAgentDeployments,
  rollbackDeployment,
  undeployDeployment,
  type Deployment,
} from "@/api/deployments";
import { listAgentRevisions } from "@/api/agents";
import type {
  Agent,
  AgentIdeState,
  AgentRevision,
} from "@/types/agent";

type Context = {
  agent: Agent;
  ideState: AgentIdeState | null;
};

function text(
  value: unknown,
  fallback = "—",
): string {
  return typeof value === "string" && value
    ? value
    : fallback;
}

function statusClass(value: string) {
  if (
    ["active", "deployed", "running", "ready"].includes(
      value.toLowerCase(),
    )
  ) {
    return "active";
  }

  if (
    ["failed", "error", "stopped"].includes(
      value.toLowerCase(),
    )
  ) {
    return "paused";
  }

  return "draft";
}

export function DeploymentsPage() {
  const { agentId } = useParams();
  const { agent, ideState } =
    useOutletContext<Context>();

  const [deployments, setDeployments] =
    useState<Deployment[]>([]);
  const [revisions, setRevisions] =
    useState<AgentRevision[]>([]);

  const [environment, setEnvironment] =
    useState("production");
  const [provider, setProvider] =
    useState("default");

  const creatingRef = useRef(false);

  const selectedRevisionId =
    revisions[0]?.id ?? "";

  const currentRevision =
    revisions[0] ?? null;

  const currentRevisionPassed =
    ideState?.testing.status === "passed" &&
    ideState.testing.revisionId ===
      currentRevision?.id;

  const deploymentLocked =
    !currentRevision ||
    !currentRevisionPassed;

  const deploymentLockReason =
    !currentRevision
      ? "No current Agent revision is available."
      : !currentRevisionPassed
        ? ideState?.testing.status === "stale"
          ? "The Agent changed after the last successful test. Test the current revision again."
          : "This revision has not passed testing yet. Complete testing before deployment."
        : null;

  const existingDeploymentForSelection =
    deployments.find(
      (deployment) =>
        deployment.revisionId ===
          selectedRevisionId &&
        deployment.environment ===
          environment &&
        deployment.provider ===
          provider,
    );

  const [loading, setLoading] =
    useState(true);
  const [working, setWorking] =
    useState<string | null>(null);
  const [error, setError] =
    useState<string | null>(null);
  const [notice, setNotice] =
    useState<string | null>(null);

  const [deployConfirmation, setDeployConfirmation] =
    useState<Deployment | null>(null);

  async function load() {
    if (!agentId) return;

    setLoading(true);
    setError(null);

    try {
      const [
        deploymentRows,
        revisionRows,
      ] = await Promise.all([
        listAgentDeployments(agentId),
        listAgentRevisions(agentId),
      ]);

      setDeployments(deploymentRows);
      setRevisions(revisionRows);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Failed to load deployments.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [agentId]);

  async function create() {
    if (!agentId || !revisions[0]) {
      setError(
        "A valid agent revision is required before creating a deployment.",
      );
      return;
    }

    if (creatingRef.current) {
      return;
    }

    if (existingDeploymentForSelection) {
      setNotice(
        "A deployment already exists for this revision, environment, and provider.",
      );
      return;
    }

    creatingRef.current = true;
    setWorking("create");
    setError(null);
    setNotice(null);

    try {
      const deployment =
        await createDeployment({
          agentId,
          revisionId: revisions[0].id,
          environment,
          provider,
        });

      setDeployments((current) => [
        deployment,
        ...current,
      ]);

      setNotice(
        "Deployment created. Validate it before promoting it to production.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Failed to create deployment.",
      );
    } finally {
      creatingRef.current = false;
      setWorking(null);
    }
  }

  async function deploy(
    deploymentId: string,
  ) {
    const deployment =
      deployments.find(
        (item) => item.id === deploymentId,
      );

    if (!deployment) {
      setError("Deployment no longer exists.");
      return;
    }

    if (
      !currentRevision ||
      deployment.revisionId !== currentRevision.id
    ) {
      setError(
        "This deployment does not belong to the current Agent revision.",
      );
      return;
    }

    if (!currentRevisionPassed) {
      setError(
        "The current Agent revision must pass testing before deployment.",
      );
      return;
    }

    setWorking(deploymentId);
    setError(null);
    setNotice(null);

    try {
      const updated =
        await deployDeployment(
          deploymentId,
        );

      setDeployments((current) =>
        current.map((item) =>
          item.id === updated.id
            ? updated
            : item,
        ),
      );

      setNotice(
        "Deployment promoted successfully.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Deployment failed.",
      );
    } finally {
      setWorking(null);
    }
  }

  async function undeploy(
    deploymentId: string,
  ) {
    setWorking(deploymentId);
    setError(null);
    setNotice(null);

    try {
      const updated =
        await undeployDeployment(
          deploymentId,
        );

      setDeployments((current) =>
        current.map((item) =>
          item.id === updated.id
            ? updated
            : item,
        ),
      );

      setNotice(
        "Deployment removed from runtime.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Undeploy failed.",
      );
    } finally {
      setWorking(null);
    }
  }

  async function rollback(
    deployment: Deployment,
  ) {
    const deploymentId =
      text(deployment.id, "");

    if (!deploymentId) return;

    const targetRevision =
      revisions.find(
        (revision) =>
          revision.id !==
          deployment.revisionId,
      );

    if (!targetRevision) {
      setError(
        "No alternate revision is available for rollback.",
      );
      return;
    }

    setWorking(deploymentId);
    setError(null);
    setNotice(null);

    try {
      const updated =
        await rollbackDeployment(
          deploymentId,
          targetRevision.id,
        );

      setDeployments((current) =>
        current.map((item) =>
          item.id === updated.id
            ? updated
            : item,
        ),
      );

      setNotice(
        `Rolled back to revision ${targetRevision.revisionNumber}.`,
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Rollback failed.",
      );
    } finally {
      setWorking(null);
    }
  }

  if (loading) {
    return (
      <div className="workspace-loading">
        <Loader2 className="spin" size={22} />
        Loading deployments...
      </div>
    );
  }

  return (
    <div className="page">
      <section className="page-header compact">
        <div>
          <p className="eyebrow">
            Agent workspace / Deployments
          </p>
          <h2>Deployments</h2>
          <p className="page-description">
            Promote validated agent revisions into
            runtime environments with explicit
            lifecycle controls.
          </p>
        </div>
      </section>

      {error && (
        <div className="form-error">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      {notice && (
        <div className="success-banner">
          <CheckCircle2 size={16} />
          {notice}
        </div>
      )}

      <section
        className={`deployment-preflight panel ${
          deploymentLocked ? "locked" : "ready"
        }`}
      >
        <div className="deployment-preflight-icon">
          {deploymentLocked ? (
            <ShieldAlert size={20} />
          ) : (
            <CheckCircle2 size={20} />
          )}
        </div>

        <div className="deployment-preflight-content">
          <span className="panel-kicker">
            Deployment preflight
          </span>

          <h3>
            {deploymentLocked
              ? "Deployment is locked"
              : "Revision is ready for deployment"}
          </h3>

          <p>
            {deploymentLockReason ??
              `Revision ${currentRevision?.revisionNumber} has passed testing and can be promoted.`}
          </p>

          <div className="deployment-preflight-meta">
            <span>
              Current revision{" "}
              <strong>
                {currentRevision
                  ? `Revision ${currentRevision.revisionNumber}`
                  : "—"}
              </strong>
            </span>

            <span>
              Testing{" "}
              <strong>
                {currentRevisionPassed
                  ? "Passed"
                  : "Required"}
              </strong>
            </span>

            <span>
              Environment{" "}
              <strong>
                {environment}
              </strong>
            </span>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">
              New deployment
            </span>
            <h3>{agent.name}</h3>
          </div>
          <Rocket size={18} />
        </div>

        <div className="form-grid">
          <label className="form-field">
            <span>Revision</span>
            <select
              value={
                revisions[0]?.id ?? ""
              }
              disabled
            >
              <option value="">
                {revisions.length
                  ? `Revision ${revisions[0].revisionNumber}`
                  : "No revision available"}
              </option>
            </select>
          </label>

          <label className="form-field">
            <span>Environment</span>
            <select
              value={environment}
              onChange={(event) =>
                setEnvironment(
                  event.target.value,
                )
              }
            >
              <option value="production">
                Production
              </option>
              <option value="staging">
                Staging
              </option>
            </select>
          </label>

          <label className="form-field">
            <span>Runtime provider</span>
            <input
              value={provider}
              onChange={(event) =>
                setProvider(
                  event.target.value,
                )
              }
              placeholder="Registered provider key"
            />
          </label>
        </div>

        <button
          className="primary-button"
          type="button"
          onClick={create}
          disabled={
            working !== null ||
            deploymentLocked ||
            !revisions.length ||
            Boolean(existingDeploymentForSelection)
          }
        >
          {working === "create" ? (
            <Loader2
              className="spin"
              size={15}
            />
          ) : (
            <Rocket size={15} />
          )}

          {existingDeploymentForSelection
            ? "Deployment already created"
            : "Create deployment"}
        </button>
      </section>

      <section className="agents-list">
        {deployments.length === 0 ? (
          <div className="panel feature-placeholder">
            <ShieldAlert size={20} />
            <h3>No deployments yet</h3>
            <p>
              Create a deployment from the
              current agent revision.
            </p>
          </div>
        ) : (
          deployments.map((deployment) => {
            const deploymentId =
              text(
                deployment.id,
                "",
              );
            const status =
              text(
                deployment.status,
                "unknown",
              );

            return (
              <article
                className="panel"
                key={deploymentId}
              >
                <div className="panel-header">
                  <div>
                    <span className="panel-kicker">
                      Deployment
                    </span>
                    <h3>
                      {text(
                        deployment.environment,
                        "Environment",
                      )}
                    </h3>
                  </div>

                  <span
                    className={`status-badge ${statusClass(status)}`}
                  >
                    <span />
                    {status}
                  </span>
                </div>

                <div className="agent-card-meta">
                  <span>
                    Revision{" "}
                    {String(
                      deployment.revisionId ??
                        "—",
                    ).slice(0, 8)}
                  </span>

                  <span>
                    Provider{" "}
                    {text(
                      deployment.provider,
                    )}
                  </span>
                </div>

                <div className="form-actions">
                  <button
                    className="primary-button"
                    type="button"
                    disabled={
                      working !== null ||
                      deploymentLocked ||
                      deployment.revisionId !==
                        currentRevision?.id
                    }
                    onClick={() =>
                      setDeployConfirmation(
                        deployment,
                      )
                    }
                  >
                    {working ===
                    deploymentId ? (
                      <Loader2
                        className="spin"
                        size={15}
                      />
                    ) : (
                      <Rocket size={15} />
                    )}
                    {deploymentLocked
                      ? "Testing required"
                      : deployment.revisionId !==
                          currentRevision?.id
                        ? "Revision is stale"
                        : "Deploy"}
                  </button>

                  <button
                    className="secondary-button"
                    type="button"
                    disabled={
                      working !== null
                    }
                    onClick={() =>
                      void undeploy(
                        deploymentId,
                      )
                    }
                  >
                    Undeploy
                  </button>

                  <button
                    className="secondary-button"
                    type="button"
                    disabled={
                      working !== null
                    }
                    onClick={() =>
                      void rollback(
                        deployment,
                      )
                    }
                  >
                    <RotateCcw
                      size={15}
                    />
                    Rollback
                  </button>
                </div>
              </article>
            );
          })
        )}
      </section>

      {deployConfirmation && (
        <div
          className="agent-ide-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setDeployConfirmation(null);
            }
          }}
        >
          <div
            className="agent-ide-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="deployment-confirmation-title"
          >
            <div className="agent-ide-modal-icon">
              <Rocket size={21} />
            </div>

            <div className="agent-ide-modal-content">
              <span className="panel-kicker">
                Production deployment
              </span>

              <h2 id="deployment-confirmation-title">
                Deploy this revision?
              </h2>

              <p>
                This will promote the exact validated Agent
                revision into the selected runtime environment.
              </p>

              <div className="agent-ide-confirmation-details">
                <div>
                  <span>Agent</span>
                  <strong>{agent.name}</strong>
                </div>

                <div>
                  <span>Revision</span>
                  <strong>
                    {currentRevision?.revisionNumber ?? "—"}
                  </strong>
                </div>

                <div>
                  <span>Environment</span>
                  <strong>
                    {deployConfirmation.environment}
                  </strong>
                </div>
              </div>

              <div className="agent-ide-modal-warning">
                <ShieldAlert size={16} />
                <span>
                  Only the currently tested revision can be
                  promoted to production.
                </span>
              </div>

              <div className="agent-ide-modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() =>
                    setDeployConfirmation(null)
                  }
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="primary-button"
                  disabled={
                    working !== null ||
                    deploymentLocked ||
                    deployConfirmation.revisionId !==
                      currentRevision?.id
                  }
                  onClick={() => {
                    const id =
                      deployConfirmation.id;

                    setDeployConfirmation(null);
                    void deploy(id);
                  }}
                >
                  <Rocket size={15} />
                  Deploy Revision{" "}
                  {currentRevision?.revisionNumber ?? ""}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
