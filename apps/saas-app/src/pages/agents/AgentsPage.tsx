import { Bot, ChevronRight, Loader2, Plus, Search, AlertCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ApiError } from "@/api/client";
import { listAgents } from "@/api/agents";
import type { Agent } from "@/types/agent";

export function AgentsPage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listAgents()
      .then((items) => {
        if (!cancelled) setAgents(items);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          err instanceof ApiError && err.status === 401
            ? "You are not authenticated. Sign in before loading agents."
            : err instanceof Error
              ? err.message
              : "Failed to load agents.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return agents;
    return agents.filter((agent) =>
      [agent.name, agent.description ?? "", agent.agentTypeKey]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [agents, query]);

  return (
    <div className="page">
      <section className="page-header">
        <div>
          <p className="eyebrow">Workspace / Agents</p>
          <h1>Your agents</h1>
          <p className="page-description">
            Build, test, deploy, and operate your voice AI agents.
          </p>
        </div>
        <Link className="primary-button" to="/app/agents/new">
          <Plus size={17} /> Create agent
        </Link>
      </section>

      <section className="agents-toolbar">
        <label className="search-field">
          <Search size={16} />
          <input
            aria-label="Search agents"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search agents..."
          />
        </label>
      </section>

      {loading ? (
        <section className="panel feature-placeholder">
          <Loader2 className="spin" size={22} />
          <h3>Loading agents</h3>
          <p>Fetching the agents for this organization.</p>
        </section>
      ) : error ? (
        <section className="panel feature-placeholder error-state">
          <AlertCircle size={22} />
          <h3>Could not load agents</h3>
          <p>{error}</p>
        </section>
      ) : filtered.length === 0 ? (
        <section className="panel feature-placeholder">
          <Bot size={22} />
          <h3>{agents.length ? "No matching agents" : "No agents yet"}</h3>
          <p>
            {agents.length
              ? "Try another search."
              : "Create your first production agent to begin configuring it."}
          </p>
        </section>
      ) : (
        <section className="agents-list">
          {filtered.map((agent) => (
            <Link className="agent-card" key={agent.id} to={`/app/agents/${agent.id}`}>
              <div className="agent-card-icon"><Bot size={21} /></div>
              <div className="agent-card-main">
                <div className="agent-card-title">
                  <h2>{agent.name}</h2>
                  <span className={`status-badge ${agent.status}`}>
                    <span /> {agent.status}
                  </span>
                </div>
                <p>{agent.description || "No description provided."}</p>
                <div className="agent-card-meta">
                  <span>{agent.agentTypeKey}:v{agent.agentTypeVersion}</span>
                  <span>Updated {new Date(agent.updatedAt).toLocaleString()}</span>
                </div>
              </div>
              <ChevronRight className="agent-card-arrow" size={18} />
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
