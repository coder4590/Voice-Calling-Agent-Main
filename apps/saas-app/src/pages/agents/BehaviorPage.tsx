import { Loader2, Save, CheckCircle2 } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import { useState } from "react";
import { updateAgent } from "@/api/agents";
import type { Agent } from "@/types/agent";

type Context = { agent: Agent; setAgent: (agent: Agent) => void };

function readString(config: Record<string, unknown>, key: string): string {
  const value = config[key];
  return typeof value === "string" ? value : "";
}

export function BehaviorPage() {
  const { agent, setAgent } = useOutletContext<Context>();
  const [instructions, setInstructions] = useState(readString(agent.configuration, "instructions"));
  const [greeting, setGreeting] = useState(readString(agent.configuration, "greeting"));
  const [fallback, setFallback] = useState(readString(agent.configuration, "fallback"));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setSaved(false);
    setError(null);

    try {
      const configuration = {
        ...agent.configuration,
        instructions,
        greeting,
        fallback,
      };
      const updated = await updateAgent(agent.id, { configuration });
      setAgent(updated);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save behavior.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page">
      <section className="page-header compact">
        <div>
          <p className="eyebrow">Agent workspace / Behavior</p>
          <h2>Behavior</h2>
          <p className="page-description">Define the behavior stored in the agent configuration and validated by the control plane.</p>
        </div>
        <button className="primary-button" type="button" onClick={save} disabled={saving}>
          {saving ? <><Loader2 className="spin" size={15} /> Saving</> : <><Save size={15} /> Save changes</>}
        </button>
      </section>

      {saved && <div className="success-banner"><CheckCircle2 size={16} /> Saved successfully.</div>}
      {error && <div className="form-error">{error}</div>}

      <section className="panel behavior-form">
        <label className="form-field">
          <span>System instructions</span>
          <textarea value={instructions} onChange={(event) => setInstructions(event.target.value)} placeholder="Tell the agent how it should behave..." rows={12} />
        </label>
        <label className="form-field">
          <span>Greeting</span>
          <textarea value={greeting} onChange={(event) => setGreeting(event.target.value)} placeholder="How should the agent greet the caller?" rows={4} />
        </label>
        <label className="form-field">
          <span>Fallback behavior</span>
          <textarea value={fallback} onChange={(event) => setFallback(event.target.value)} placeholder="What should happen when the agent cannot confidently answer?" rows={4} />
        </label>
      </section>
    </div>
  );
}
