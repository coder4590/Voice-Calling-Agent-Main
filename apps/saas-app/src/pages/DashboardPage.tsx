import {
  ArrowUpRight,
  Bot,
  PhoneCall,
  Plus,
  Sparkles,
} from "lucide-react";

const metrics = [
  {
    label: "Total calls",
    value: "0",
    change: "No activity yet",
  },
  {
    label: "Active agents",
    value: "0",
    change: "Create your first agent",
  },
  {
    label: "Minutes used",
    value: "0",
    change: "This billing period",
  },
  {
    label: "Success rate",
    value: "—",
    change: "Waiting for call data",
  },
];

export function DashboardPage() {
  return (
    <div className="page">
      <section className="page-header">
        <div>
          <p className="eyebrow">Overview</p>
          <h1>Good afternoon, Farhan.</h1>
          <p className="page-description">
            Build, deploy, and operate your voice AI agents from one place.
          </p>
        </div>

        <button className="primary-button" type="button">
          <Plus size={17} />
          Create agent
        </button>
      </section>

      <section className="hero-card">
        <div className="hero-card-content">
          <div className="hero-icon">
            <Sparkles size={20} />
          </div>

          <div>
            <span className="hero-label">Get started</span>
            <h2>Build your first voice agent</h2>
            <p>
              Configure its behavior, voice, knowledge, tools, and phone
              connection from the Agent Workspace.
            </p>

            <button className="secondary-button" type="button">
              Create your first agent
              <ArrowUpRight size={15} />
            </button>
          </div>
        </div>
      </section>

      <section className="metrics-grid">
        {metrics.map((metric) => (
          <article className="metric-card" key={metric.label}>
            <span>{metric.label}</span>
            <strong>{metric.value}</strong>
            <small>{metric.change}</small>
          </article>
        ))}
      </section>

      <section className="dashboard-grid">
        <article className="panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">Agents</span>
              <h2>Your agents</h2>
            </div>

            <Bot size={18} />
          </div>

          <div className="empty-state">
            <div className="empty-icon">
              <Bot size={20} />
            </div>

            <h3>No agents yet</h3>
            <p>
              Your deployed voice agents will appear here.
            </p>

            <button className="secondary-button" type="button">
              Create agent
            </button>
          </div>
        </article>

        <article className="panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">Activity</span>
              <h2>Recent calls</h2>
            </div>

            <PhoneCall size={18} />
          </div>

          <div className="empty-state">
            <div className="empty-icon">
              <PhoneCall size={20} />
            </div>

            <h3>No calls yet</h3>
            <p>
              Call activity will appear here once an agent receives traffic.
            </p>
          </div>
        </article>
      </section>
    </div>
  );
}
