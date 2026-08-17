import React, { useState, useEffect, useRef } from 'react';
import { Phone, PhoneOff, Mic, MicOff, Volume2, Sparkles, AlertCircle, MessageSquareText, Bot, Store, Send, Clock, ShieldAlert, CreditCard, CheckCircle2, Zap } from 'lucide-react';
import { AudioEngine } from '../utils/audioEngine';
import { TranscriptEntry, Order, RestaurantId } from '../types';
import { AGENTS, AgentInfo } from '../data/agents';
import { RESTAURANTS } from '../data/menu';
import { getActiveAgentDeployment } from '../api/deployment-client';

interface VoiceCallControlProps {
  onOrderPlaced: (order: Order) => void;
  onCallEnded: () => void;
  selectedRestaurantId?: RestaurantId;
  onSelectRestaurant?: (id: RestaurantId) => void;

  controlPlaneAuthenticated: boolean;
  controlPlaneOrganizationId: string | null;
}

export const VoiceCallControl: React.FC<VoiceCallControlProps> = ({
  onOrderPlaced,
  onCallEnded,
  selectedRestaurantId = 'super_ideal_bakers',
  onSelectRestaurant,
  controlPlaneAuthenticated,
  controlPlaneOrganizationId,
}) => {
  const [callerId, setCallerId] = useState<string>('+923001234567');
  const [selectedAgentId, setSelectedAgentId] = useState<string>('fatima');

  const [activeDeploymentId, setActiveDeploymentId] =
    useState<string | null>(null);

  const [deploymentLoading, setDeploymentLoading] =
    useState<boolean>(false);
  const [callState, setCallState] = useState<'idle' | 'connecting' | 'connected' | 'speaking' | 'listening'>('idle');
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // 10 Minute Trial Testing Session Timer
  const [trialSecondsRemaining, setTrialSecondsRemaining] = useState<number>(600);
  const [isTrialExhaustedModalOpen, setIsTrialExhaustedModalOpen] = useState<boolean>(false);

  // Live PKR Cost & Token Telemetry from Server
  const [telemetryCost, setTelemetryCost] = useState<{
    systemTokens: number;
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    costUSD: number;
    costPKR: number;
    liveCostPerSecPKR: number;
    liveCostPerMinPKR: number;
    usdExchangeRate: number;
    audioInPricePer1M: number;
    audioOutPricePer1M: number;
    activeSeconds: number;
  } | null>(null);

  const [activeCallSeconds, setActiveCallSeconds] = useState<number>(0);
  const [totalSessionPkrCost, setTotalSessionPkrCost] = useState<number>(0);
  const [showCostBreakdownModal, setShowCostBreakdownModal] = useState<boolean>(false);
  const [useRetailRate, setUseRetailRate] = useState<boolean>(false);

  const GEMINI_DIRECT_RATE_PER_SEC = 0.03; // PKR 0.03 / sec = PKR 1.80 / min
  const RETAIL_RATE_PER_SEC = 0.25;        // PKR 0.25 / sec = PKR 15.00 / min
  const RATE_PER_SEC_PKR = useRetailRate ? RETAIL_RATE_PER_SEC : GEMINI_DIRECT_RATE_PER_SEC;
  const activeCallSecondsRef = useRef<number>(0);
  const telemetryCostRef = useRef<any>(null);
  const useRetailRateRef = useRef<boolean>(useRetailRate);
  useRetailRateRef.current = useRetailRate;

  const activeAgent: AgentInfo = AGENTS[selectedAgentId] || AGENTS.fatima;
  const activeRestaurant = RESTAURANTS[selectedRestaurantId] || RESTAURANTS.chatkhara;

  const wsRef = useRef<WebSocket | null>(null);
  const audioEngineRef = useRef<AudioEngine | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const isDisconnectingRef = useRef<boolean>(false);
  const reconnectAttemptsRef = useRef<number>(0);

  // Spoken audio cue when session dies after 3 failed reconnects
  const playSessionDeadAudioCue = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance('Fatima ko thori dair ka brake chahiye, barah-e-karam dobara call karein.');
        utterance.lang = 'ur-PK';
        utterance.rate = 0.95;
        window.speechSynthesis.speak(utterance);
      } catch (_) {}
    }
  };

  // Barge-In (Interruption) Tracking Refs
  const isBargeInActiveRef = useRef<boolean>(false);
  const lastBargeInTimeRef = useRef<number>(0);
  const speakingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-scroll transcript stream
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript]);

  // Active call countdown & real-time PKR cost per second timer effect
  useEffect(() => {
    let timer: any = null;
    if (callState === 'speaking' || callState === 'listening' || callState === 'connected') {
      timer = setInterval(() => {
        setActiveCallSeconds((prev) => {
          const nextVal = prev + 1;
          activeCallSecondsRef.current = nextVal;
          return nextVal;
        });
        setTrialSecondsRemaining((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            stopCallImmediately();
            setIsTrialExhaustedModalOpen(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [callState]);

  // Format seconds to mm:ss
  const formatTime = (totalSecs: number) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Clean up on unmount
  useEffect(() => {
    return () => {
      stopCallImmediately();
    };
  }, []);

  const [textPrompt, setTextPrompt] = useState<string>('');
  const [micBlocked, setMicBlocked] = useState<boolean>(false);

  const loadActiveDeployment = async (
    agentId: string
  ) => {
    if (
      !controlPlaneAuthenticated ||
      !controlPlaneOrganizationId
    ) {
      setActiveDeploymentId(null);
      return;
    }

    setDeploymentLoading(true);

    try {
      const deployment =
        await getActiveAgentDeployment(
          controlPlaneOrganizationId,
          agentId
        );

      if (!deployment) {
        setActiveDeploymentId(null);
        setErrorMessage(
          "This agent does not have an active deployment."
        );
        return;
      }

      setActiveDeploymentId(
        deployment.id
      );
    } catch (error) {
      console.error(
        "[DEPLOYMENT LOOKUP] Failed:",
        error
      );

      setActiveDeploymentId(null);

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Failed to load agent deployment."
      );
    } finally {
      setDeploymentLoading(false);
    }
  };

  useEffect(() => {
    void loadActiveDeployment(
      selectedAgentId
    );
  }, [
    selectedAgentId,
    controlPlaneAuthenticated,
    controlPlaneOrganizationId,
  ]);

  const startCall = async () => {
    if (trialSecondsRemaining <= 0) {
      setIsTrialExhaustedModalOpen(true);
      return;
    }

    if (
      !controlPlaneAuthenticated ||
      !controlPlaneOrganizationId
    ) {
      setErrorMessage(
        "Control Plane authentication is required before starting a deployment-backed voice call."
      );
      return;
    }

    if (deploymentLoading) {
      setErrorMessage(
        "The agent deployment is still loading. Please wait a moment."
      );
      return;
    }

    if (!activeDeploymentId) {
      setErrorMessage(
        "No active deployment is available for this agent."
      );
      return;
    }

    setErrorMessage(null);
    setCallState('connecting');
    setActiveCallSeconds(0);
    activeCallSecondsRef.current = 0;
    setTranscript([]);
    setMicBlocked(false);
    isDisconnectingRef.current = false;

    try {
      audioEngineRef.current = new AudioEngine({
        onAudioChunk: (base64Pcm: string, isHumanVoice?: boolean) => {
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && !isMuted) {
            wsRef.current.send(JSON.stringify({ type: 'audio', audio: base64Pcm, isHumanVoice: !!isHumanVoice }));
          }
        },
        onAudioLevel: (level: number, isHumanVoice?: boolean, isBargeInTrigger?: boolean) => {
          setAudioLevel(level);

          // Fast Local Barge-In Interruption Detection:
          // ONLY halt audio playback when STRICT SUSTAINED HUMAN SPEECH is verified (isBargeInTrigger === true).
          // This prevents background fan noise, typing, traffic, coughs, claps or AC hums from interrupting the AI mid-sentence!
          if (
            isBargeInTrigger &&
            !isMuted &&
            audioEngineRef.current &&
            audioEngineRef.current.isPlaying()
          ) {
            console.log('[HUMAN VOICE BARGE-IN CONFIRMED] Real human vocal speech detected mid-sentence. Cutting AI playback instantly!');
            audioEngineRef.current.stopPlayback();
            isBargeInActiveRef.current = true;
            lastBargeInTimeRef.current = Date.now();
            setCallState('listening');

            if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: 'interrupt' }));
            }
          }
        },
        onError: (err) => {
          console.error('Audio capture error:', err);
          setMicBlocked(true);
        },
      });

      await audioEngineRef.current.startCapture();
    } catch (err: any) {
      console.warn('Microphone capture not allowed or restricted:', err);
      setMicBlocked(true);
    }

    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsParams = new URLSearchParams({
        caller_id: callerId,
        deployment_id: activeDeploymentId!,
        organization_id: controlPlaneOrganizationId!,
        restaurant_id: selectedRestaurantId,
      });

      const wsUrl =
        `${protocol}//${window.location.host}/ws/live?${wsParams.toString()}`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        reconnectAttemptsRef.current = 0;
        setCallState('connected');
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === 'connected') {
            reconnectAttemptsRef.current = 0;
            setCallState('listening');
          } else if (msg.type === 'ping') {
            if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: 'pong' }));
            }
          } else if (msg.type === 'interrupted') {
            console.log('[BARGE-IN] Received interruption signal from server.');
            if (audioEngineRef.current) {
              audioEngineRef.current.stopPlayback();
            }
            isBargeInActiveRef.current = true;
            lastBargeInTimeRef.current = Date.now();
            setCallState('listening');
          } else if (msg.type === 'audio' && msg.audio) {
            const timeSinceBargeIn = Date.now() - lastBargeInTimeRef.current;
            if (isBargeInActiveRef.current && timeSinceBargeIn < 750) {
              // Ignore leftover pre-interruption audio chunk
              return;
            }
            isBargeInActiveRef.current = false;
            setCallState('speaking');
            if (audioEngineRef.current) {
              audioEngineRef.current.playAudioChunk(msg.audio);
            }
            if (speakingTimeoutRef.current) {
              clearTimeout(speakingTimeoutRef.current);
            }
            speakingTimeoutRef.current = setTimeout(() => {
              if (!isDisconnectingRef.current && audioEngineRef.current && !audioEngineRef.current.isPlaying()) {
                setCallState('listening');
              }
            }, 500);
          } else if (msg.type === 'transcript') {
            isBargeInActiveRef.current = false;
            setTranscript((prev) => [
              ...prev,
              {
                id: `tr_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
                speaker: msg.speaker === 'USER' ? 'CUSTOMER' : activeAgent.name,
                text: msg.text,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
                isFinal: true,
              },
            ]);
          } else if (msg.type === 'telemetry_cost' && msg.metrics) {
            setTelemetryCost(msg.metrics);
            telemetryCostRef.current = msg.metrics;
          } else if (msg.type === 'order_placed' && msg.order) {
            onOrderPlaced(msg.order);
          } else if (msg.type === 'error') {
            setErrorMessage(msg.message || 'Call connection error');
          } else if (msg.type === 'disconnect') {
            stopCallImmediately();
          }
        } catch (err) {
          console.error('Error parsing WS message:', err);
        }
      };

      ws.onerror = (err) => {
        console.error('Voice call WebSocket error:', err);
        if (!isDisconnectingRef.current && ws.readyState === WebSocket.OPEN) {
          setErrorMessage('Connection interrupted. Please retry.');
        }
      };

      ws.onclose = () => {
        if (!isDisconnectingRef.current) {
          if (reconnectAttemptsRef.current < 3) {
            reconnectAttemptsRef.current++;
            console.log(`[AUTO-RECONNECT] Attempt ${reconnectAttemptsRef.current}/3...`);
            setErrorMessage(`Signal drop detected. Reconnecting to Fatima (${reconnectAttemptsRef.current}/3)...`);
            setTimeout(() => {
              if (!isDisconnectingRef.current) {
                startCall();
              }
            }, reconnectAttemptsRef.current * 1000);
          } else {
            console.warn('[AUTO-RECONNECT] 3 reconnect attempts failed. Playing session dead audio cue...');
            playSessionDeadAudioCue();
            setErrorMessage('Fatima ko thori dair ka brake chahiye, barah-e-karam dobara call karein.');
            stopCallImmediately();
          }
        }
      };
    } catch (err: any) {
      console.error('Failed to start call:', err);
      setErrorMessage(err.message || 'Call initialization failed');
      setCallState('idle');
    }
  };

  const gracefulStopCall = () => {
    isDisconnectingRef.current = true;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'text', text: 'Allah Hafiz, shukriya!' }));
    }
    setTimeout(() => {
      stopCallImmediately();
    }, 800);
  };

  const stopCallImmediately = () => {
    isDisconnectingRef.current = true;
    if (audioEngineRef.current) {
      audioEngineRef.current.stopCapture();
      audioEngineRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    const endedCallSecs = activeCallSecondsRef.current;
    if (endedCallSecs > 0) {
      const isRetail = useRetailRateRef.current;
      const finalCallCost = !isRetail
        ? (telemetryCostRef.current ? telemetryCostRef.current.costPKR : endedCallSecs * GEMINI_DIRECT_RATE_PER_SEC)
        : (endedCallSecs * RETAIL_RATE_PER_SEC);
      setTotalSessionPkrCost((prev) => prev + finalCallCost);
    }
    setTelemetryCost(null);
    telemetryCostRef.current = null;
    setCallState('idle');
    setAudioLevel(0);
    setActiveCallSeconds(0);
    activeCallSecondsRef.current = 0;
    onCallEnded();
  };

  const handleSendTextPrompt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textPrompt.trim()) return;

    const userText = textPrompt.trim();
    setTextPrompt('');

    setTranscript((prev) => [
      ...prev,
      {
        id: `tr_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        speaker: 'CUSTOMER',
        text: userText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        isFinal: true,
      },
    ]);

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'text', text: userText }));
    } else {
      if (callState === 'idle') {
        startCall().then(() => {
          setTimeout(() => {
            if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: 'text', text: userText }));
            }
          }, 1500);
        });
      }
    }
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-slate-900">
      {/* Control Panel (Left 5 Cols) */}
      <div className="lg:col-span-5 space-y-6">
        <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs flex flex-col items-center text-center relative overflow-hidden">
          {/* Active Tenant Header Pill */}
          <div className="w-full flex items-center justify-between border-b border-slate-100 pb-4 mb-4 text-xs font-semibold">
            <span className="flex items-center gap-1.5 text-slate-800 font-bold">
              <Store className="w-4 h-4 text-amber-500" />
              Active Brand:
            </span>
            <select
              value={selectedRestaurantId}
              disabled={callState !== 'idle'}
              onChange={(e) => {
                if (onSelectRestaurant) {
                  onSelectRestaurant(e.target.value as RestaurantId);
                }
              }}
              className="bg-slate-900 text-amber-400 font-extrabold text-xs px-3 py-1.5 rounded-xl border border-amber-500/40 focus:outline-none cursor-pointer disabled:opacity-50"
            >
              {Object.values(RESTAURANTS).map((r) => (
                <option key={r.id} value={r.id} className="bg-slate-900 text-white font-medium">
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          {/* Telemetry & Trial Time Quota Bar */}
          <div className="w-full mb-3 p-3 rounded-2xl bg-slate-900 text-white border border-white/10 text-left relative overflow-hidden shadow-md">
            <div className="flex items-center justify-between text-[11px] font-bold mb-1.5">
              <span className="flex items-center gap-1.5 text-cyan-400">
                <Clock className="w-3.5 h-3.5 animate-pulse" />
                Free Trial Session Timer:
              </span>
              <span className={`font-mono text-xs px-2 py-0.5 rounded ${
                trialSecondsRemaining <= 60 ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
              }`}>
                {formatTime(trialSecondsRemaining)} / 10:00
              </span>
            </div>
            <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden border border-white/10">
              <div
                className={`h-full transition-all duration-500 ${
                  trialSecondsRemaining <= 60 ? 'bg-rose-500' : 'bg-gradient-to-r from-cyan-500 to-indigo-500'
                }`}
                style={{ width: `${(trialSecondsRemaining / 600) * 100}%` }}
              ></div>
            </div>
            <p className="text-[10px] text-slate-400 mt-1.5 flex items-center justify-between">
              <span>Quota: 10 Mins Free Testing</span>
              <button
                onClick={() => setIsTrialExhaustedModalOpen(true)}
                className="text-cyan-400 hover:underline font-bold"
              >
                Buy Credits
              </button>
            </p>
          </div>

          {/* REAL-TIME PKR COST METER (Per Second Deduction Tracker & Live Token Telemetry) */}
          <div className="w-full mb-5 p-3.5 rounded-2xl bg-gradient-to-r from-emerald-950 via-slate-900 to-indigo-950 border border-emerald-500/40 text-white text-left relative overflow-hidden shadow-lg">
            <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-400">
                <Zap className="w-4 h-4 text-emerald-400 animate-pulse" />
                <span>Real-Time Gemini API Meter</span>
                {(callState === 'speaking' || callState === 'listening' || callState === 'connected') && (
                  <span className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold animate-pulse">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                    LIVE STREAM
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-lg border border-white/10 text-[9px]">
                <button
                  type="button"
                  onClick={() => setUseRetailRate(false)}
                  className={`px-1.5 py-0.5 rounded font-bold transition-all ${
                    !useRetailRate ? 'bg-emerald-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
                  }`}
                  title="Live Exact Gemini Token Stream Price (PKR 1.80/min)"
                >
                  Gemini API (Real)
                </button>
                <button
                  type="button"
                  onClick={() => setUseRetailRate(true)}
                  className={`px-1.5 py-0.5 rounded font-bold transition-all ${
                    useRetailRate ? 'bg-indigo-500 text-white shadow' : 'text-slate-400 hover:text-white'
                  }`}
                  title="Full Managed BPO / Telephony Rate (PKR 15.00/min)"
                >
                  Retail
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-center my-2">
              <div className="bg-white/5 border border-white/10 rounded-xl p-2 flex flex-col justify-center">
                <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">Live API Cost</span>
                <span className="text-xl font-black font-mono text-emerald-400">
                  PKR {!useRetailRate && telemetryCost ? telemetryCost.costPKR.toFixed(3) : (activeCallSeconds * RATE_PER_SEC_PKR).toFixed(2)}
                </span>
                <span className="text-[9px] text-slate-300 font-mono">
                  {!useRetailRate && telemetryCost ? (
                    `$${telemetryCost.costUSD.toFixed(5)} USD @ 278.5 PKR/$`
                  ) : (
                    `${activeCallSeconds}s × PKR ${RATE_PER_SEC_PKR.toFixed(2)}/s`
                  )}
                </span>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-xl p-2 flex flex-col justify-center">
                <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">Per Minute Rate</span>
                <span className="text-xl font-black font-mono text-cyan-300 flex items-center justify-center gap-1">
                  PKR {!useRetailRate && telemetryCost ? telemetryCost.liveCostPerMinPKR.toFixed(2) : (RATE_PER_SEC_PKR * 60).toFixed(2)}
                  <span className="text-xs font-normal text-slate-400">/min</span>
                </span>
                <span className="text-[9px] text-emerald-400 font-mono">
                  {!useRetailRate ? (
                    telemetryCost ? `Live Tokens: ${telemetryCost.totalTokens.toLocaleString()}` : 'Exact Gemini 2.0 Token Price'
                  ) : (
                    'Full Managed Telco Rate'
                  )}
                </span>
              </div>
            </div>

            {/* Live 3-Box Token Usage Metrics Grid */}
            {!useRetailRate && (
              <div className="my-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-bold text-slate-300 uppercase tracking-wider px-1">
                  <span className="flex items-center gap-1 text-emerald-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    Live Token Stream Meter
                  </span>
                  <span className="text-emerald-400 font-mono font-black">
                    Total: {(telemetryCost?.totalTokens || (telemetryCost ? ((telemetryCost.systemTokens || 920) + telemetryCost.inputTokens + telemetryCost.outputTokens) : 920)).toLocaleString()} tk
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
                  {/* Box 1: System Prompt Tokens */}
                  <div className="bg-purple-950/50 border border-purple-500/30 rounded-xl p-2 text-center flex flex-col justify-between">
                    <span className="text-[9px] font-bold text-purple-300 uppercase tracking-tight block">1. System Prompt</span>
                    <span className="text-sm font-black text-purple-200 font-mono my-0.5">
                      {(telemetryCost?.systemTokens ?? 920).toLocaleString()}
                    </span>
                    <span className="text-[8px] text-purple-300/80 leading-tight">Rules & Tools</span>
                  </div>

                  {/* Box 2: Customer Input Audio Tokens */}
                  <div className="bg-emerald-950/50 border border-emerald-500/30 rounded-xl p-2 text-center flex flex-col justify-between">
                    <span className="text-[9px] font-bold text-emerald-300 uppercase tracking-tight block flex items-center justify-center gap-1">
                      2. User Mic In
                      {callState === 'listening' && <span className="w-1 h-1 rounded-full bg-emerald-400 animate-ping"></span>}
                    </span>
                    <span className="text-sm font-black text-emerald-300 font-mono my-0.5">
                      {(telemetryCost?.inputTokens ?? 0).toLocaleString()}
                    </span>
                    <span className="text-[8px] text-emerald-300/80 leading-tight">Customer Audio</span>
                  </div>

                  {/* Box 3: Agent Output Audio Tokens */}
                  <div className="bg-cyan-950/50 border border-cyan-500/30 rounded-xl p-2 text-center flex flex-col justify-between">
                    <span className="text-[9px] font-bold text-cyan-300 uppercase tracking-tight block flex items-center justify-center gap-1">
                      3. Agent Speech
                      {callState === 'speaking' && <span className="w-1 h-1 rounded-full bg-cyan-400 animate-ping"></span>}
                    </span>
                    <span className="text-sm font-black text-cyan-300 font-mono my-0.5">
                      {(telemetryCost?.outputTokens ?? 0).toLocaleString()}
                    </span>
                    <span className="text-[8px] text-cyan-300/80 leading-tight">AI Voice Out</span>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between text-[10px] text-slate-300 pt-2 border-t border-white/10 mt-1">
              <span className="flex items-center gap-1">
                <span className="text-slate-400">Session Total:</span>
                <strong className="text-white font-mono font-bold">
                  PKR {(totalSessionPkrCost + (!useRetailRate && telemetryCost ? telemetryCost.costPKR : activeCallSeconds * RATE_PER_SEC_PKR)).toFixed(2)}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => setShowCostBreakdownModal(true)}
                className="text-cyan-400 hover:text-cyan-300 font-bold underline flex items-center gap-1"
              >
                Calculations & Math →
              </button>
            </div>
          </div>

          {/* Agent Selector Dropdown */}
          <div className="w-full mb-6 text-left">
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="agent-selector-input" className="block text-xs font-semibold text-slate-700">
                Select Voice Agent Profile
              </label>
              <span className="text-[10px] font-mono text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                ⚡ PKR 0.25/sec
              </span>
            </div>
            <select
              id="agent-selector-input"
              value={selectedAgentId}
              onChange={(e) => setSelectedAgentId(e.target.value)}
              disabled={callState !== 'idle'}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-600 text-slate-900 cursor-pointer disabled:opacity-50"
            >
              {Object.values(AGENTS).map((ag) => (
                <option key={ag.id} value={ag.id}>
                  {ag.name} ({ag.nameUrdu}) — {ag.role} [PKR 0.25/sec]
                </option>
              ))}
            </select>
          </div>

          {/* Voice Avatar Ring */}
          <div className="relative my-4">
            <div
              className={`w-32 h-32 rounded-full p-1.5 transition-all duration-300 relative ${
                callState === 'speaking'
                  ? 'bg-indigo-100 border-4 border-indigo-600'
                  : callState === 'connecting'
                  ? 'bg-amber-100 border-4 border-amber-500 animate-pulse'
                  : 'bg-slate-100 border-2 border-slate-200'
              }`}
            >
              <div className="w-full h-full bg-slate-900 rounded-full flex items-center justify-center relative overflow-hidden">
                <span className={`text-5xl font-extrabold font-serif ${callState === 'speaking' ? 'text-white' : 'text-indigo-400'}`}>
                  {activeAgent.avatarLetter}
                </span>
                {callState === 'speaking' && (
                  <div className="absolute inset-0 bg-indigo-600/20 backdrop-blur-xs flex items-center justify-center">
                    <Volume2 className="w-10 h-10 text-white animate-bounce" />
                  </div>
                )}
              </div>
            </div>

            {/* Live Status Pill */}
            <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap">
              <span
                className={`px-4 py-1 rounded-full text-xs font-bold uppercase tracking-wider border shadow-xs flex items-center gap-2 ${
                  callState === 'speaking'
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : callState === 'listening'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                    : callState === 'connecting'
                    ? 'bg-amber-50 text-amber-700 border-amber-300'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {callState === 'speaking' && <span className="w-2 h-2 rounded-full bg-white animate-ping"></span>}
                {callState === 'listening' && <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse"></span>}
                {callState === 'speaking'
                  ? `${activeAgent.name} Speaking`
                  : callState === 'listening'
                  ? `${activeAgent.name} Listening`
                  : callState === 'connecting'
                  ? 'Connecting...'
                  : 'Ready'}
              </span>
            </div>
          </div>

          <div className="mt-6 mb-2">
            <div className="flex items-center justify-center gap-2">
              <h3 className="text-lg font-bold text-slate-900">{activeAgent.name} ({activeAgent.nameUrdu})</h3>
              <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono font-bold uppercase">
                {activeAgent.voiceName} Voice
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{activeAgent.role} • {activeRestaurant.name}</p>
          </div>

          {/* Audio Visualizer */}
          <div className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3 my-2">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
              <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                Microphone Input
                <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-emerald-50 text-emerald-700 border border-emerald-200">
                  ⚡ 18ms Zero-Lag
                </span>
              </span>
              <span className="text-[11px] text-indigo-600 font-mono">1024-Sample PCM</span>
            </div>

            <div className="flex items-end justify-between h-7 w-full px-2 bg-white rounded-xl p-1.5 border border-slate-200">
              {[0.4, 0.7, 0.3, 0.9, 0.5, 1.0, 0.6, 0.3, 0.8, 0.4, 0.9, 0.5, 0.7, 0.3].map((height, i) => (
                <div
                  key={i}
                  className={`w-1.5 rounded-full transition-all duration-75 ${
                    audioLevel > 0.003 ? 'bg-indigo-600' : 'bg-slate-200'
                  }`}
                  style={{
                    height: audioLevel > 0.003 ? `${Math.min(100, Math.max(15, audioLevel * 2000 * height))}%` : '20%',
                    opacity: audioLevel > 0.003 ? 0.5 + (i % 5) * 0.1 : 0.3,
                  }}
                ></div>
              ))}
            </div>
          </div>

          {/* Call Action Button */}
          <div className="w-full mt-3">
            {callState === 'idle' ? (
              <button
                id="start-call-btn"
                onClick={startCall}
                className="w-full py-3.5 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-all hover:scale-[1.01]"
              >
                <Phone className="w-4 h-4 fill-white" />
                Call {activeAgent.name} ({activeRestaurant.name})
              </button>
            ) : (
              <div className="w-full flex items-center gap-3">
                <button
                  onClick={toggleMute}
                  className={`p-3 rounded-xl border font-medium text-xs flex items-center justify-center transition-all ${
                    isMuted
                      ? 'bg-amber-100 border-amber-300 text-amber-800'
                      : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                  }`}
                  title={isMuted ? 'Unmute Microphone' : 'Mute Microphone'}
                >
                  {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>
                <button
                  id="end-call-btn"
                  onClick={gracefulStopCall}
                  className="flex-1 py-3 px-6 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow transition-all"
                >
                  <PhoneOff className="w-4 h-4" />
                  End Call
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Live Transcript Stream (Right 7 Cols) */}
      <div className="lg:col-span-7 space-y-6">
        <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs h-[620px] flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-3">
            <div className="flex items-center gap-2">
              <div className="w-2 h-4 bg-indigo-600 rounded-xs"></div>
              <h3 className="text-sm font-bold text-slate-900">
                Live Conversation Stream ({activeAgent.name} • {activeRestaurant.name})
              </h3>
            </div>
            <span className="text-xs text-slate-500 font-medium">Roman Urdu Mode</span>
          </div>

          {/* Transcript Stream */}
          <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
            {transcript.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-500 text-center p-6">
                <Sparkles className="w-8 h-8 text-indigo-600 mb-3 animate-pulse" />
                <p className="text-sm font-bold text-slate-900">
                  {activeAgent.name} ({activeAgent.nameUrdu}) is Ready for {activeRestaurant.name}
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-xs">
                  Press "Call {activeAgent.name}" to converse in Roman Urdu or send a message below.
                </p>
                <div className="mt-4 bg-slate-50 p-4 rounded-2xl border border-slate-200 text-right max-w-md">
                  <span className="text-[10px] text-slate-500 uppercase font-mono block mb-1">Agent Welcome Greeting:</span>
                  <p className="text-sm font-serif text-indigo-700 dir-rtl leading-relaxed font-bold">
                    "Assalam-o-Alaikum, {activeRestaurant.name} call karne ka shukriya."
                  </p>
                </div>
              </div>
            ) : (
              transcript.map((entry) => {
                const isCustomer = entry.speaker === 'CUSTOMER';
                const speakerDisplayName = isCustomer ? 'Customer' : `${entry.speaker}`;

                return (
                  <div
                    key={entry.id}
                    className={`flex flex-col ${!isCustomer ? 'items-start' : 'items-end'}`}
                  >
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mb-1">
                      <span>{speakerDisplayName}</span>
                      <span>•</span>
                      <span>{entry.timestamp}</span>
                    </div>
                    <div
                      className={`max-w-[85%] rounded-2xl p-4 text-sm leading-relaxed shadow-xs ${
                        !isCustomer
                          ? 'bg-slate-50 text-indigo-900 border border-slate-200 rounded-tl-none font-serif dir-rtl text-right font-semibold'
                          : 'bg-indigo-600 text-white font-medium rounded-tr-none text-left'
                      }`}
                    >
                      {entry.text}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={transcriptEndRef} />
          </div>

          {/* Text Message Input Bar */}
          <form onSubmit={handleSendTextPrompt} className="pt-4 border-t border-slate-100 flex items-center gap-2">
            <input
              type="text"
              placeholder="Type in Roman Urdu (e.g. Ek Mutton Karahi aur 2 Naan kar do)..."
              value={textPrompt}
              onChange={(e) => setTextPrompt(e.target.value)}
              className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white text-slate-900"
            />
            <button
              type="submit"
              className="px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>
      </div>

      {/* 3D Billing & Trial Limit Exhausted Modal */}
      {isTrialExhaustedModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#030712]/80 backdrop-blur-xl flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-[#090d16] border border-white/10 rounded-3xl p-8 max-w-lg w-full text-white shadow-[0_0_50px_rgba(124,58,237,0.3)] relative overflow-hidden">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 flex items-center justify-center mb-5 font-bold">
              <ShieldAlert className="w-6 h-6 animate-pulse" />
            </div>

            <h3 className="text-xl font-extrabold text-white mb-2 flex items-center gap-2">
              <span>Trial Testing Limit Exhausted</span>
              <span className="text-[10px] font-mono bg-rose-500/20 text-rose-400 border border-rose-500/30 px-2.5 py-0.5 rounded-full">
                10 MINS USED
              </span>
            </h3>

            <p className="text-xs text-slate-300 leading-relaxed mb-6">
              You have completed your complimentary <strong className="text-white">10-minute trial testing quota</strong> for this agent profile. Upgrade your subscription or purchase extra voice minutes to resume testing.
            </p>

            <div className="space-y-3 mb-6">
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between hover:border-cyan-500/50 transition-all cursor-pointer">
                <div>
                  <h4 className="text-xs font-bold text-white flex items-center gap-2">
                    <Zap className="w-4 h-4 text-cyan-400" />
                    <span>Instant Voice Top-Up</span>
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">100 Extra Voice Testing Minutes</p>
                </div>
                <button
                  onClick={() => {
                    setTrialSecondsRemaining(600);
                    setIsTrialExhaustedModalOpen(false);
                  }}
                  className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-indigo-600 text-white font-bold text-xs rounded-xl shadow-md hover:brightness-110 transition-all"
                >
                  Buy $10
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between hover:border-violet-500/50 transition-all cursor-pointer">
                <div>
                  <h4 className="text-xs font-bold text-white flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-violet-400" />
                    <span>Professional Plan Upgrade</span>
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">2,500 Voice Mins + POS Integration</p>
                </div>
                <button
                  onClick={() => {
                    setTrialSecondsRemaining(3600);
                    setIsTrialExhaustedModalOpen(false);
                  }}
                  className="px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs rounded-xl shadow-md transition-all"
                >
                  Upgrade $45/mo
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-white/10 pt-4 text-xs text-slate-400">
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Instant Activation via Stripe / JazzCash</span>
              </span>
              <button
                onClick={() => setIsTrialExhaustedModalOpen(false)}
                className="text-slate-400 hover:text-white transition-all font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Real-Time PKR Per Second Cost Breakdown Modal */}
      {showCostBreakdownModal && (
        <div className="fixed inset-0 z-50 bg-[#030712]/80 backdrop-blur-xl flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-[#090d16] border border-emerald-500/30 rounded-3xl p-7 max-w-md w-full text-white shadow-[0_0_50px_rgba(16,185,129,0.2)] relative overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center font-bold">
                  <Zap className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">Live Per-Second Cost Breakdown</h3>
                  <p className="text-[11px] text-slate-400">Pakistani Rupee (PKR) Usage Rate</p>
                </div>
              </div>
              <button
                onClick={() => setShowCostBreakdownModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg bg-white/5 hover:bg-white/10 transition-all text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 mb-5 text-xs">
              <div className="p-3 rounded-xl bg-purple-950/40 border border-purple-500/30 flex items-center justify-between">
                <div>
                  <span className="font-bold text-purple-200 block">1. System Prompt & Tools</span>
                  <span className="text-[10px] text-purple-300/70">Persona rules & menu schema ($0.10 / 1M tokens)</span>
                  <span className="text-[10px] text-purple-300 font-mono block mt-0.5">
                    Live Tokens: {(telemetryCost?.systemTokens ?? 850).toLocaleString()} tk
                  </span>
                </div>
                <span className="font-mono font-bold text-purple-300">
                  PKR {((((telemetryCost?.systemTokens ?? 850) * 0.10) / 1000000) * 278.50).toFixed(5)}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 flex items-center justify-between">
                <div>
                  <span className="font-bold text-emerald-200 block">2. Customer Mic Audio Input</span>
                  <span className="text-[10px] text-emerald-300/70">Microphone stream ($0.70 / 1M tokens)</span>
                  <span className="text-[10px] text-emerald-300 font-mono block mt-0.5">
                    Live Tokens: {(telemetryCost?.inputTokens ?? 0).toLocaleString()} tk
                  </span>
                </div>
                <span className="font-mono font-bold text-emerald-300">
                  PKR {((((telemetryCost?.inputTokens ?? 0) * 0.70) / 1000000) * 278.50).toFixed(4)}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-cyan-950/40 border border-cyan-500/30 flex items-center justify-between">
                <div>
                  <span className="font-bold text-cyan-200 block">3. Agent AI Speech Output</span>
                  <span className="text-[10px] text-cyan-300/70">AI Speech generated ($2.00 / 1M tokens)</span>
                  <span className="text-[10px] text-cyan-300 font-mono block mt-0.5">
                    Live Tokens: {(telemetryCost?.outputTokens ?? 0).toLocaleString()} tk
                  </span>
                </div>
                <span className="font-mono font-bold text-cyan-300">
                  PKR {((((telemetryCost?.outputTokens ?? 0) * 2.00) / 1000000) * 278.50).toFixed(4)}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 flex items-center justify-between">
                <div>
                  <span className="font-bold text-emerald-300 block">Exact Gemini Direct Raw Rate</span>
                  <span className="text-[10px] text-emerald-400/80">Google Cloud API Live Streaming</span>
                </div>
                <span className="font-mono font-black text-emerald-300 text-sm">
                  {telemetryCost ? `PKR ${telemetryCost.liveCostPerMinPKR.toFixed(2)} / min` : 'PKR 1.80 / min'}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-indigo-950/40 border border-indigo-500/30 flex items-center justify-between">
                <div>
                  <span className="font-bold text-indigo-300 block">Full BPO Retail Telephony Rate</span>
                  <span className="text-[10px] text-indigo-300/70">Includes SIP/PSTN Gateway + DSP Hosting</span>
                </div>
                <span className="font-mono font-bold text-indigo-300">PKR 15.00 / min</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950 to-slate-900 border border-emerald-500/40 text-center mb-5">
              <span className="text-[10px] uppercase font-mono text-slate-400 block mb-0.5">Currently Active Meter Calculation</span>
              <span className="text-2xl font-black font-mono text-emerald-400">
                {!useRetailRate && telemetryCost ? (
                  `PKR ${telemetryCost.costPKR.toFixed(3)}`
                ) : (
                  `PKR ${RATE_PER_SEC_PKR.toFixed(2)} / sec`
                )}
              </span>
              <p className="text-[10px] text-slate-300 mt-1">
                {!useRetailRate && telemetryCost ? (
                  <>Formula: <span className="font-mono text-emerald-300">({telemetryCost.systemTokens ?? 850} × $0.10/1M) + ({telemetryCost.inputTokens} × $0.70/1M) + ({telemetryCost.outputTokens} × $2.00/1M) × 278.5 PKR/$</span></>
                ) : (
                  <>Equal to <strong className="text-white font-mono">PKR {(RATE_PER_SEC_PKR * 60).toFixed(2)} per full call minute</strong>.</>
                )}
              </p>
            </div>

            <button
              onClick={() => setShowCostBreakdownModal(false)}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all"
            >
              Got It, Continue Calling
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
