import {
  Activity,
  ArrowRight,
  Bot,
  Brain,
  CheckCircle2,
  Lock,
  Mic2,
  Phone,
  Play,
  Rocket,
  Wrench,
  XCircle,
} from "lucide-react";
import {
  useNavigate,
  useOutletContext,
} from "react-router-dom";
import type {
  Agent,
  AgentIdeState,
} from "@/types/agent";

type Context = {
  agent: Agent;
  ideState: AgentIdeState | null;
};

const icons = {
  behavior: Brain,
  voice: Mic2,
  knowledge: Bot,
  tools: Wrench,
  channels: Phone,
  testing: Play,
  deployment: Rocket,
} as const;

export function AgentOverviewPage() {
  const { agent, ideState } =
    useOutletContext<Context>();

  const navigate = useNavigate();

  if (!ideState) {
    return (
      <div className="page agent-overview-page">
        <section className="workspace-status panel">
          <div className="status-orb">
            <Activity size={22} />
          </div>
          <div>
            <span className="panel-kicker">
              Agent Builder
            </span>
            <h3>Loading Agent state...</h3>
            <p>
              Loading the current configuration,
              revision, testing, and deployment state.
            </p>
          </div>
        </section>
      </div>
    );
  }

  const {
    steps,
    nextAction,
    revision,
    testing,
    deployment,
  } = ideState;

  const actionRequired = steps.filter(
    (step) => step.state === "action_required",
  );

  const currentStep = steps.find(
    (step) => step.key === nextAction.key,
  );

  const navigateToStep = (
    route: string,
  ) => {
    navigate(
      `/app/agents/${agent.id}/${route}`,
    );
  };

  const lifecycleLabel =
    testing.status === "stale"
      ? "Retest required"
      : deployment.status === "stale"
        ? "Deployment stale"
        : testing.status === "passed"
          ? deployment.status === "live"
            ? "Live"
            : "Ready to deploy"
          : ideState.readiness.ready
            ? "Ready to test"
            : "Build incomplete";

  const lifecycleClass =
    deployment.status === "live"
      ? "active"
      : testing.status === "stale" ||
          deployment.status === "stale"
        ? "warning"
        : ideState.readiness.ready
          ? "ready"
          : "draft";

  return (
    <div className="page agent-overview-page">
      <section className="page-header compact">
        <div>
          <p className="eyebrow">
            Agent Builder
          </p>

          <h2>{agent.name}</h2>

          <p className="page-description">
            Build your Agent in order. Complete the
            required configuration, validate the current
            revision, test it, and then deploy it.
          </p>
        </div>
      </section>

      <section
        className={`workspace-status panel ${
          ideState.readiness.ready
            ? "ready"
            : "not-ready"
        }`}
      >
        <div className="status-orb">
          {ideState.readiness.ready ? (
            <CheckCircle2 size={22} />
          ) : (
            <XCircle size={22} />
          )}
        </div>

        <div>
          <span className="panel-kicker">
            Current state
          </span>

          <h3>{lifecycleLabel}</h3>

          <p>
            {nextAction.reason}
          </p>
        </div>

        <span
          className={`status-badge ${lifecycleClass}`}
        >
          <span />
          {lifecycleLabel}
        </span>
      </section>

      {actionRequired.length > 0 ? (
        <section className="readiness-issues panel">
          <div className="panel-kicker">
            Actions required
          </div>

          {actionRequired.map((step) => (
            <button
              key={step.key}
              type="button"
              className="readiness-issue"
              onClick={() =>
                navigateToStep(step.route)
              }
            >
              <XCircle size={15} />

              <span>
                <strong>{step.label}</strong>
                <small>
                  {step.reason ||
                    step.description}
                </small>
              </span>

              <ArrowRight size={15} />
            </button>
          ))}
        </section>
      ) : null}

      <section className="agent-builder-section">
        <div className="section-heading">
          <div>
            <span className="panel-kicker">
              Build sequence
            </span>

            <h3>
              Configure your Agent
            </h3>
          </div>
        </div>

        <div className="agent-config-grid">
          {steps.map((step, index) => {
            const Icon =
              icons[step.key];

            const complete =
              step.state === "complete";

            const locked =
              step.state === "locked";

            const action =
              step.state ===
              "action_required";

            return (
              <button
                key={step.key}
                type="button"
                className={`config-card config-card-button agent-lifecycle-card ${step.state}`}
                onClick={() =>
                  navigateToStep(
                    step.route,
                  )
                }
              >
                <div className="config-card-icon">
                  {complete ? (
                    <CheckCircle2
                      size={19}
                    />
                  ) : locked ? (
                    <Lock size={18} />
                  ) : (
                    <Icon size={19} />
                  )}
                </div>

                <div className="agent-step-number">
                  Step {index + 1}
                </div>

                <h3>{step.label}</h3>

                <p>
                  {step.reason ||
                    step.description}
                </p>

                <span>
                  {complete
                    ? "Complete"
                    : locked
                      ? "Locked"
                      : action
                        ? "Action required"
                        : "Open"}{" "}
                  →
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="agent-next-action panel">
        <div>
          <span className="panel-kicker">
            Next action
          </span>

          <h3>
            {nextAction.label}
          </h3>

          <p>
            {currentStep?.reason ||
              currentStep?.description ||
              nextAction.reason}
          </p>
        </div>

        <button
          type="button"
          className="primary-button"
          onClick={() =>
            navigateToStep(
              nextAction.route,
            )
          }
        >
          {nextAction.key === "testing" ? (
            <>
              <Play size={15} />
              Test Agent
            </>
          ) : nextAction.key ===
            "deployment" ? (
            <>
              <Rocket size={15} />
              Deploy Agent
            </>
          ) : (
            <>
              Continue setup
              <ArrowRight size={15} />
            </>
          )}
        </button>
      </section>

      <section className="workspace-metrics">
        <article className="metric-card">
          <Activity size={17} />
          <span>Status</span>
          <strong>
            {agent.status}
          </strong>
          <small>
            Agent lifecycle state
          </small>
        </article>

        <article className="metric-card">
          <Rocket size={17} />
          <span>Current revision</span>
          <strong>
            {revision.number
              ? `Revision ${revision.number}`
              : "No revision"}
          </strong>
          <small>
            Immutable configuration snapshot
          </small>
        </article>

        <article className="metric-card">
          <Play size={17} />
          <span>Testing</span>
          <strong>
            {testing.status
              .replace("_", " ")}
          </strong>
          <small>
            Test state for the current revision
          </small>
        </article>

        <article className="metric-card">
          <Rocket size={17} />
          <span>Deployment</span>
          <strong>
            {deployment.status
              .replace("_", " ")}
          </strong>
          <small>
            Production deployment state
          </small>
        </article>
      </section>
    </div>
  );
}
