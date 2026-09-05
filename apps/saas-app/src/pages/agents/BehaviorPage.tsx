import {
  CheckCircle2,
  Loader2,
  Save,
} from "lucide-react";
import { useOutletContext } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { updateAgent } from "@/api/agents";
import type { Agent } from "@/types/agent";
import type { AgentIdeContext } from "./agent-ide-context";

type Context = AgentIdeContext;

function readString(
  config: Record<string, unknown>,
  key: string,
): string {
  const value = config[key];
  return typeof value === "string" ? value : "";
}

export function BehaviorPage() {
  const {
    agent,
    setAgent,
    refreshIdeState,
  } = useOutletContext<Context>();

  const [tone, setTone] = useState(
    readString(
      agent.configuration,
      "behavior_tone",
    ),
  );

  const [responseLength, setResponseLength] =
    useState(
      readString(
        agent.configuration,
        "behavior_response_length",
      ),
    );

  const [confirmationStyle, setConfirmationStyle] =
    useState(
      readString(
        agent.configuration,
        "behavior_confirmation_style",
      ),
    );

  const [greeting, setGreeting] =
    useState(
      readString(
        agent.configuration,
        "greeting_text",
      ),
    );

  const [saving, setSaving] =
    useState(false);

  const [saved, setSaved] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const initialValues = useMemo(
    () => ({
      tone: readString(
        agent.configuration,
        "behavior_tone",
      ),
      responseLength: readString(
        agent.configuration,
        "behavior_response_length",
      ),
      confirmationStyle: readString(
        agent.configuration,
        "behavior_confirmation_style",
      ),
      greeting: readString(
        agent.configuration,
        "greeting_text",
      ),
    }),
    [agent.configuration],
  );

  useEffect(() => {
    setTone(initialValues.tone);
    setResponseLength(
      initialValues.responseLength,
    );
    setConfirmationStyle(
      initialValues.confirmationStyle,
    );
    setGreeting(initialValues.greeting);
  }, [initialValues]);

  const dirty = useMemo(
    () =>
      tone !== initialValues.tone ||
      responseLength !==
        initialValues.responseLength ||
      confirmationStyle !==
        initialValues.confirmationStyle ||
      greeting !== initialValues.greeting,
    [
      tone,
      responseLength,
      confirmationStyle,
      greeting,
      initialValues,
    ],
  );

  async function save() {
    setSaving(true);
    setSaved(false);
    setError(null);

    try {
      const configuration = {
        ...agent.configuration,
        behavior_tone: tone || undefined,
        behavior_response_length:
          responseLength || undefined,
        behavior_confirmation_style:
          confirmationStyle || undefined,
        greeting_text:
          greeting || undefined,
      };

      const result = await updateAgent(
        agent.id,
        { configuration },
      );

      setAgent(result.agent);
      await refreshIdeState();
      setSaved(true);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Failed to save behavior.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page">
      <section className="page-header compact">
        <div>
          <p className="eyebrow">
            Agent workspace / Behavior
          </p>

          <h2>Behavior</h2>

          <p className="page-description">
            Configure how this agent speaks and
            handles conversational responses.
          </p>
        </div>

        <button
          className="primary-button"
          type="button"
          onClick={save}
          disabled={saving || !dirty}
        >
          {saving ? (
            <>
              <Loader2
                className="spin"
                size={15}
              />
              Saving
            </>
          ) : (
            <>
              <Save size={15} />
              Save changes
            </>
          )}
        </button>
      </section>

      {saved && (
        <div className="success-banner">
          <CheckCircle2 size={16} />
          Saved successfully.
        </div>
      )}

      {error && (
        <div className="form-error">
          {error}
        </div>
      )}

      <section className="panel behavior-form">
        <label className="form-field">
          <span>Behavior tone</span>

          <select
            value={tone}
            onChange={(event) =>
              setTone(event.target.value)
            }
          >
            <option value="">
              Select tone
            </option>
            <option value="warm">
              Warm
            </option>
            <option value="professional">
              Professional
            </option>
            <option value="friendly">
              Friendly
            </option>
          </select>
        </label>

        <label className="form-field">
          <span>Response length</span>

          <select
            value={responseLength}
            onChange={(event) =>
              setResponseLength(
                event.target.value,
              )
            }
          >
            <option value="">
              Select response length
            </option>
            <option value="concise">
              Concise
            </option>
            <option value="balanced">
              Balanced
            </option>
            <option value="detailed">
              Detailed
            </option>
          </select>
        </label>

        <label className="form-field">
          <span>
            Confirmation style
          </span>

          <select
            value={confirmationStyle}
            onChange={(event) =>
              setConfirmationStyle(
                event.target.value,
              )
            }
          >
            <option value="">
              Select confirmation style
            </option>
            <option value="minimal">
              Minimal
            </option>
            <option value="standard">
              Standard
            </option>
            <option value="explicit">
              Explicit
            </option>
          </select>
        </label>

        <label className="form-field">
          <span>
            Greeting
          </span>

          <textarea
            value={greeting}
            onChange={(event) =>
              setGreeting(
                event.target.value,
              )
            }
            placeholder="How should the agent greet the caller?"
            rows={5}
          />
        </label>
      </section>
    </div>
  );
}
