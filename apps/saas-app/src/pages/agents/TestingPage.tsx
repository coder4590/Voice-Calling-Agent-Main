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
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  useOutletContext,
  useParams,
} from "react-router-dom";

import {
  listAgentRevisions,
} from "@/api/agents";
import {
  createTestExecution,
  listTestExecutions,
  type TestExecution,
} from "@/api/test-executions";
import {
  getApp2AccessToken,
} from "@/auth/keycloak";
import type {
  Agent,
  AgentRevision,
  AgentIdeState,
} from "@/types/agent";

type Context = {
  agent: Agent;
  ideState: AgentIdeState | null;
};

type LiveTranscriptEntry = {
  id: string;
  speaker: string;
  text: string;
  timestamp?: string;
};

const TEST_LIMIT_SECONDS = 60;
const GEMINI_OUTPUT_SAMPLE_RATE = 24000;
const TARGET_INPUT_SAMPLE_RATE = 16000;

function statusLabel(
  status: TestExecution["status"],
): string {
  return (
    status.charAt(0).toUpperCase() +
    status.slice(1)
  );
}

function StatusIcon({
  status,
}: {
  status: TestExecution["status"];
}) {
  if (status === "completed") {
    return <CheckCircle2 size={15} />;
  }

  if (status === "failed") {
    return <AlertCircle size={15} />;
  }

  if (status === "running") {
    return <Radio size={15} />;
  }

  return <Clock3 size={15} />;
}

function decodeBase64Pcm(
  base64: string,
): Int16Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(
    binary.length,
  );

  for (
    let index = 0;
    index < binary.length;
    index += 1
  ) {
    bytes[index] =
      binary.charCodeAt(index);
  }

  return new Int16Array(
    bytes.buffer,
  );
}

function pcm16ToFloat32(
  pcm: Int16Array,
): Float32Array {
  const output = new Float32Array(
    pcm.length,
  );

  for (
    let index = 0;
    index < pcm.length;
    index += 1
  ) {
    output[index] =
      pcm[index] / 32768;
  }

  return output;
}

function resampleTo16k(
  input: Float32Array,
  inputSampleRate: number,
): Float32Array {
  if (
    !Number.isFinite(
      inputSampleRate,
    ) ||
    inputSampleRate <= 0 ||
    inputSampleRate ===
      TARGET_INPUT_SAMPLE_RATE
  ) {
    return input;
  }

  const ratio =
    inputSampleRate /
    TARGET_INPUT_SAMPLE_RATE;

  const outputLength = Math.max(
    1,
    Math.floor(
      input.length / ratio,
    ),
  );

  const output =
    new Float32Array(
      outputLength,
    );

  for (
    let index = 0;
    index < outputLength;
    index += 1
  ) {
    const sourceIndex =
      index * ratio;

    const left =
      Math.floor(sourceIndex);

    const right =
      Math.min(
        left + 1,
        input.length - 1,
      );

    const fraction =
      sourceIndex - left;

    output[index] =
      input[left] * (1 - fraction) +
      input[right] * fraction;
  }

  return output;
}

function float32ToPcm16(
  input: Float32Array,
): Int16Array {
  const output =
    new Int16Array(
      input.length,
    );

  for (
    let index = 0;
    index < input.length;
    index += 1
  ) {
    const sample =
      Math.max(
        -1,
        Math.min(
          1,
          input[index],
        ),
      );

    output[index] =
      sample < 0
        ? sample * 32768
        : sample * 32767;
  }

  return output;
}

function pcm16ToBase64(
  pcm: Int16Array,
): string {
  const bytes =
    new Uint8Array(
      pcm.buffer,
    );

  let binary = "";
  const chunkSize = 0x8000;

  for (
    let offset = 0;
    offset < bytes.length;
    offset += chunkSize
  ) {
    binary += String.fromCharCode(
      ...bytes.subarray(
        offset,
        Math.min(
          offset + chunkSize,
          bytes.length,
        ),
      ),
    );
  }

  return btoa(binary);
}

function formatSeconds(
  seconds: number,
): string {
  const safe =
    Math.max(
      0,
      Math.floor(seconds),
    );

  const minutes =
    Math.floor(safe / 60);

  const remaining =
    safe % 60;

  return `${String(minutes).padStart(
    2,
    "0",
  )}:${String(
    remaining,
  ).padStart(2, "0")}`;
}

