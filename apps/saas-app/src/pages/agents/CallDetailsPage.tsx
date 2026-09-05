import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  FileText,
  Headphones,
  Phone,
  Server,
  XCircle,
} from "lucide-react";
import {
  useEffect,
  useState,
} from "react";
import {
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  getCall,
  getCallOutcome,
  getCallRecordingUrl,
  getCallTranscript,
  type Call,
  type CallOutcome,
} from "@/api/calls";

type TranscriptTurn = {
  role?: string;
  speaker?: string;
  text?: string;
  content?: string;
  message?: string;
  timestamp?: string;
  startedAt?: string;
};

function formatDate(
  value: string | null | undefined,
) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    undefined,
    {
      dateStyle: "medium",
      timeStyle: "short",
    },
  ).format(date);
}

function formatDuration(
  call: Call,
) {
  const start =
    new Date(call.startedAt).getTime();

  const end = call.endedAt
    ? new Date(call.endedAt).getTime()
    : Date.now();

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end)
  ) {
    return "—";
  }

  const seconds = Math.max(
    0,
    Math.floor((end - start) / 1000),
  );

  const minutes = Math.floor(
    seconds / 60,
  );

  const remainder = seconds % 60;

  return minutes === 0
    ? `${remainder}s`
    : `${minutes}m ${String(
        remainder,
      ).padStart(2, "0")}s`;
}

function statusLabel(
  status: Call["status"],
) {
  if (status === "active") return "Live";
  if (status === "completed")
    return "Completed";
  return "Failed";
}

function transcriptTurns(
  value: unknown,
): TranscriptTurn[] {
  if (Array.isArray(value)) {
    return value.filter(
      (item): item is TranscriptTurn =>
        !!item &&
        typeof item === "object",
    );
  }

  if (
    value &&
    typeof value === "object"
  ) {
    const object =
      value as Record<string, unknown>;

    for (const key of [
      "turns",
      "messages",
      "entries",
      "items",
      "transcript",
    ]) {
      if (Array.isArray(object[key])) {
        return object[key].filter(
          (item): item is TranscriptTurn =>
            !!item &&
            typeof item === "object",
        );
      }
    }
  }

  return [];
}

function turnText(
  turn: TranscriptTurn,
) {
  return (
    turn.text ??
    turn.content ??
    turn.message ??
    ""
  );
}

function turnSpeaker(
  turn: TranscriptTurn,
) {
  return (
    turn.speaker ??
    turn.role ??
    "Speaker"
  );
}

