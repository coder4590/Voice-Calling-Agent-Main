import React, { useState, useEffect, useRef } from 'react';
import { Phone, PhoneOff, Mic, MicOff, Volume2, Sparkles, AlertCircle, MessageSquareText, UserCheck, Bot } from 'lucide-react';
import { AudioEngine } from '../utils/audioEngine';
import { TranscriptEntry, Order } from '../types';
import { AGENTS, AgentInfo } from '../data/agents';

interface VoiceCallControlProps {
  onOrderPlaced: (order: Order) => void;
  onCallEnded: () => void;
}

export const VoiceCallControl: React.FC<VoiceCallControlProps> = ({ onOrderPlaced, onCallEnded }) => {
  const [callerId, setCallerId] = useState<string>('+923001234567');
  const [selectedAgentId, setSelectedAgentId] = useState<string>('fatima');
  const [callState, setCallState] = useState<'idle' | 'connecting' | 'connected' | 'speaking' | 'listening'>('idle');
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activeAgent: AgentInfo = AGENTS[selectedAgentId] || AGENTS.fatima;

  const wsRef = useRef<WebSocket | null>(null);
  const audioEngineRef = useRef<AudioEngine | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const isWrappingUpRef = useRef<boolean>(false);
  const wrapUpTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isDisconnectingRef = useRef<boolean>(false);

  // Auto-scroll transcript stream
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      stopCallImmediately();
    };
  }, []);

  const [textPrompt, setTextPrompt] = useState<string>('');
  const [micBlocked, setMicBlocked] = useState<boolean>(false);

  const startCall = async () => {
    setErrorMessage(null);
    setCallState('connecting');
    setTranscript([]);
    setMicBlocked(false);
    isWrappingUpRef.current = false;
    isDisconnectingRef.current = false;

    let micSuccess = false;
    try {
      audioEngineRef.current = new AudioEngine({
        onAudioChunk: (base64Pcm: string) => {
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && !isMuted && !isWrappingUpRef.current) {
            wsRef.current.send(JSON.stringify({ type: 'audio', audio: base64Pcm }));
          }
        },
        onAudioLevel: (level: number) => {
          setAudioLevel(level);
        },
        onError: (err) => {
          console.error('Audio capture error:', err);
          setMicBlocked(true);
        },
      });

      await audioEngineRef.current.startCapture();
      micSuccess = true;
    } catch (err: any) {
      console.warn('Microphone capture not allowed or restricted:', err);
      setMicBlocked(true);
    }

    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/live?caller_id=${encodeURIComponent(callerId)}&agent_id=${encodeURIComponent(selectedAgentId)}`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setCallState('connected');
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === 'connected') {
            setCallState('listening');
          } else if (msg.type === 'audio' && msg.audio) {
            setCallState('speaking');
            audioEngineRef.current?.playPcmChunk(msg.audio);
            setTimeout(() => {
              if (callState !== 'idle') {
                setCallState('listening');
              }
            }, 500);

            // If in wrap-up state, reset buffer timer when audio chunks arrive
            if (isWrappingUpRef.current) {
              if (wrapUpTimerRef.current) clearTimeout(wrapUpTimerRef.current);
              wrapUpTimerRef.current = setTimeout(() => {
                console.log('[WORKFLOW] Final speech audio stream complete. Initiating graceful session closure...');
                gracefulStopCall();
              }, 3000);
            }
          } else if (msg.type === 'transcript' && msg.entry) {
            setTranscript((prev) => [...prev, msg.entry]);
          } else if (msg.type === 'interrupted') {
            if (!isWrappingUpRef.current) {
              audioEngineRef.current?.stopPlayback();
              setCallState('listening');
            }
          } else if (msg.type === 'order_placed' && msg.order) {
            console.log('[WORKFLOW] Order confirmed! Decoupling order save from socket termination.');
            isWrappingUpRef.current = true;

            // Stop mic input so ambient noise doesn't interrupt the agent's goodbye speech
            if (audioEngineRef.current) {
              audioEngineRef.current.stopMicCapture();
            }

            // Immediately update UI with confirmed order toast
            onOrderPlaced(msg.order);

            // Start safety fallback timer (7s) in case no further audio chunks arrive
            if (wrapUpTimerRef.current) clearTimeout(wrapUpTimerRef.current);
            wrapUpTimerRef.current = setTimeout(() => {
              console.log('[WORKFLOW] Wrapup safety timer completed. Gracefully closing call session...');
              gracefulStopCall();
            }, 7000);
          } else if (msg.type === 'error') {
            setErrorMessage(msg.message || 'Call session error');
            stopCallImmediately();
          }
        } catch (err) {
          console.error('Error parsing message:', err);
        }
      };

      ws.onerror = (evt) => {
        console.warn('[VOICE ENGINE] Call connection notice:', evt);
        if (callState !== 'idle') {
          setErrorMessage('Voice call connection lost or reset. Please click Start Call to reconnect.');
        }
        stopCallImmediately();
      };

      ws.onclose = () => {
        stopCallImmediately();
      };
    } catch (err: any) {
      console.warn('Failed to start call connection:', err);
      setErrorMessage(err?.message || 'Could not connect call session');
      stopCallImmediately();
    }
  };

  const handleSendTextPrompt = (textToSend?: string) => {
    const prompt = (textToSend || textPrompt).trim();
    if (!prompt) return;

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'text', text: prompt }));
      setTranscript((prev) => [
        ...prev,
        {
          id: 'user-' + Date.now(),
          speaker: 'CUSTOMER',
          text: prompt,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      setTextPrompt('');
    } else if (callState === 'idle') {
      startCall().then(() => {
        setTimeout(() => {
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'text', text: prompt }));
            setTranscript((prev) => [
              ...prev,
              {
                id: 'user-' + Date.now(),
                speaker: 'CUSTOMER',
                text: prompt,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              },
            ]);
            setTextPrompt('');
          }
        }, 1200);
      });
    }
  };

  const gracefulStopCall = async () => {
    if (isDisconnectingRef.current) return;
    isDisconnectingRef.current = true;

    if (wrapUpTimerRef.current) {
      clearTimeout(wrapUpTimerRef.current);
      wrapUpTimerRef.current = null;
    }

    // 1. Stop mic capture first
    if (audioEngineRef.current) {
      audioEngineRef.current.stopMicCapture();
    }

    // 2. Wait for current audio queue to finish playing (minimal buffer)
    if (audioEngineRef.current) {
      await audioEngineRef.current.waitForPlaybackToFinish(200);
    }

    // 3. Fully tear down connection
    stopCallImmediately();
  };

  const stopCallImmediately = () => {
    if (wrapUpTimerRef.current) {
      clearTimeout(wrapUpTimerRef.current);
      wrapUpTimerRef.current = null;
    }
    if (wsRef.current) {
      const socket = wsRef.current;
      wsRef.current = null;
      socket.onopen = null;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;
      try {
        socket.close();
      } catch (_) {}
    }
    if (audioEngineRef.current) {
      audioEngineRef.current.stopCapture();
      audioEngineRef.current = null;
    }
    isWrappingUpRef.current = false;
    isDisconnectingRef.current = false;
    setCallState('idle');
    setAudioLevel(0);
    onCallEnded();
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left Column (5 Cols) - Agent Picker & Active Avatar Card */}
      <div className="lg:col-span-5 space-y-6">
        
        {/* Agent Selector Cards */}
        <div className="bg-[#121316] border border-[#22242A] rounded-2xl p-5 shadow-xl space-y-3">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#8E9299] flex items-center gap-1.5">
              <Bot className="w-4 h-4 text-[#FF6321]" /> Select AI Receptionist
            </h3>
            <span className="text-[10px] bg-[#181A1F] text-[#8E9299] px-2 py-0.5 rounded border border-[#272930]">
              4 PREBUILT VOICES
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {Object.values(AGENTS).map((agent) => {
              const isSelected = agent.id === selectedAgentId;
              return (
                <button
                  key={agent.id}
                  type="button"
                  disabled={callState !== 'idle'}
                  onClick={() => setSelectedAgentId(agent.id)}
                  className={`p-3 rounded-xl border text-left transition-all relative overflow-hidden flex flex-col justify-between ${
                    isSelected
                      ? 'bg-[#1C1E24] border-[#FF6321] ring-1 ring-[#FF6321]/50 shadow-md'
                      : 'bg-[#16171B] border-[#22242A] hover:border-[#32353E] opacity-75 hover:opacity-100'
                  } ${callState !== 'idle' ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-6 h-6 rounded-lg ${agent.avatarBgColor} ${agent.avatarTextColor} flex items-center justify-center font-bold font-serif text-xs shrink-0`}
                      >
                        {agent.avatarLetter}
                      </div>
                      <span className="text-sm font-bold text-white">{agent.name}</span>
                    </div>
                    {isSelected && (
                      <span className="w-2 h-2 rounded-full bg-[#FF6321]"></span>
                    )}
                  </div>
                  
                  <div className="text-[11px] text-[#8E9299] font-mono mt-1">
                    Voice: <strong className="text-white">{agent.voiceName}</strong>
                  </div>
                  <p className="text-[10px] text-[#71757E] line-clamp-1 mt-0.5">
                    {agent.role}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Receptionist Avatar Card */}
        <div className="bg-[#121316] border border-[#22242A] rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col items-center text-center">
          {/* Subtle Glow */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-[#FF6321]/5 rounded-full blur-3xl pointer-events-none"></div>

          {/* Customer Contact Number Field */}
          <div className="w-full mb-5 text-left">
            <label className="block text-xs font-medium text-[#8E9299] mb-1.5">
              Customer Phone Number
            </label>
            <input
              type="text"
              value={callerId}
              onChange={(e) => setCallerId(e.target.value)}
              disabled={callState !== 'idle'}
              placeholder="+92 300 1234567"
              className="w-full bg-[#181A1F] border border-[#272930] focus:border-[#FF6321] text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-[#FF6321] transition-all disabled:opacity-60"
            />
          </div>

          {/* Agent Avatar */}
          <div className="relative my-3">
            <div
              className={`w-36 h-36 rounded-full p-1 transition-all duration-500 relative flex items-center justify-center ${
                callState === 'speaking'
                  ? `${activeAgent.avatarBgColor} shadow-[0_0_60px_rgba(255,99,33,0.35)]`
                  : callState === 'listening'
                  ? 'bg-[#FF6321]/20 border-2 border-[#FF6321]'
                  : callState === 'connecting'
                  ? 'bg-amber-500/20 border-2 border-amber-500 animate-pulse'
                  : 'bg-[#181A1F] border border-[#272930]'
              }`}
            >
              {callState === 'speaking' && (
                <div className="absolute -inset-2 border-2 border-[#FF6321]/40 rounded-full animate-ping"></div>
              )}
              <div className="w-full h-full bg-[#0A0B0D] rounded-full flex items-center justify-center relative overflow-hidden">
                <span className={`text-6xl font-extrabold font-serif ${callState === 'speaking' ? 'text-white' : 'text-[#FF6321]'}`}>
                  {activeAgent.avatarLetter}
                </span>
                {callState === 'speaking' && (
                  <div className="absolute inset-0 bg-[#FF6321]/10 backdrop-blur-xs flex items-center justify-center">
                    <Volume2 className="w-10 h-10 text-[#FF6321] animate-bounce" />
                  </div>
                )}
              </div>
            </div>

            {/* Live Indicator Pill */}
            <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap">
              <span
                className={`px-4 py-1 rounded-full text-xs font-semibold uppercase tracking-wider border shadow-sm flex items-center gap-2 ${
                  callState === 'speaking'
                    ? 'bg-[#FF6321] text-black border-[#FF6321]'
                    : callState === 'listening'
                    ? 'bg-emerald-950/80 text-emerald-400 border-emerald-800'
                    : callState === 'connecting'
                    ? 'bg-amber-950/80 text-amber-300 border-amber-800'
                    : 'bg-[#181A1F] text-[#8E9299] border-[#272930]'
                }`}
              >
                {callState === 'speaking' && <span className="w-2 h-2 rounded-full bg-black animate-ping"></span>}
                {callState === 'listening' && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>}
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
              <h3 className="text-xl font-bold text-white">{activeAgent.name} ({activeAgent.nameUrdu})</h3>
              <span className={`text-[10px] px-2 py-0.5 rounded border ${activeAgent.badgeColor} font-mono font-bold uppercase`}>
                {activeAgent.voiceName} Voice
              </span>
            </div>
            <p className="text-xs text-[#8E9299] mt-1">{activeAgent.role} • {activeAgent.tagline}</p>
          </div>

          {/* Minimalist Audio Waveform Visualizer & Low-Latency Performance Gauge */}
          <div className="w-full bg-[#181A1F] border border-[#272930] rounded-xl p-3 my-2">
            <div className="flex items-center justify-between text-xs text-[#8E9299] mb-2">
              <span className="text-xs font-medium text-[#8E9299] flex items-center gap-1.5">
                Microphone Input
                <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  ⚡ 18ms Zero-Lag
                </span>
              </span>
              <span className="text-[11px] text-[#FF6321] font-mono">1024-Sample PCM</span>
            </div>

            <div className="flex items-end justify-between h-7 w-full px-2 bg-[#0A0B0D] rounded-lg p-1.5 border border-[#22242A]">
              {[0.4, 0.7, 0.3, 0.9, 0.5, 1.0, 0.6, 0.3, 0.8, 0.4, 0.9, 0.5, 0.7, 0.3].map((height, i) => (
                <div
                  key={i}
                  className={`w-1.5 rounded-full transition-all duration-75 ${
                    audioLevel > 0.003 ? 'bg-[#FF6321]' : 'bg-[#272930]'
                  }`}
                  style={{
                    height: audioLevel > 0.003 ? `${Math.min(100, Math.max(15, audioLevel * 2000 * height))}%` : '20%',
                    opacity: audioLevel > 0.003 ? 0.5 + (i % 5) * 0.1 : 0.3,
                  }}
                ></div>
              ))}
            </div>
          </div>

          {/* Mic Permission Warning Banner if Blocked */}
          {micBlocked && (
            <div className="w-full bg-amber-500/10 border border-amber-500/20 text-amber-300 rounded-xl p-3 text-xs flex items-center gap-2 my-2 text-left">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Microphone restricted. Type your prompts below to converse with {activeAgent.name}.</span>
            </div>
          )}

          {/* Error Alert */}
          {errorMessage && (
            <div className="w-full bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl p-3 text-xs flex items-center gap-2 my-2 text-left">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Call Control Action Button */}
          <div className="w-full mt-3">
            {callState === 'idle' ? (
              <button
                id="start-call-btn"
                onClick={startCall}
                className="w-full py-3.5 px-6 rounded-xl bg-[#FF6321] hover:bg-[#ff7336] text-black font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-[#FF6321]/15 transition-all hover:scale-[1.01] active:scale-[0.99]"
              >
                <Phone className="w-4 h-4 fill-black" />
                Call {activeAgent.name} ({activeAgent.nameUrdu})
              </button>
            ) : (
              <div className="w-full flex items-center gap-3">
                <button
                  onClick={toggleMute}
                  className={`p-3 rounded-xl border font-medium text-sm flex items-center justify-center transition-all ${
                    isMuted
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                      : 'bg-[#181A1F] border-[#272930] text-[#E0E0E0] hover:bg-[#22242A]'
                  }`}
                  title={isMuted ? 'Unmute Microphone' : 'Mute Microphone'}
                >
                  {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>
                <button
                  id="end-call-btn"
                  onClick={gracefulStopCall}
                  className="flex-1 py-3 px-6 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow transition-all"
                >
                  <PhoneOff className="w-4 h-4" />
                  End Call
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Clean Live Conversation Stream (Right 7 Cols) */}
      <div className="lg:col-span-7 space-y-6">
        <div className="bg-[#121316] border border-[#22242A] rounded-2xl p-6 shadow-xl h-[620px] flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-[#22242A] pb-4 mb-3">
            <div className="flex items-center gap-2">
              <div className="w-2 h-4 bg-[#FF6321] rounded-sm"></div>
              <h3 className="text-sm font-semibold text-white">Live Call Transcript ({activeAgent.name})</h3>
            </div>
            <span className="text-xs text-[#8E9299]">
              Urdu / English
            </span>
          </div>

          {/* Transcript Scroll Container */}
          <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
            {transcript.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-[#8E9299] text-center p-6">
                <Sparkles className="w-8 h-8 text-[#FF6321] mb-3 animate-pulse" />
                <p className="text-sm font-medium text-white">
                  {activeAgent.name} ({activeAgent.nameUrdu}) is Ready
                </p>
                <p className="text-xs text-[#8E9299] mt-1 max-w-xs">
                  Press "Call {activeAgent.name}" to speak directly with the receptionist.
                </p>
                <div className="mt-4 bg-[#181A1F] p-4 rounded-xl border border-[#272930] text-right max-w-md">
                  <span className="text-[10px] text-[#8E9299] uppercase font-mono block mb-1">Opening Greeting Preview:</span>
                  <p className="text-sm font-serif text-[#FF6321] dir-rtl leading-relaxed">
                    "{activeAgent.urduGreeting}"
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
                    className={`flex flex-col ${
                      !isCustomer ? 'items-start' : 'items-end'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-[11px] text-[#8E9299] mb-1">
                      <span>{speakerDisplayName}</span>
                      <span>•</span>
                      <span>{entry.timestamp}</span>
                    </div>
                    <div
                      className={`max-w-[85%] rounded-2xl p-4 text-sm leading-relaxed ${
                        !isCustomer
                          ? 'bg-[#181A1F] text-white border border-[#272930] rounded-tl-none font-serif dir-rtl text-right text-[#FF6321]'
                          : 'bg-[#FF6321] text-black font-semibold rounded-tr-none text-left'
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

          {/* Quick Urdu Test Prompts & Text Field */}
          <div className="pt-3 border-t border-[#22242A] mt-2 space-y-3">
            <div>
              <p className="text-xs text-[#8E9299] mb-2">
                Quick Prompts:
              </p>
              <div className="flex flex-wrap gap-2 text-xs">
                {[
                  'ایک زنگر برگر اور فرائز',
                  'ہوم ڈلیوری کروانی ہے، پتہ گلبرگ لاہور ہے',
                  'فیملی پیزا لارج اور دو کولڈ ڈرنکس',
                  'منو میں کیا کیا شامل ہے؟',
                ].map((phrase, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSendTextPrompt(phrase)}
                    className="bg-[#181A1F] hover:bg-[#FF6321]/10 border border-[#272930] hover:border-[#FF6321]/40 text-slate-200 hover:text-[#FF6321] px-3 py-1.5 rounded-lg dir-rtl font-serif transition-all text-xs cursor-pointer"
                  >
                    "{phrase}"
                  </button>
                ))}
              </div>
            </div>

            {/* Direct Text Prompt Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendTextPrompt();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={textPrompt}
                onChange={(e) => setTextPrompt(e.target.value)}
                placeholder={`Type Urdu message for ${activeAgent.name}...`}
                className="flex-1 bg-[#181A1F] border border-[#272930] focus:border-[#FF6321] text-white rounded-xl px-4 py-2.5 text-xs font-serif dir-rtl text-right focus:outline-none focus:ring-1 focus:ring-[#FF6321] transition-all"
              />
              <button
                type="submit"
                className="px-4 py-2.5 bg-[#FF6321] hover:bg-[#ff7336] text-black font-bold text-xs rounded-xl transition-all shrink-0 flex items-center gap-1.5"
              >
                <MessageSquareText className="w-4 h-4" />
                Send
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};


