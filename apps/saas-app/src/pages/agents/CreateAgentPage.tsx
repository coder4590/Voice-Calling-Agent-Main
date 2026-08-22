import { ArrowLeft, ArrowRight, Bot, Loader2, Sparkles, AlertCircle } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createAgent } from "@/api/agents";

export function CreateAgentPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("voice");
  const [version, setVersion] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate() {
    if (!name.trim()) {
      setError("Agent name is required.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const agent = await createAgent({
        agentTypeKey: type,
        agentTypeVersion: version,
        name: name.trim(),
        description: description.trim() || undefined,
        configuration: {},
      });
      navigate(`/app/agents/${agent.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create agent.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page create-agent-page">
      <Link className="back-link" to="/app/agents">
        <ArrowLeft size={16} /> Back to agents
      </Link>

      <section className="create-agent-header">
        <div className="agent-card-icon large"><Bot size={25} /></div>
        <div>
          <p className="eyebrow">Agent Builder</p>
          <h1>Create an agent</h1>
          <p className="page-description">
            Create a real agent in the current organization.
          </p>
        </div>
      </section>

      <section className="builder-layout">
        <div className="builder-main panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">01 / Identity</span>
              <h2>Agent basics</h2>
            </div>
            <Sparkles size={18} />
          </div>

          <div className="form-grid">
            <label className="form-field">
              <span>Agent name</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Restaurant Ordering Agent"
              />
            </label>

            <label className="form-field">
              <span>Agent type key</span>
              <input
                value={type}
                onChange={(event) => setType(event.target.value)}
                placeholder="e.g. voice"
              />
            </label>

            <label className="form-field">
              <span>Agent type version</span>
              <input
                type="number"
                min={1}
                value={version}
                onChange={(event) => setVersion(Number(event.target.value))}
              />
            </label>

            <label className="form-field">
              <span>Description</span>
              <input
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What is this agent responsible for?"
              />
            </label>
          </div>

          {error && (
            <div className="form-error">
              <AlertCircle size={16} /> {error}
            </div>
          )}
        </div>

        <aside className="builder-side panel">
          <span className="panel-kicker">Create</span>
          <h3>Start the agent workspace</h3>
          <p>
            The backend validates the agent type and configuration before the
            agent is persisted.
          </p>
          <button
            className="primary-button full-width"
            type="button"
            onClick={handleCreate}
            disabled={loading}
          >
            {loading ? <><Loader2 className="spin" size={16} /> Creating...</> : <>Create agent <ArrowRight size={16} /></>}
          </button>
        </aside>
      </section>
    </div>
  );
}
