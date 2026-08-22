import { Activity, Bot, Brain, CheckCircle2, Mic2, Phone, Rocket, Wrench, XCircle } from "lucide-react";
import { useOutletContext, useNavigate } from "react-router-dom";
import type { Agent, AgentReadiness } from "@/types/agent";

type Context = { agent: Agent; readiness: AgentReadiness | null };

const cards = [
  ["Behavior", "Define how your agent thinks, responds, and handles conversations.", Brain, "behavior"],
  ["Voice & Language", "Choose language, dialect, voice, speed, and speaking style.", Mic2, "voice"],
  ["Knowledge", "Connect the knowledge your agent can use during calls.", Bot, "knowledge"],
  ["Tools", "Give your agent capabilities and external integrations.", Wrench, "tools"],
  ["Phone Numbers", "Connect inbound and outbound telephony.", Phone, "phone-numbers"],
  ["Deployments", "Review readiness and promote a revision to production.", Rocket, "deployments"],
] as const;

export function AgentOverviewPage() {
  const { agent, readiness } = useOutletContext<Context>();
  const navigate = useNavigate();

  return (
    <div className="page agent-overview-page">
      <section className="page-header compact">
        <div>
          <p className="eyebrow">Agent workspace</p>
          <h2>{agent.name}</h2>
          <p className="page-description">
            {agent.description || "Configure this agent, test it, and deploy it when ready."}
          </p>
        </div>
      </section>

      <section className={`workspace-status panel ${readiness?.ready ? "ready" : "not-ready"}`}>
        <div className="status-orb">
          {readiness?.ready ? <CheckCircle2 size={22} /> : <XCircle size={22} />}
        </div>
        <div>
          <span className="panel-kicker">Readiness</span>
          <h3>{readiness?.ready ? "Agent is ready" : "Agent needs configuration"}</h3>
          <p>
            {readiness?.ready
              ? "The backend reports this agent as ready for the next deployment step."
              : readiness?.issues[0]?.message || "Complete the required configuration."}
          </p>
        </div>
        <span className={`status-badge ${readiness?.ready ? "active" : "draft"}`}>
          <span /> {readiness?.ready ? "Ready" : "Not ready"}
        </span>
      </section>

      {!readiness?.ready && readiness?.issues.length ? (
        <section className="readiness-issues panel">
          {readiness.issues.map((issue) => (
            <div key={issue.code}><XCircle size={15} /><span>{issue.message}</span></div>
          ))}
        </section>
      ) : null}

      <section className="agent-config-grid">
        {cards.map(([title, description, Icon, route]) => (
          <button className="config-card config-card-button" key={title} type="button" onClick={() => navigate(`/app/agents/${agent.id}/${route}`)}>
            <div className="config-card-icon"><Icon size={19} /></div>
            <h3>{title}</h3>
            <p>{description}</p>
            <span>Configure →</span>
          </button>
        ))}
      </section>

      <section className="workspace-metrics">
        <article className="metric-card"><Activity size={17} /><span>Status</span><strong>{agent.status}</strong><small>Current agent lifecycle state</small></article>
        <article className="metric-card"><Rocket size={17} /><span>Type</span><strong>{agent.agentTypeKey}:v{agent.agentTypeVersion}</strong><small>Registered agent type</small></article>
      </section>
    </div>
  );
}
