import {
  CheckCircle2,
  Headphones,
  Loader2,
  Mic2,
  Play,
  Radio,
  Save,
  Sparkles,
  Volume2,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useOutletContext, useParams } from "react-router-dom";
import {
  createVoicePreview,
  createVoiceProfile,
  listVoiceProfiles,
  updateVoiceProfile,
  type VoiceProfile,
} from "@/api/voice-profiles";
import { listAgentRevisions } from "@/api/agents";
import type { Agent, AgentRevision } from "@/types/agent";

type Context = {
  agent: Agent;
  readiness: unknown;
  refreshIdeState: () => Promise<void>;
};

type LanguageCode =
  | "en"
  | "ur"
  | "pa"
  | "sd"
  | "ps"
  | "skr";

const languageOptions: {
  value: LanguageCode;
  label: string;
}[] = [
  { value: "en", label: "English" },
  { value: "ur", label: "Urdu" },
  { value: "pa", label: "Punjabi" },
  { value: "sd", label: "Sindhi" },
  { value: "ps", label: "Pashto" },
  { value: "skr", label: "Saraiki" },
];

const locales: Record<LanguageCode, string> = {
  en: "en-PK",
  ur: "ur-PK",
  pa: "pa-PK",
  sd: "sd-PK",
  ps: "ps-PK",
  skr: "skr-PK",
};

const dialects: Record<LanguageCode, string[]> = {
  en: ["standard", "pakistani"],
  ur: ["standard", "pakistani"],
  pa: ["punjabi"],
  sd: ["sindhi"],
  ps: ["pashto"],
  skr: ["saraiki"],
};

const scripts: Record<LanguageCode, string[]> = {
  en: ["latin"],
  ur: ["arabic", "latin"],
  pa: ["arabic", "latin"],
  sd: ["arabic", "latin"],
  ps: ["arabic", "latin"],
  skr: ["arabic", "latin"],
};

