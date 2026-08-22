import {
  CheckCircle2,
  Headphones,
  Loader2,
  Mic2,
  Plus,
  Play,
  Radio,
  Save,
  Sparkles,
  Volume2,
} from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { useOutletContext, useParams } from "react-router-dom";
import {
  createVoicePreview,
  createVoiceProfile,
  listVoiceProfiles,
  type VoiceProfile,
} from "@/api/voice-profiles";
import { listAgentRevisions } from "@/api/agents";
import type { Agent, AgentRevision } from "@/types/agent";

type Context = {
  agent: Agent;
  readiness: unknown;
};

const languageOptions = [
  ["English", "en"],
  ["Urdu", "ur"],
  ["Roman Urdu", "ur-roman"],
  ["Arabic", "ar"],
] as const;

export function VoiceLanguagePage() {
  const { agentId } = useParams();
  const { agent } = useOutletContext<Context>();
  const [profiles, setProfiles] = useState<VoiceProfile[]>([]);
  const [revisions, setRevisions] = useState<AgentRevision[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [name, setName] = useState(`${agent.name} Voice`);
  const [language, setLanguage] = useState("en");
  const [dialect, setDialect] = useState("");
  const [voice, setVoice] = useState("default");
  const [style, setStyle] = useState("natural");
  const [speed, setSpeed] = useState("1");
  const [provider, setProvider] = useState("default");

  useEffect(() => {
    if (!agentId) return;

    let cancelled = false;
    setLoading(true);
    setError(null);

    Promise.all([
      listVoiceProfiles(agentId),
      listAgentRevisions(agentId),
    ])
      .then(([voiceProfiles, agentRevisions]) => {
        if (cancelled) return;
        setProfiles(voiceProfiles);
        setRevisions(agentRevisions);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load voice data.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [agentId]);

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (!agentId) return;

    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const created = await createVoiceProfile(agentId, {
        name,
        language,
        dialect: dialect.trim() || null,
        voice,
        style: style.trim() || null,
        speed: Number(speed),
      });

      setProfiles((current) => [created, ...current]);
      setNotice(`Voice profile "${created.name}" created.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create voice profile.");
    } finally {
      setSaving(false);
    }
  }

  async function previewVoice() {
    if (!agentId) return;

    const revision = revisions[0];
    if (!revision) {
      setError("This agent has no revision yet. Save a valid agent configuration before previewing its voice.");
      return;
    }

    setPreviewing(true);
    setError(null);
    setNotice(null);

    try {
      const execution = await createVoicePreview(
        agentId,
        revision.id,
        provider.trim(),
      );
      const status =
        typeof execution.status === "string" ? execution.status : "created";
      setNotice(`Voice preview ${status}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create voice preview.");
    } finally {
      setPreviewing(false);
    }
  }

  return (
    <div className="page voice-language-page">
      <section className="page-header compact">
        <div>
          <p className="eyebrow">Agent workspace / Voice & Language</p>
          <h2>Voice & Language</h2>
          <p className="page-description">
            Configure organization-level voice profiles and preview the current agent revision through the runtime voice-preview contract.
          </p>
        </div>
        <button className="secondary-button" type="button" onClick={previewVoice} disabled={previewing || loading}>
          {previewing ? <Loader2 className="spin" size={15} /> : <Play size={15} />}
          {previewing ? "Previewing..." : "Preview current revision"}
        </button>
      </section>

      {error && <div className="form-error">{error}</div>}
      {notice && (
        <div className="success-banner">
          <CheckCircle2 size={16} /> {notice}
        </div>
      )}

      <section className="voice-ide-grid">
        <form className="panel voice-editor-panel" onSubmit={saveProfile}>
          <div className="panel-header">
            <div>
              <span className="panel-kicker">Voice Profile</span>
              <h2>Create a reusable voice</h2>
            </div>
            <Mic2 size={18} />
          </div>

          <div className="voice-editor-body">
            <label className="form-field">
              <span>Profile name</span>
              <input value={name} onChange={(event) => setName(event.target.value)} required />
            </label>

            <div className="voice-form-two">
              <label className="form-field">
                <span>Language</span>
                <select value={language} onChange={(event) => setLanguage(event.target.value)}>
                  {languageOptions.map(([label, value]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>

              <label className="form-field">
                <span>Dialect</span>
                <input value={dialect} onChange={(event) => setDialect(event.target.value)} placeholder="e.g. PK" />
              </label>
            </div>

            <div className="voice-form-two">
              <label className="form-field">
                <span>Voice</span>
                <input value={voice} onChange={(event) => setVoice(event.target.value)} placeholder="Provider voice key" required />
              </label>

              <label className="form-field">
                <span>Style</span>
                <input value={style} onChange={(event) => setStyle(event.target.value)} placeholder="e.g. natural, friendly" />
              </label>
            </div>

            <label className="form-field">
              <span>Speaking speed <strong className="range-value">{Number(speed).toFixed(2)}×</strong></span>
              <input
                className="voice-range"
                type="range"
                min="0.25"
                max="2"
                step="0.05"
                value={speed}
                onChange={(event) => setSpeed(event.target.value)}
              />
            </label>

            <label className="form-field">
              <span>Preview provider</span>
              <input value={provider} onChange={(event) => setProvider(event.target.value)} placeholder="Runtime provider key" required />
            </label>

            <button className="primary-button" type="submit" disabled={saving}>
              {saving ? <Loader2 className="spin" size={15} /> : <Save size={15} />}
              {saving ? "Creating profile..." : "Create voice profile"}
            </button>
          </div>
        </form>

        <section className="panel voice-profiles-panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">Organization Voice Library</span>
              <h2>Voice profiles</h2>
            </div>
            <Radio size={18} />
          </div>

          {loading ? (
            <div className="empty-state"><Loader2 className="spin" size={20} /><h3>Loading voice profiles</h3></div>
          ) : profiles.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon"><Volume2 size={20} /></div>
              <h3>No voice profiles yet</h3>
              <p>Create a reusable profile using the editor.</p>
            </div>
          ) : (
            <div className="voice-profile-list">
              {profiles.map((profile) => (
                <article className="voice-profile-card" key={profile.id}>
                  <div className="voice-profile-icon"><Volume2 size={17} /></div>
                  <div>
                    <h3>{profile.name}</h3>
                    <p>{profile.language}{profile.dialect ? ` · ${profile.dialect}` : ""} · {profile.voice}</p>
                    <small>{profile.style || "Default style"} · {profile.speed.toFixed(2)}× speed</small>
                  </div>
                  <Sparkles size={15} />
                </article>
              ))}
            </div>
          )}
        </section>
      </section>

      <section className="panel voice-runtime-card">
        <div className="voice-runtime-icon"><Headphones size={19} /></div>
        <div>
          <span className="panel-kicker">Runtime preview</span>
          <h3>Current revision: {revisions[0]?.revisionNumber ?? "—"}</h3>
          <p>
            Voice previews are generated from the agent revision through the existing runtime-preview endpoint; the UI does not bypass the control plane.
          </p>
        </div>
      </section>
    </div>
  );
}
