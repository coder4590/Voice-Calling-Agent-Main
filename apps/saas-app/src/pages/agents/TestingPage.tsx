import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  FileText,
  Loader2,
  Mic2,
  Play,
  Radio,
  RefreshCw,
  ShieldCheck,
  Square,
  Timer,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useOutletContext, useParams } from "react-router-dom";
import { listAgentRevisions } from "@/api/agents";
import {
  createTestExecution,
  listTestExecutions,
  type TestExecution,
} from "@/api/test-executions";
import type { Agent, AgentRevision } from "@/types/agent";

type Context = {
  agent: Agent;
};

function statusLabel(status: TestExecution["status"]): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function StatusIcon({ status }: { status: TestExecution["status"] }) {
  if (status === "completed") return <CheckCircle2 size={15} />;
  if (status === "failed") return <XCircle size={15} />;
  if (status === "running") return <Radio size={15} />;
  return <Clock3 size={15} />;
}

export function TestingPage() {
  const { agentId } = useParams();
  const { agent } = useOutletContext<Context>();

  const [revisions, setRevisions] = useState<AgentRevision[]>([]);
  const [executions, setExecutions] = useState<TestExecution[]>([]);
  const [revisionId, setRevisionId] = useState("");
  const [provider, setProvider] = useState("");
  const [metadataNote, setMetadataNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    if (!agentId) return;

    setError(null);
    try {
      const [loadedRevisions, loadedExecutions] = await Promise.all([
        listAgentRevisions(agentId),
        listTestExecutions(agentId),
      ]);

      setRevisions(loadedRevisions);
      setExecutions(loadedExecutions);

      if (!revisionId && loadedRevisions[0]) {
        setRevisionId(loadedRevisions[0].id);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load testing data.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    void load();
    // The agent workspace owns the identity; loading once when agentId changes
    // is enough for the initial test-control state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId]);

  const selectedRevision = useMemo(
    () => revisions.find((revision) => revision.id === revisionId) ?? revisions[0],
    [revisions, revisionId],
  );

  async function startTest() {
    if (!agentId || !selectedRevision) {
      setError("Select a revision before starting a test.");
      return;
    }

    if (!provider.trim()) {
      setError("Enter the runtime provider key registered for this environment.");
      return;
    }

    setStarting(true);
    setError(null);
    setNotice(null);

    try {
      const execution = await createTestExecution(
        agentId,
        selectedRevision.id,
        provider.trim(),
        {
          source: "agent_ide",
          note: metadataNote.trim() || undefined,
        },
      );

      setExecutions((current) => [
        execution,
        ...current.filter((item) => item.id !== execution.id),
      ]);

      setNotice(
        `Test execution ${execution.id.slice(0, 8)} created in ${execution.status} state.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start test.");
    } finally {
      setStarting(false);
    }
  }

  async function refresh() {
    setRefreshing(true);
    await load();
  }

  return (
    <div className="page testing-ide-page">
      <section className="page-header compact">
        <div>
          <p className="eyebrow">Agent workspace / Testing</p>
          <h2>Live Test & Playground</h2>
          <p className="page-description">
            Create a real test execution against an agent revision. The runtime
            contract is created server-side; browser audio transport is a separate
            runtime layer and is not faked here.
          </p>
        </div>
        <button className="secondary-button" type="button" onClick={refresh} disabled={refreshing}>
          {refreshing ? <Loader2 className="spin" size={15} /> : <RefreshCw size={15} />}
          Refresh
        </button>
      </section>

      {error && (
        <div className="form-error">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {notice && (
        <div className="success-banner">
          <CheckCircle2 size={16} /> {notice}
        </div>
      )}

      <section className="testing-hero panel">
        <div className="testing-hero-icon"><Mic2 size={25} /></div>
        <div>
          <span className="panel-kicker">Agent under test</span>
          <h3>{agent.name}</h3>
          <p>
            Revision {selectedRevision?.revisionNumber ?? "—"} · {agent.agentTypeKey}:v{agent.agentTypeVersion}
          </p>
        </div>
        <div className="testing-hero-state">
          <span className="status-dot" />
          {selectedRevision ? "Revision available" : "No revision available"}
        </div>
      </section>

      <section className="testing-layout">
        <div className="panel test-control-panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">01 / Test Control</span>
              <h2>Start a runtime test</h2>
            </div>
            <ShieldCheck size={18} />
          </div>

          {loading ? (
            <div className="empty-state">
              <Loader2 className="spin" size={20} />
              <h3>Loading revisions</h3>
            </div>
          ) : (
            <div className="test-control-body">
              <label className="form-field">
                <span>Revision</span>
                <select value={revisionId} onChange={(event) => setRevisionId(event.target.value)}>
                  {revisions.length === 0 && (
                    <option value="">No revisions available</option>
                  )}
                  {revisions.map((revision) => (
                    <option key={revision.id} value={revision.id}>
                      Revision {revision.revisionNumber}
                    </option>
                  ))}
                </select>
              </label>

              <label className="form-field">
                <span>Runtime provider key</span>
                <input
                  value={provider}
                  onChange={(event) => setProvider(event.target.value)}
                  placeholder="Enter registered provider key"
                />
              </label>

              <label className="form-field">
                <span>Test note <small>optional</small></span>
                <textarea
                  value={metadataNote}
                  onChange={(event) => setMetadataNote(event.target.value)}
                  rows={3}
                  placeholder="e.g. Restaurant ordering happy-path"
                />
              </label>

              <button
                className="primary-button test-start-button"
                type="button"
                onClick={startTest}
                disabled={starting || !selectedRevision}
              >
                {starting ? <Loader2 className="spin" size={16} /> : <Play size={16} />}
                {starting ? "Creating test..." : "Start test execution"}
              </button>

              <div className="test-boundary-note">
                <ShieldCheck size={15} />
                <span>
                  The server validates the revision and runtime provider before
                  creating the test execution.
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="panel live-session-panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">02 / Live Session</span>
              <h2>Voice playground</h2>
            </div>
            <Radio size={18} />
          </div>

          <div className="live-session-visual">
            <div className="session-orb"><Mic2 size={29} /></div>
            <h3>Audio transport boundary</h3>
            <p>
              The test execution backend is ready. The actual browser audio
              session will connect here once the runtime exposes its session
              transport contract.
            </p>
            <div className="session-actions">
              <button className="secondary-button" type="button" disabled>
                <Mic2 size={15} /> Microphone
              </button>
              <button className="secondary-button" type="button" disabled>
                <Square size={14} /> End session
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="panel test-history-panel">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">03 / Test History</span>
            <h2>Recent executions</h2>
          </div>
          <FileText size={18} />
        </div>

        {executions.length === 0 ? (
          <div className="empty-state">
            <Timer size={20} />
            <h3>No test executions yet</h3>
            <p>Create the first execution from the control panel.</p>
          </div>
        ) : (
          <div className="test-history-table">
            <div className="test-history-head">
              <span>Status</span>
              <span>Revision</span>
              <span>Provider</span>
              <span>Runtime</span>
              <span>Created</span>
            </div>
            {executions.map((execution) => (
              <div className="test-history-row" key={execution.id}>
                <span className={`execution-status ${execution.status}`}>
                  <StatusIcon status={execution.status} />
                  {statusLabel(execution.status)}
                </span>
                <span>{execution.revisionId.slice(0, 8)}</span>
                <span>{execution.provider}</span>
                <span>{execution.runtimeProfile}</span>
                <span>{new Date(execution.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