export function CallDetailsPage() {
  const navigate =
    useNavigate();

  const { callId } =
    useParams<{
      callId: string;
    }>();

  const [call, setCall] =
    useState<Call | null>(null);

  const [outcome, setOutcome] =
    useState<CallOutcome | null>(
      null,
    );

  const [transcript, setTranscript] =
    useState<unknown>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  useEffect(() => {
    if (!callId) {
      setError("Call ID is missing.");
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const [
          loadedCall,
          loadedOutcome,
          loadedTranscript,
        ] = await Promise.all([
          getCall(callId),
          getCallOutcome(callId),
          getCallTranscript(callId),
        ]);

        if (cancelled) return;

        setCall(loadedCall);
        setOutcome(loadedOutcome);
        setTranscript(
          loadedTranscript,
        );
      } catch (cause) {
        if (cancelled) return;

        setError(
          cause instanceof Error
            ? cause.message
            : "Failed to load call.",
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [callId]);

  if (loading) {
    return (
      <div className="workspace-loading">
        Loading call details...
      </div>
    );
  }

  if (error || !call) {
    return (
      <div className="page">
        <section className="page-header compact">
          <button
            type="button"
            className="ghost-button"
            onClick={() =>
              navigate("../calls")
            }
          >
            <ArrowLeft size={15} />
            Back to calls
          </button>
        </section>

        <div className="form-error">
          {error ?? "Call not found."}
        </div>
      </div>
    );
  }

  const turns =
    transcriptTurns(transcript);

  const recordingUrl =
    getCallRecordingUrl(call.id);

  return (
    <div className="page call-details-page">
      <section className="page-header compact">
        <div>
          <button
            type="button"
            className="ghost-button"
            onClick={() =>
              navigate("../calls")
            }
          >
            <ArrowLeft size={15} />
            Back to calls
          </button>

          <p className="eyebrow">
            Agent workspace / Calls /
            Details
          </p>

          <h2>Call Details</h2>

          <p className="page-description">
            {call.callerNumber ??
              "Unknown caller"}
            {" → "}
            {call.destinationNumber ??
              "Unknown destination"}
          </p>
        </div>

        <span
          className={`call-status ${call.status}`}
        >
          <span className="call-status-dot" />
          {statusLabel(call.status)}
        </span>
      </section>

      <section className="calls-summary-grid">
        <div className="summary-card">
          <span>Direction</span>
          <strong>
            {call.direction ===
            "inbound" ? (
              <>
                <ArrowDownLeft
                  size={15}
                />
                Inbound
              </>
            ) : (
              <>
                <ArrowUpRight
                  size={15}
                />
                Outbound
              </>
            )}
          </strong>
        </div>

        <div className="summary-card">
          <span>Duration</span>
          <strong>
            <Clock3 size={15} />
            {formatDuration(call)}
          </strong>
        </div>

        <div className="summary-card">
          <span>Provider</span>
          <strong>{call.provider}</strong>
        </div>

        <div className="summary-card">
          <span>Started</span>
          <strong>
            {formatDate(
              call.startedAt,
            )}
          </strong>
        </div>
      </section>

      {call.status === "failed" && (
        <section className="panel call-failure-panel">
          <div className="empty-icon">
            <XCircle size={20} />
          </div>

          <div>
            <span className="panel-kicker">
              Failure
            </span>

            <h3>
              {call.failureCode ??
                "Call failed"}
            </h3>

            <p>
              {call.failureMessage ??
                "No failure message was recorded."}
            </p>
          </div>
        </section>
      )}

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">
              Conversation
            </span>

            <h3>
              <FileText size={17} />
              Transcript
            </h3>
          </div>

          {turns.length > 0 && (
            <span>
              {turns.length} turns
            </span>
          )}
        </div>

        {turns.length === 0 ? (
          <div className="calls-empty">
            <FileText size={20} />

            <h3>
              No transcript available
            </h3>

            <p>
              Transcript data has not
              been recorded for this call.
            </p>
          </div>
        ) : (
          <div className="call-transcript">
            {turns.map(
              (turn, index) => (
                <div
                  className={`transcript-turn ${
                    String(
                      turnSpeaker(turn),
                    ).toLowerCase()
                  }`}
                  key={`${index}-${turnText(
                    turn,
                  )}`}
                >
                  <div className="transcript-speaker">
                    {turnSpeaker(turn)}
                  </div>

                  <div className="transcript-message">
                    {turnText(turn) ||
                      "—"}
                  </div>

                  {(turn.timestamp ||
                    turn.startedAt) && (
                    <small>
                      {formatDate(
                        turn.timestamp ??
                          turn.startedAt,
                      )}
                    </small>
                  )}
                </div>
              ),
            )}
          </div>
        )}
      </section>

      <section className="analytics-two-column">
        <section className="panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">
                Recording
              </span>

              <h3>
                <Headphones size={17} />
                Call recording
              </h3>
            </div>
          </div>

          <audio
            controls
            preload="metadata"
            src={recordingUrl}
            style={{
              width: "100%",
            }}
          />

          <small>
            Recording access is
            organization-scoped.
          </small>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">
                Outcome
              </span>

              <h3>
                <CheckCircle2
                  size={17}
                />
                Call outcome
              </h3>
            </div>
          </div>

          {outcome ? (
            <div className="call-outcome">
              <strong>
                {outcome.outcomeKey ??
                  "Recorded outcome"}
              </strong>

              {outcome.notes && (
                <p>{outcome.notes}</p>
              )}
            </div>
          ) : (
            <div className="analytics-empty">
              No outcome recorded.
            </div>
          )}
        </section>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">
              Runtime
            </span>

            <h3>
              <Server size={17} />
              Technical details
            </h3>
          </div>
        </div>

        <div className="call-technical-grid">
          <Technical
            label="Call ID"
            value={call.id}
          />

          <Technical
            label="Agent ID"
            value={call.agentId}
          />

          <Technical
            label="Deployment ID"
            value={call.deploymentId}
          />

          <Technical
            label="Revision ID"
            value={call.revisionId}
          />

          <Technical
            label="Created"
            value={formatDate(
              call.createdAt,
            )}
          />

          <Technical
            label="Updated"
            value={formatDate(
              call.updatedAt,
            )}
          />
        </div>
      </section>
    </div>
  );
}

function Technical({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="call-technical-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