export function VoiceLanguagePage() {
  const { agentId } = useParams();
  const { agent } = useOutletContext<Context>();

  const [profiles, setProfiles] =
    useState<VoiceProfile[]>([]);

  const [selectedProfileId, setSelectedProfileId] =
    useState<string | null>(null);
  const [revisions, setRevisions] =
    useState<AgentRevision[]>([]);

  const [loading, setLoading] =
    useState(true);
  const [saving, setSaving] =
    useState(false);
  const [previewing, setPreviewing] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);
  const [notice, setNotice] =
    useState<string | null>(null);

  const [name, setName] =
    useState(`${agent.name} Voice`);

  const [language, setLanguage] =
    useState<LanguageCode>("en");

  const [locale, setLocale] =
    useState(locales.en);

  const [dialect, setDialect] =
    useState(dialects.en[0]);

  const [script, setScript] =
    useState(scripts.en[0]);

  const [normalization, setNormalization] =
    useState("none");

  const [voice, setVoice] =
    useState("Kore");

  const [style, setStyle] =
    useState("natural");

  const [speed, setSpeed] =
    useState("1");

  const [provider, setProvider] =
    useState("gemini");

  const availableDialects =
    useMemo(() => dialects[language], [language]);

  const availableScripts =
    useMemo(() => scripts[language], [language]);

  useEffect(() => {
    setLocale(locales[language]);
    setDialect(dialects[language][0]);
    setScript(scripts[language][0]);

    if (language !== "ur" || scripts[language][0] !== "latin") {
      setNormalization("none");
    }
  }, [language]);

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

        const currentProfileId =
          typeof agent.configuration.voiceProfileId === "string"
            ? agent.configuration.voiceProfileId
            : null;

        const currentProfile =
          voiceProfiles.find(
            (profile) =>
              profile.id === currentProfileId,
          ) ?? voiceProfiles[0];

        if (currentProfile) {
          setSelectedProfileId(
            currentProfile.id,
          );

          setName(currentProfile.name);
          setLanguage(
            currentProfile.language as LanguageCode,
          );
          setLocale(currentProfile.locale);
          setDialect(currentProfile.dialect);
          setScript(currentProfile.script);
          setNormalization(
            currentProfile.normalization,
          );
          setVoice(currentProfile.voice);
          setStyle(currentProfile.style ?? "");
          setSpeed(
            String(currentProfile.speed),
          );
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load voice data.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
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
      const input = {
        name: name.trim(),
        language,
        locale,
        dialect,
        script,
        normalization,
        voice: voice.trim(),
        style: style.trim() || null,
        speed: Number(speed),
      };

      const result = selectedProfileId
        ? await updateVoiceProfile(
            agentId,
            selectedProfileId,
            input,
          )
        : await createVoiceProfile(
            agentId,
            input,
          );

      const savedProfile =
        result.voiceProfile;

      setSelectedProfileId(
        savedProfile.id,
      );

      setProfiles((current) => {
        const withoutSaved =
          current.filter(
            (profile) =>
              profile.id !== savedProfile.id,
          );

        return [
          savedProfile,
          ...withoutSaved,
        ];
      });

      const updatedRevisions =
        await listAgentRevisions(agentId);

      setRevisions(updatedRevisions);

      await refreshIdeState();

      setNotice(
        selectedProfileId
          ? `Voice profile "${savedProfile.name}" updated. A new agent revision is ready for testing.`
          : `Voice profile "${savedProfile.name}" created. A new agent revision is ready for testing.`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to create voice profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function previewVoice() {
    if (!agentId) return;

    const revision = revisions[0];

    if (!revision) {
      setError(
        "This agent has no revision yet. Save a valid agent configuration before previewing its voice.",
      );
      return;
    }

    setPreviewing(true);
    setError(null);
    setNotice(null);

    try {
      const execution =
        await createVoicePreview(
          agentId,
          revision.id,
          provider.trim(),
        );

      const status =
        typeof execution.status === "string"
          ? execution.status
          : "created";

      setNotice(
        `Voice preview ${status}.`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to create voice preview.",
      );
    } finally {
      setPreviewing(false);
    }
  }

  return (
    <div className="page voice-language-page">
      <section className="page-header compact">
        <div>
          <p className="eyebrow">
            Agent workspace / Voice & Language
          </p>

          <h2>Voice & Language</h2>

          <p className="page-description">
            Configure the organization's reusable
            voice profile and preview the current
            agent revision through the runtime.
          </p>
        </div>

        <button
          className="secondary-button"
          type="button"
          onClick={previewVoice}
          disabled={
            previewing ||
            loading ||
            !revisions.length
          }
        >
          {previewing ? (
            <Loader2
              className="spin"
              size={15}
            />
          ) : (
            <Play size={15} />
          )}

          {previewing
            ? "Previewing..."
            : "Preview current revision"}
        </button>
      </section>

      {error && (
        <div className="form-error">
          {error}
        </div>
      )}

      {notice && (
        <div className="success-banner">
          <CheckCircle2 size={16} />
          {notice}
        </div>
      )}

      <section className="voice-ide-grid">
        <form
          className="panel voice-editor-panel"
          onSubmit={saveProfile}
        >
          <div className="panel-header">
            <div>
              <span className="panel-kicker">
                Voice Profile
              </span>

              <h2>
                {selectedProfileId
                  ? "Edit voice profile"
                  : "Create a reusable voice"}
              </h2>
            </div>

            <Mic2 size={18} />
          </div>

          <div className="voice-editor-body">
            <label className="form-field">
              <span>Profile name</span>

              <input
                value={name}
                onChange={(event) =>
                  setName(event.target.value)
                }
                required
              />
            </label>

            <div className="voice-form-two">
              <label className="form-field">
                <span>Language</span>

                <select
                  value={language}
                  onChange={(event) =>
                    setLanguage(
                      event.target
                        .value as LanguageCode,
                    )
                  }
                >
                  {languageOptions.map(
                    (option) => (
                      <option
                        key={option.value}
                        value={option.value}
                      >
                        {option.label}
                      </option>
                    ),
                  )}
                </select>
              </label>

              <label className="form-field">
                <span>Locale</span>

                <select
                  value={locale}
                  onChange={(event) =>
                    setLocale(event.target.value)
                  }
                >
                  <option value={locales[language]}>
                    {locales[language]}
                  </option>
                </select>
              </label>
            </div>

            <div className="voice-form-two">
              <label className="form-field">
                <span>Dialect</span>

                <select
                  value={dialect}
                  onChange={(event) =>
                    setDialect(
                      event.target.value,
                    )
                  }
                >
                  {availableDialects.map(
                    (option) => (
                      <option
                        key={option}
                        value={option}
                      >
                        {option}
                      </option>
                    ),
                  )}
                </select>
              </label>

              <label className="form-field">
                <span>Script</span>

                <select
                  value={script}
                  onChange={(event) =>
                    setScript(
                      event.target.value,
                    )
                  }
                >
                  {availableScripts.map(
                    (option) => (
                      <option
                        key={option}
                        value={option}
                      >
                        {option}
                      </option>
                    ),
                  )}
                </select>
              </label>
            </div>

            <div className="voice-form-two">
              <label className="form-field">
                <span>Normalization</span>

                <select
                  value={normalization}
                  onChange={(event) =>
                    setNormalization(
                      event.target.value,
                    )
                  }
                  disabled={
                    language !== "ur" ||
                    script !== "latin"
                  }
                >
                  <option value="none">
                    None
                  </option>

                  {language === "ur" &&
                    script === "latin" && (
                      <option value="roman_urdu">
                        Roman Urdu
                      </option>
                    )}
                </select>
              </label>

              <label className="form-field">
                <span>Voice</span>

                <input
                  value={voice}
                  onChange={(event) =>
                    setVoice(
                      event.target.value,
                    )
                  }
                  placeholder="Provider voice key"
                  required
                />
              </label>
            </div>

            <div className="voice-form-two">
              <label className="form-field">
                <span>Style</span>

                <input
                  value={style}
                  onChange={(event) =>
                    setStyle(
                      event.target.value,
                    )
                  }
                  placeholder="e.g. natural"
                />
              </label>

              <label className="form-field">
                <span>
                  Speaking speed{" "}
                  <strong className="range-value">
                    {Number(speed).toFixed(2)}×
                  </strong>
                </span>

                <input
                  className="voice-range"
                  type="range"
                  min="0.25"
                  max="2"
                  step="0.05"
                  value={speed}
                  onChange={(event) =>
                    setSpeed(
                      event.target.value,
                    )
                  }
                />
              </label>
            </div>

            <button
              className="primary-button"
              type="submit"
              disabled={
                saving ||
                !name.trim() ||
                !voice.trim()
              }
            >
              {saving ? (
                <>
                  <Loader2
                    className="spin"
                    size={15}
                  />
                  Saving profile...
                </>
              ) : (
                <>
                  <Save size={15} />
                  {selectedProfileId
                    ? "Save voice changes"
                    : "Create voice profile"}
                </>
              )}
            </button>
          </div>
        </form>

        <section className="panel voice-profiles-panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">
                Organization Voice Library
              </span>

              <h2>Voice profiles</h2>
            </div>

            <Radio size={18} />
          </div>

          {loading ? (
            <div className="empty-state">
              <Loader2
                className="spin"
                size={20}
              />

              <h3>
                Loading voice profiles
              </h3>
            </div>
          ) : profiles.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">
                <Volume2 size={20} />
              </div>

              <h3>
                No voice profiles yet
              </h3>

              <p>
                Create a reusable profile using
                the editor.
              </p>
            </div>
          ) : (
            <div className="voice-profile-list">
              {profiles.map((profile) => (
                <article
                  className="voice-profile-card"
                  key={profile.id}
                >
                  <div className="voice-profile-icon">
                    <Volume2 size={17} />
                  </div>

                  <div>
                    <h3>{profile.name}</h3>

                    <p>
                      {profile.language} ·{" "}
                      {profile.locale} ·{" "}
                      {profile.dialect} ·{" "}
                      {profile.script}
                    </p>

                    <small>
                      {profile.normalization} ·{" "}
                      {profile.style ||
                        "Default style"}{" "}
                      ·{" "}
                      {profile.speed.toFixed(
                        2,
                      )}
                      × speed ·{" "}
                      {profile.voice}
                    </small>
                  </div>

                  <Sparkles size={15} />
                </article>
              ))}
            </div>
          )}
        </section>
      </section>

      <section className="panel voice-runtime-card">
        <div className="voice-runtime-icon">
          <Headphones size={19} />
        </div>

        <div>
          <span className="panel-kicker">
            Runtime preview
          </span>

          <h3>
            Current revision:{" "}
            {revisions[0]?.revisionNumber ?? "—"}
          </h3>

          <p>
            Voice previews are generated from
            the agent revision through the
            control-plane runtime-preview
            endpoint.
          </p>
        </div>
      </section>
    </div>
  );
}