export function TestingPage() {
  const { agentId } =
    useParams();

  const { agent, ideState } =
    useOutletContext<Context>();

  const currentRevisionId =
    ideState?.revision.id ?? "";

  const testingLocked =
    ideState?.nextAction.key !== "testing" &&
    ideState?.testing.status !== "stale";

  const testedRevisionId =
    ideState?.testing.revisionId ?? null;

  const hasCurrentRevisionPassed =
    ideState?.testing.status === "passed" &&
    testedRevisionId === currentRevisionId;

  const [testConfirmationOpen, setTestConfirmationOpen] =
    useState(false);

  const [
    revisions,
    setRevisions,
  ] = useState<AgentRevision[]>([]);

  const [
    executions,
    setExecutions,
  ] = useState<TestExecution[]>([]);

  const [
    revisionId,
    setRevisionId,
  ] = useState("");

  const [
    provider,
    setProvider,
  ] = useState("gemini");

  const [
    metadataNote,
    setMetadataNote,
  ] = useState("");

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    starting,
    setStarting,
  ] = useState(false);

  const [
    refreshing,
    setRefreshing,
  ] = useState(false);

  const [
    error,
    setError,
  ] = useState<string | null>(null);

  const [
    notice,
    setNotice,
  ] = useState<string | null>(null);

  const [
    runtimeConnected,
    setRuntimeConnected,
  ] = useState(false);

  const [
    microphoneActive,
    setMicrophoneActive,
  ] = useState(false);

  const [
    microphoneStarting,
    setMicrophoneStarting,
  ] = useState(false);

  const [
    speakerEnabled,
    setSpeakerEnabled,
  ] = useState(true);

  const [
    remainingSeconds,
    setRemainingSeconds,
  ] = useState(
    TEST_LIMIT_SECONDS,
  );

  const [
    transcript,
    setTranscript,
  ] = useState<
    LiveTranscriptEntry[]
  >([]);

  const [
    runtimeMessages,
    setRuntimeMessages,
  ] = useState<string[]>([]);

  const [
    activeExecutionId,
    setActiveExecutionId,
  ] = useState<string | null>(
    null,
  );

  const [
    activeExecutionStatus,
    setActiveExecutionStatus,
  ] = useState<
    TestExecution["status"] | null
  >(null);

  const [
    testDuration,
    setTestDuration,
  ] = useState(0);

  const socketRef =
    useRef<WebSocket | null>(
      null,
    );

  const timerRef =
    useRef<number | null>(null);

  const deadlineRef =
    useRef<number | null>(null);

  const testStartedAtRef =
    useRef<number | null>(null);

  const mediaStreamRef =
    useRef<MediaStream | null>(
      null,
    );

  const inputContextRef =
    useRef<AudioContext | null>(
      null,
    );

  const outputContextRef =
    useRef<AudioContext | null>(
      null,
    );

  const processorRef =
    useRef<ScriptProcessorNode | null>(
      null,
    );

  const sourceRef =
    useRef<MediaStreamAudioSourceNode | null>(
      null,
    );

  const nextOutputTimeRef =
    useRef(0);

  const endingRef =
    useRef(false);

  const activeSocket =
    socketRef.current;

  async function load() {
    if (!agentId) {
      return;
    }

    setError(null);

    try {
      const [
        loadedRevisions,
        loadedExecutions,
      ] = await Promise.all([
        listAgentRevisions(agentId),
        listTestExecutions(agentId),
      ]);

      setRevisions(
        loadedRevisions,
      );

      setExecutions(
        loadedExecutions,
      );

      if (
        !revisionId &&
        loadedRevisions[0]
      ) {
        setRevisionId(
          loadedRevisions[0].id,
        );
      }

      const current =
        activeExecutionId
          ? loadedExecutions.find(
              (execution) =>
                execution.id ===
                activeExecutionId,
            )
          : undefined;

      if (current) {
        setActiveExecutionStatus(
          current.status,
        );
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Failed to load testing data.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    void load();

    return () => {
      if (
        timerRef.current !==
        null
      ) {
        window.clearInterval(
          timerRef.current,
        );
      }

      processorRef.current?.disconnect();
      sourceRef.current?.disconnect();

      mediaStreamRef.current
        ?.getTracks()
        .forEach((track) =>
          track.stop(),
        );

      void inputContextRef.current?.close();
      void outputContextRef.current?.close();

      socketRef.current?.close();
    };

    // Agent identity controls this workspace.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId]);

  const selectedRevision =
    useMemo(
      () =>
        revisions.find(
          (revision) =>
            revision.id ===
            revisionId,
        ) ??
        revisions[0],
      [revisions, revisionId],
    );

  function clearTimer() {
    if (
      timerRef.current !==
      null
    ) {
      window.clearInterval(
        timerRef.current,
      );

      timerRef.current = null;
    }

    deadlineRef.current = null;
  }

  function stopMicrophone() {
    processorRef.current?.disconnect();
    processorRef.current =
      null;

    sourceRef.current?.disconnect();
    sourceRef.current = null;

    mediaStreamRef.current
      ?.getTracks()
      .forEach((track) =>
        track.stop(),
      );

    mediaStreamRef.current =
      null;

    void inputContextRef.current?.close();
    inputContextRef.current =
      null;

    setMicrophoneActive(
      false,
    );
  }

  function stopSpeaker() {
    nextOutputTimeRef.current = 0;

    if (
      outputContextRef.current
    ) {
      void outputContextRef.current.suspend();
    }
  }

  async function ensureOutputAudio() {
    if (
      !outputContextRef.current
    ) {
      outputContextRef.current =
        new AudioContext();
    }

    if (
      outputContextRef.current
        .state === "suspended"
    ) {
      await outputContextRef.current.resume();
    }
  }

  async function playOutputAudio(
    base64: string,
  ) {
    if (!speakerEnabled) {
      return;
    }

    try {
      await ensureOutputAudio();

      const context =
        outputContextRef.current;

      if (!context) {
        return;
      }

      const pcm =
        decodeBase64Pcm(
          base64,
        );

      const floatData =
        pcm16ToFloat32(
          pcm,
        );

      const buffer =
        context.createBuffer(
          1,
          floatData.length,
          GEMINI_OUTPUT_SAMPLE_RATE,
        );

      buffer.copyToChannel(
        floatData,
        0,
      );

      const source =
        context.createBufferSource();

      source.buffer = buffer;
      source.connect(
        context.destination,
      );

      const now =
        context.currentTime;

      const startAt =
        Math.max(
          now + 0.01,
          nextOutputTimeRef.current,
        );

      source.start(startAt);

      nextOutputTimeRef.current =
        startAt +
        buffer.duration;

      source.onended = () => {
        source.disconnect();
      };
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Failed to play runtime audio.",
      );
    }
  }

  function startCountdown(
    socket: WebSocket,
  ) {
    clearTimer();

    const deadline =
      Date.now() +
      TEST_LIMIT_SECONDS *
        1000;

    deadlineRef.current =
      deadline;

    testStartedAtRef.current =
      Date.now();

    setRemainingSeconds(
      TEST_LIMIT_SECONDS,
    );

    setTestDuration(0);

    timerRef.current =
      window.setInterval(() => {
        const now =
          Date.now();

        const remaining =
          Math.max(
            0,
            Math.ceil(
              (deadline - now) /
                1000,
            ),
          );

        const elapsed =
          Math.min(
            TEST_LIMIT_SECONDS,
            Math.floor(
              (now -
                (testStartedAtRef.current ??
                  now)) /
                1000,
            ),
          );

        setRemainingSeconds(
          remaining,
        );

        setTestDuration(
          elapsed,
        );

        if (remaining <= 0) {
          clearTimer();

          setNotice(
            "The 60-second test limit was reached. The test is ending automatically.",
          );

          endingRef.current =
            true;

          socket.close(
            1000,
            "test_execution_timeout",
          );
        }
      }, 250);
  }

  async function enableMicrophone() {
    const socket =
      socketRef.current;

    if (
      !socket ||
      socket.readyState !==
        WebSocket.OPEN
    ) {
      setError(
        "Start the test and wait for Runtime Connected before enabling the microphone.",
      );
      return;
    }

    if (
      microphoneActive ||
      microphoneStarting
    ) {
      return;
    }

    setMicrophoneStarting(
      true,
    );
    setError(null);

    try {
      const stream =
        await navigator.mediaDevices.getUserMedia(
          {
            audio: {
              channelCount: 1,
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          },
        );

      const context =
        new AudioContext({
          sampleRate:
            TARGET_INPUT_SAMPLE_RATE,
        });

      await context.resume();

      const source =
        context.createMediaStreamSource(
          stream,
        );

      const processor =
        context.createScriptProcessor(
          4096,
          1,
          1,
        );

      processor.onaudioprocess =
        (event) => {
          const currentSocket =
            socketRef.current;

          if (
            !currentSocket ||
            currentSocket.readyState !==
              WebSocket.OPEN
          ) {
            return;
          }

          const input =
            event.inputBuffer.getChannelData(
              0,
            );

          const normalized =
            resampleTo16k(
              input,
              context.sampleRate,
            );

          const pcm =
            float32ToPcm16(
              normalized,
            );

          if (
            pcm.length === 0
          ) {
            return;
          }

          try {
            currentSocket.send(
              JSON.stringify({
                type: "audio",
                audio:
                  pcm16ToBase64(
                    pcm,
                  ),
              }),
            );
          } catch {
            // Socket close is handled separately.
          }
        };

      source.connect(
        processor,
      );

      processor.connect(
        context.destination,
      );

      mediaStreamRef.current =
        stream;

      inputContextRef.current =
        context;

      sourceRef.current =
        source;

      processorRef.current =
        processor;

      setMicrophoneActive(
        true,
      );

      setNotice(
        "Microphone is active. Speak naturally to the agent.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to access the microphone.",
      );
    } finally {
      setMicrophoneStarting(
        false,
      );
    }
  }

  async function startTest() {
    if (!agentId) {
      return;
    }

    if (!ideState) {
      setError(
        "Agent state is still loading. Please wait.",
      );
      return;
    }

    if (ideState.nextAction.key !== "testing") {
      setError(
        ideState.nextAction.reason ||
          "Complete the required Agent configuration before testing.",
      );
      return;
    }

    if (!currentRevisionId) {
      setError(
        "There is no current Agent revision available to test.",
      );
      return;
    }

    if (!selectedRevision) {
      setError(
        "The current Agent revision is not available.",
      );
      return;
    }

    if (selectedRevision.id !== currentRevisionId) {
      setError(
        "This test must use the current Agent revision.",
      );
      return;
    }

    if (
      activeSocket &&
      activeSocket.readyState ===
        WebSocket.OPEN
    ) {
      setError(
        "A test is already running.",
      );
      return;
    }

    setStarting(true);
    setError(null);
    setNotice(null);
    setTranscript([]);
    setRuntimeMessages([]);
    setRemainingSeconds(
      TEST_LIMIT_SECONDS,
    );
    setTestDuration(0);
    setActiveExecutionId(
      null,
    );
    setActiveExecutionStatus(
      null,
    );

    try {
      const execution =
        await createTestExecution(
          agentId,
          selectedRevision.id,
          provider,
          {
            source: "agent_ide",
            note:
              metadataNote.trim() ||
              undefined,
            playground: true,
            maxDurationSeconds:
              TEST_LIMIT_SECONDS,
          },
        );

      setExecutions(
        (current) => [
          execution,
          ...current.filter(
            (item) =>
              item.id !==
              execution.id,
          ),
        ],
      );

      setActiveExecutionId(
        execution.id,
      );

      setActiveExecutionStatus(
        execution.status,
      );

      const token =
        getApp2AccessToken();

      if (!token) {
        throw new Error(
          "No authenticated Keycloak session is available.",
        );
      }

      await ensureOutputAudio();

      const protocol =
        window.location.protocol ===
        "https:"
          ? "wss"
          : "ws";

      const runtimeHost =
        import.meta.env
          .VITE_RUNTIME_WS_HOST ||
        "localhost:3000";

      const socket =
        new WebSocket(
          `${protocol}://${runtimeHost}/ws` +
            `?access_token=${encodeURIComponent(token)}` +
            `&test_execution_id=${encodeURIComponent(execution.id)}` +
            `&organization_id=${encodeURIComponent(execution.organizationId)}` +
            `&agent_id=${encodeURIComponent(execution.agentId)}`,
        );

      socketRef.current =
        socket;

      socket.onopen = () => {
        setRuntimeConnected(
          true,
        );

        setActiveExecutionStatus(
          "running",
        );

        startCountdown(
          socket,
        );

        setRuntimeMessages(
          (current) => [
            ...current,
            "Runtime connected. Test is live.",
          ],
        );
      };

      socket.onmessage = (
        event,
      ) => {
        try {
          const message =
            JSON.parse(
              event.data,
            );

          if (
            message.type ===
            "connected"
          ) {
            setRuntimeConnected(
              true,
            );

            setRuntimeMessages(
              (current) => [
                ...current,
                `Voice runtime connected: ${
                  message.callId ??
                  "session"
                }`,
              ],
            );

            return;
          }

          if (
            message.type ===
            "audio"
          ) {
            if (
              typeof message.audio ===
              "string"
            ) {
              void playOutputAudio(
                message.audio,
              );
            }

            return;
          }

          if (
            message.type ===
            "transcript"
          ) {
            const entry =
              message.entry ??
              {};

            const transcriptEntry: LiveTranscriptEntry =
              {
                id:
                  String(
                    entry.id ??
                      `${Date.now()}-${Math.random()}`,
                  ),
                speaker:
                  String(
                    entry.speaker ??
                      entry.role ??
                      "Runtime",
                  ),
                text:
                  String(
                    entry.text ??
                      entry.content ??
                      "",
                  ),
                timestamp:
                  entry.timestamp
                    ? String(
                        entry.timestamp,
                      )
                    : undefined,
              };

            if (
              transcriptEntry.text.trim()
            ) {
              setTranscript(
                (current) => [
                  ...current,
                  transcriptEntry,
                ],
              );
            }

            return;
          }

          if (
            message.type ===
            "telemetry_cost"
          ) {
            const totalTokens =
              message.metrics
                ?.totalTokens;

            const costPKR =
              message.metrics
                ?.costPKR;

            setRuntimeMessages(
              (current) => [
                ...current,
                `Runtime usage: ${
                  totalTokens ??
                  0
                } tokens · PKR ${
                  costPKR ??
                  "0"
                }`,
              ].slice(-20),
            );

            return;
          }

          if (
            message.type ===
            "test_timeout"
          ) {
            setNotice(
              "The 60-second test limit was reached.",
            );

            return;
          }

          if (
            message.type ===
            "session_refreshed"
          ) {
            setRuntimeMessages(
              (current) => [
                ...current,
                String(
                  message.message ??
                    "Runtime session refreshed.",
                ),
              ].slice(-20),
            );

            return;
          }

          if (
            message.type ===
            "error"
          ) {
            setError(
              String(
                message.message ??
                  "Voice runtime error.",
              ),
            );

            setActiveExecutionStatus(
              "failed",
            );

            return;
          }

          if (
            message.type ===
            "ping"
          ) {
            return;
          }

          setRuntimeMessages(
            (current) => [
              ...current,
              JSON.stringify(
                message,
              ),
            ].slice(-20),
          );
        } catch {
          setRuntimeMessages(
            (current) => [
              ...current,
              String(
                event.data,
              ),
            ].slice(-20),
          );
        }
      };

      socket.onerror = () => {
        setError(
          "The voice runtime connection reported an error.",
        );

        setActiveExecutionStatus(
          "failed",
        );
      };

      socket.onclose = () => {
        clearTimer();

        stopMicrophone();

        setRuntimeConnected(
          false,
        );

        socketRef.current =
          null;

        if (
          endingRef.current
        ) {
          endingRef.current =
            false;
        }

        setRuntimeMessages(
          (current) => [
            ...current,
            "Runtime test ended.",
          ].slice(-20),
        );

        void load();
      };
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Failed to start the test.",
      );

      setActiveExecutionStatus(
        "failed",
      );
    } finally {
      setStarting(false);
    }
  }

  function endTest() {
    clearTimer();
    stopMicrophone();

    stopSpeaker();

    const socket =
      socketRef.current;

    if (!socket) {
      return;
    }

    endingRef.current =
      true;

    socket.close(
      1000,
      "user_ended_test",
    );

    socketRef.current =
      null;

    setRuntimeConnected(
      false,
    );

    setNotice(
      "Test ended.",
    );
  }

  function toggleSpeaker() {
    const next =
      !speakerEnabled;

    setSpeakerEnabled(
      next,
    );

    if (!next) {
      stopSpeaker();
    } else {
      void ensureOutputAudio();
    }
  }

  async function refresh() {
    setRefreshing(true);

    await load();
  }

  const latestExecution =
    activeExecutionId
      ? executions.find(
          (execution) =>
            execution.id ===
            activeExecutionId,
        ) ??
        null
      : null;

  return (
    <div className="page testing-ide-page">
      <section className="page-header compact">
        <div>
          <p className="eyebrow">
            Agent workspace / Testing
          </p>
          <h2>
            Live Test & Playground
          </h2>
          <p className="page-description">
            Test the configured agent through
            the real Voice Runtime before
            deployment. Every playground
            execution is limited to 60 seconds.
          </p>
        </div>

        <button
          className="secondary-button"
          type="button"
          onClick={refresh}
          disabled={refreshing}
        >
          {refreshing ? (
            <Loader2
              className="spin"
              size={15}
            />
          ) : (
            <RefreshCw size={15} />
          )}
          Refresh
        </button>
      </section>

      {error && (
        <div className="form-error">
          <AlertCircle size={16} />
          {error}
        </div>
      )}


      {latestExecution && (
        <section
          className={`agent-test-result-panel ${
            latestExecution.status === "completed"
              ? "passed"
              : latestExecution.status === "failed"
                ? "failed"
                : "running"
          }`}
        >
          <div className="agent-test-result-icon">
            {latestExecution.status === "completed" ? (
              <CheckCircle2 size={21} />
            ) : latestExecution.status === "failed" ? (
              <AlertCircle size={21} />
            ) : (
              <Radio size={21} />
            )}
          </div>

          <div className="agent-test-result-content">
            <span className="panel-kicker">
              Test Result
            </span>

            <h3>
              {latestExecution.status === "completed"
                ? "Test passed"
                : latestExecution.status === "failed"
                  ? "Test failed"
                  : "Test in progress"}
            </h3>

            <p>
              {latestExecution.status === "completed"
                ? "This exact Agent revision passed the runtime test."
                : latestExecution.status === "failed"
                  ? "The runtime test did not pass. Fix the configuration and test this revision again."
                  : "The current revision is being tested through the live Voice Runtime."}
            </p>

            <div className="agent-test-result-meta">
              <span>
                Revision{" "}
                <strong>
                  {selectedRevision?.revisionNumber ?? "—"}
                </strong>
              </span>

              <span>
                Execution{" "}
                <strong>
                  {latestExecution.id.slice(0, 8)}
                </strong>
              </span>

              <span>
                Status{" "}
                <strong>
                  {statusLabel(latestExecution.status)}
                </strong>
              </span>
            </div>

            {latestExecution.status === "completed" &&
            hasCurrentRevisionPassed ? (
              <div className="agent-test-result-success">
                <CheckCircle2 size={15} />
                <span>
                  This revision is now eligible for deployment.
                </span>
              </div>
            ) : latestExecution.status === "completed" ? (
              <div className="agent-test-result-warning">
                <AlertCircle size={15} />
                <span>
                  This test belongs to an older revision.
                  Test the current revision before deployment.
                </span>
              </div>
            ) : null}
          </div>
        </section>
      )}

      {notice && (
        <div className="success-banner">
          <CheckCircle2 size={16} />
          {notice}
        </div>
      )}

      <section className="testing-hero panel">
        <div className="testing-hero-icon">
          <Mic2 size={25} />
        </div>

        <div>
          <span className="panel-kicker">
            Agent under test
          </span>

          <h3>
            {agent.name}
          </h3>

          <p>
            Revision{" "}
            {selectedRevision
              ?.revisionNumber ??
              "—"}{" "}
            ·{" "}
            {
              agent.agentTypeKey
            }
            :v
            {
              agent.agentTypeVersion
            }
          </p>
        </div>

        <div className="testing-hero-state">
          <span className="status-dot" />
          {runtimeConnected
            ? "Runtime connected"
            : selectedRevision
              ? "Revision available"
              : "No revision available"}
        </div>
      </section>

      <section className="testing-layout">
        <div className="panel test-control-panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">
                01 / Test Control
              </span>
              <h2>
                Start a runtime test
              </h2>
            </div>

            <ShieldCheck size={18} />
          </div>

          {loading ? (
            <div className="empty-state">
              <Loader2
                className="spin"
                size={20}
              />
              <h3>
                Loading revisions
              </h3>
            </div>
          ) : (
            <div className="test-control-body">
              <div className="form-field">
                <span>
                  Test revision
                </span>

                <div className="revision-lock-card">
                  <div>
                    <strong>
                      {currentRevisionId && selectedRevision
                        ? `Revision ${selectedRevision.revisionNumber}`
                        : "No current revision"}
                    </strong>

                    <small>
                      Tests always run against the
                      current Agent revision.
                    </small>
                  </div>

                  <ShieldCheck size={18} />
                </div>

                {hasCurrentRevisionPassed ? (
                  <small className="field-success">
                    This revision has already passed testing.
                  </small>
                ) : ideState?.testing.status === "stale" ? (
                  <small className="field-warning">
                    Configuration changed. This revision
                    must be tested again.
                  </small>
                ) : null}
              </div>

              <label className="form-field">
                <span>
                  Runtime
                </span>

                <select
                  value={
                    provider
                  }
                  onChange={(
                    event,
                  ) =>
                    setProvider(
                      event.target
                        .value,
                    )
                  }
                  disabled={
                    runtimeConnected
                  }
                >
                  <option value="gemini">
                    Gemini Voice
                    Runtime
                  </option>
                </select>

                <small>
                  Active runtime
                  for this agent.
                </small>
              </label>

              <label className="form-field">
                <span>
                  Test description{" "}
                  <small>
                    optional
                  </small>
                </span>

                <textarea
                  value={
                    metadataNote
                  }
                  onChange={(
                    event,
                  ) =>
                    setMetadataNote(
                      event.target
                        .value,
                    )
                  }
                  rows={3}
                  disabled={
                    runtimeConnected
                  }
                  placeholder="e.g. Verify restaurant ordering happy path"
                />
              </label>

              {!runtimeConnected && testingLocked ? (
                <div className="test-gate-warning">
                  <ShieldCheck size={18} />
                  <div>
                    <strong>Testing is locked</strong>
                    <span>
                      {ideState?.nextAction.reason ||
                        "Complete the required Agent configuration before testing."}
                    </span>
                  </div>
                </div>
              ) : null}

              {!runtimeConnected ? (
                <button
                  className="primary-button test-start-button"
                  type="button"
                  onClick={() =>
                    setTestConfirmationOpen(true)
                  }
                  disabled={
                    starting ||
                    !selectedRevision ||
                    !currentRevisionId ||
                    selectedRevision.id !== currentRevisionId ||
                    testingLocked
                  }
                >
                  {starting ? (
                    <Loader2
                      className="spin"
                      size={16}
                    />
                  ) : (
                    <Play
                      size={16}
                    />
                  )}

                  {starting
                    ? "Starting test..."
                    : "Start test execution"}
                </button>
              ) : (
                <button
                  className="primary-button test-start-button"
                  type="button"
                  onClick={
                    endTest
                  }
                >
                  <Square
                    size={15}
                  />
                  End test
                </button>
              )}

              <div className="test-boundary-note">
                <ShieldCheck
                  size={15}
                />

                <span>
                  Each playground
                  run is hard-limited
                  to 60 seconds and
                  uses the real
                  runtime.
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="panel live-session-panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">
                02 / Live Session
              </span>

              <h2>
                Voice playground
              </h2>
            </div>

            <Radio size={18} />
          </div>

          <div className="live-session-visual">
            <div
              className={`session-orb ${
                runtimeConnected
                  ? "session-orb-active"
                  : ""
              }`}
            >
              <Mic2 size={29} />
            </div>

            {runtimeConnected ? (
              <>
                <h3>
                  Runtime is live
                </h3>

                <p>
                  Speak naturally after
                  enabling the microphone.
                  Agent audio will play
                  automatically.
                </p>

                <div
                  className="test-countdown"
                  style={{
                    fontSize: 30,
                    fontWeight: 700,
                    margin: "14px 0",
                  }}
                >
                  {formatSeconds(
                    remainingSeconds,
                  )}
                </div>

                <small>
                  remaining
                </small>

                <div className="session-actions">
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={
                      microphoneActive
                        ? stopMicrophone
                        : enableMicrophone
                    }
                    disabled={
                      microphoneStarting
                    }
                  >
                    {microphoneStarting ? (
                      <Loader2
                        className="spin"
                        size={15}
                      />
                    ) : microphoneActive ? (
                      <VolumeX
                        size={15}
                      />
                    ) : (
                      <Mic2
                        size={15}
                      />
                    )}

                    {microphoneStarting
                      ? "Requesting..."
                      : microphoneActive
                        ? "Disable microphone"
                        : "Enable microphone"}
                  </button>

                  <button
                    className="secondary-button"
                    type="button"
                    onClick={
                      toggleSpeaker
                    }
                  >
                    {speakerEnabled ? (
                      <Volume2
                        size={15}
                      />
                    ) : (
                      <VolumeX
                        size={15}
                      />
                    )}

                    {speakerEnabled
                      ? "Speaker on"
                      : "Speaker off"}
                  </button>

                  <button
                    className="secondary-button"
                    type="button"
                    onClick={
                      endTest
                    }
                  >
                    <Square
                      size={14}
                    />
                    End test
                  </button>
                </div>
              </>
            ) : (
              <>
                <h3>
                  Audio playground
                </h3>

                <p>
                  Start a test to connect
                  this agent to the real
                  Voice Runtime.
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">
              03 / Live Transcript
            </span>

            <h2>
              Conversation
            </h2>
          </div>

          <FileText size={18} />
        </div>

        {transcript.length ===
        0 ? (
          <div className="empty-state">
            <Timer size={20} />
            <h3>
              Waiting for conversation
            </h3>

            <p>
              The agent's greeting and
              your speech will appear
              here once the runtime
              starts producing
              transcript events.
            </p>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gap: 10,
              maxHeight: 360,
              overflowY: "auto",
            }}
          >
            {transcript.map(
              (entry) => {
                const customer =
                  entry.speaker
                    .toUpperCase()
                    .includes(
                      "CUSTOMER",
                    );

                return (
                  <div
                    key={
                      entry.id
                    }
                    style={{
                      display: "flex",
                      justifyContent:
                        customer
                          ? "flex-end"
                          : "flex-start",
                    }}
                  >
                    <div
                      style={{
                        maxWidth:
                          "78%",
                        padding:
                          "10px 13px",
                        borderRadius:
                          12,
                        border:
                          "1px solid #252a32",
                        background:
                          customer
                            ? "#171c24"
                            : "#10151c",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 11,
                          opacity:
                            0.65,
                          marginBottom:
                            4,
                        }}
                      >
                        {
                          entry.speaker
                        }{" "}
                        {entry.timestamp
                          ? `· ${entry.timestamp}`
                          : ""}
                      </div>

                      <div
                        style={{
                          lineHeight:
                            1.55,
                        }}
                      >
                        {
                          entry.text
                        }
                      </div>
                    </div>
                  </div>
                );
              },
            )}
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">
              04 / Runtime
            </span>

            <h2>
              Runtime telemetry
            </h2>
          </div>

          <span
            className={`status-badge ${
              runtimeConnected
                ? "active"
                : "draft"
            }`}
          >
            <span />
            {runtimeConnected
              ? "Live"
              : "Offline"}
          </span>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(3, minmax(0, 1fr))",
            gap: 12,
            marginBottom: 18,
          }}
        >
          <div className="panel">
            <span className="panel-kicker">
              Status
            </span>

            <h3>
              {activeExecutionStatus
                ? statusLabel(
                    activeExecutionStatus,
                  )
                : "Ready"}
            </h3>
          </div>

          <div className="panel">
            <span className="panel-kicker">
              Duration
            </span>

            <h3>
              {formatSeconds(
                testDuration,
              )}
            </h3>
          </div>

          <div className="panel">
            <span className="panel-kicker">
              Limit
            </span>

            <h3>
              01:00
            </h3>
          </div>
        </div>

        {runtimeMessages.length ===
        0 ? (
          <div className="empty-state">
            <p>
              Runtime events will
              appear here.
            </p>
          </div>
        ) : (
          <div
            style={{
              maxHeight: 220,
              overflowY: "auto",
              fontFamily:
                "monospace",
              fontSize: 12,
              color: "#9ba3ad",
            }}
          >
            {runtimeMessages.map(
              (
                message,
                index,
              ) => (
                <div
                  key={`${message}-${index}`}
                  style={{
                    padding:
                      "6px 0",
                    borderBottom:
                      "1px solid #171b21",
                  }}
                >
                  {message}
                </div>
              ),
            )}
          </div>
        )}
      </section>

      <section className="panel test-history-panel">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">
              05 / Test History
            </span>

            <h2>
              Recent executions
            </h2>
          </div>

          <FileText size={18} />
        </div>

        {executions.length ===
        0 ? (
          <div className="empty-state">
            <Timer size={20} />
            <h3>
              No test executions yet
            </h3>

            <p>
              Create the first
              execution from the
              control panel.
            </p>
          </div>
        ) : (
          <div className="test-history-table">
            <div className="test-history-head">
              <span>
                Status
              </span>
              <span>
                Revision
              </span>
              <span>
                Provider
              </span>
              <span>
                Runtime
              </span>
              <span>
                Created
              </span>
            </div>

            {executions.map(
              (
                execution,
              ) => (
                <div
                  className="test-history-row"
                  key={
                    execution.id
                  }
                >
                  <span
                    className={`execution-status ${execution.status}`}
                  >
                    <StatusIcon
                      status={
                        execution.status
                      }
                    />

                    {statusLabel(
                      execution.status,
                    )}
                  </span>

                  <span>
                    {execution.revisionId.slice(
                      0,
                      8,
                    )}
                  </span>

                  <span>
                    {
                      execution.provider
                    }
                  </span>

                  <span>
                    {
                      execution.runtimeProfile
                    }
                  </span>

                  <span>
                    {new Date(
                      execution.createdAt,
                    ).toLocaleString()}
                  </span>
                </div>
              ),
            )}
          </div>
        )}
      </section>

      {latestExecution && (
        <div
          style={{
            marginTop: 10,
            fontSize: 12,
            color: "#69727e",
          }}
        >
          Execution ID:{" "}
          {latestExecution.id}
        </div>
      )}


      {testConfirmationOpen && (
        <div
          className="agent-ide-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setTestConfirmationOpen(false);
            }
          }}
        >
          <div
            className="agent-ide-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="test-confirmation-title"
          >
            <div className="agent-ide-modal-icon">
              <ShieldCheck size={22} />
            </div>

            <div className="agent-ide-modal-content">
              <span className="panel-kicker">
                Agent IDE / Testing
              </span>

              <h2 id="test-confirmation-title">
                Ready to test this revision?
              </h2>

              <p>
                This test will validate the current Agent
                revision. Results will be permanently associated
                with this revision.
              </p>

              <div className="agent-ide-confirmation-details">
                <div>
                  <span>Revision</span>
                  <strong>
                    {selectedRevision
                      ? `Revision ${selectedRevision.revisionNumber}`
                      : "Current revision"}
                  </strong>
                </div>

                <div>
                  <span>Runtime</span>
                  <strong>
                    {provider === "gemini"
                      ? "Gemini Voice Runtime"
                      : provider}
                  </strong>
                </div>

                <div>
                  <span>Maximum duration</span>
                  <strong>
                    {TEST_LIMIT_SECONDS} seconds
                  </strong>
                </div>
              </div>

              <div className="agent-ide-modal-warning">
                <AlertCircle size={16} />
                <span>
                  Your microphone will be activated when the test
                  starts.
                </span>
              </div>

              <div className="agent-ide-modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() =>
                    setTestConfirmationOpen(false)
                  }
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="primary-button"
                  disabled={
                    starting ||
                    !selectedRevision ||
                    !currentRevisionId ||
                    selectedRevision.id !== currentRevisionId ||
                    testingLocked
                  }
                  onClick={() => {
                    setTestConfirmationOpen(false);
                    void startTest();
                  }}
                >
                  <Play size={15} />
                  Start test
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
