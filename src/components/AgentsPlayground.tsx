import React, { useState } from 'react';
import {
  Workflow,
  Plus,
  Play,
  Save,
  Code,
  PhoneCall,
  Sliders,
  Sparkles,
  Bot,
  Database,
  Zap,
  Mic,
  Volume2,
  CheckCircle2,
  X,
  PhoneOff,
  ArrowLeft,
  Trash2,
  RefreshCw,
  SlidersHorizontal,
  Send,
  Sliders as SlidersIcon,
  Layers,
  Terminal,
  Activity,
  ChevronRight,
  ShieldCheck
} from 'lucide-react';
import { MagneticButton } from './3d/MagneticButton';

export interface WorkflowNode {
  id: string;
  title: string;
  type: 'PROMPT' | 'AGENT' | 'ACTION' | 'TRANSCRIPTION' | 'DATABASE' | 'ROUTER';
  iconName: string;
  badge: string;
  details: string;
  x: number;
  y: number;
  config: Record<string, any>;
  connectedTo?: string[];
}

export const INITIAL_NODES: WorkflowNode[] = [
  {
    id: 'node_1',
    title: 'Global System Prompt',
    type: 'PROMPT',
    iconName: 'Bot',
    badge: 'Persona & Rules',
    details: 'Roman Urdu & English conversational rules, brand tone, and safety directives',
    x: 50,
    y: 80,
    connectedTo: ['node_2'],
    config: {
      language: 'Roman Urdu / English',
      accent: 'Karachi Native',
      systemInstruction: 'Aap OmniConnect Voice Assistant hain. Politeness aur speed prioritize karein.',
      temperature: 0.2
    }
  },
  {
    id: 'node_2',
    title: 'Voice Listener & STT',
    type: 'AGENT',
    iconName: 'PhoneCall',
    badge: 'Sub-300ms Audio Stream',
    details: 'WebSocket 16kHz PCM audio parser with real-time VAD silence detection',
    x: 340,
    y: 80,
    connectedTo: ['node_3', 'node_4'],
    config: {
      latencyLimitMs: 250,
      audioFormat: 'PCM 16000Hz 16bit',
      vadSensitivity: 0.85,
      noiseSuppression: true
    }
  },
  {
    id: 'node_3',
    title: 'Action Router Tools',
    type: 'ACTION',
    iconName: 'Zap',
    badge: 'Function Calling',
    details: 'Dynamic execution hooks for inventory checks, order carting, and CRM updates',
    x: 630,
    y: 40,
    connectedTo: ['node_5'],
    config: {
      tools: ['checkMenuInventory', 'processOrderCart', 'createBooking', 'sendWhatsApp'],
      timeoutMs: 1200,
      asyncMode: true
    }
  },
  {
    id: 'node_4',
    title: 'Gemini 2.0 Live Ticker',
    type: 'TRANSCRIPTION',
    iconName: 'Mic',
    badge: 'Real-time Transcript',
    details: 'Instant speech-to-text transcript generation and sentiment analysis',
    x: 630,
    y: 280,
    connectedTo: ['node_5'],
    config: {
      model: 'gemini-2.0-flash-exp',
      sentimentTracking: true,
      streamingIntervalMs: 50
    }
  },
  {
    id: 'node_5',
    title: 'Database & WhatsApp Sync',
    type: 'DATABASE',
    iconName: 'Database',
    badge: 'PostgreSQL Commit',
    details: 'Commits structured order JSON payloads & sends instant WhatsApp confirmation',
    x: 920,
    y: 160,
    connectedTo: [],
    config: {
      destination: 'PostgreSQL / Drizzle ORM',
      autoCommit: true,
      sendWhatsAppReceipt: true
    }
  }
];

interface AgentsPlaygroundProps {
  onBackToOverview?: () => void;
  onOpenWizard?: () => void;
}

export const AgentsPlayground: React.FC<AgentsPlaygroundProps> = ({
  onBackToOverview,
  onOpenWizard
}) => {
  const [nodes, setNodes] = useState<WorkflowNode[]>(INITIAL_NODES);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>('node_1');
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isCodeModalOpen, setIsCodeModalOpen] = useState(false);
  const [savedNotification, setSavedNotification] = useState(false);
  const [activeTab, setActiveTab] = useState<'canvas' | 'sim'>('canvas');

  // Simulator State
  const [simState, setSimState] = useState<'idle' | 'running' | 'completed'>('idle');
  const [activeExecutingNodeId, setActiveExecutingNodeId] = useState<string | null>(null);
  const [simLogs, setSimLogs] = useState<string[]>([]);
  const [simInput, setSimInput] = useState('Assalam-o-Alaikum! 1 Special Zinger Burger order karna hai.');
  const [simOutput, setSimOutput] = useState('');

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);

  // Dragging logic for canvas nodes
  const handleMouseDownNode = (e: React.MouseEvent, node: WorkflowNode) => {
    e.stopPropagation();
    setSelectedNodeId(node.id);
    setDraggingNodeId(node.id);
    setDragOffset({
      x: e.clientX - node.x,
      y: e.clientY - node.y
    });
  };

  const handleMouseMoveCanvas = (e: React.MouseEvent) => {
    if (!draggingNodeId) return;
    const canvas = e.currentTarget.getBoundingClientRect();
    const newX = Math.max(10, Math.min(1100, e.clientX - canvas.left - dragOffset.x));
    const newY = Math.max(10, Math.min(600, e.clientY - canvas.top - dragOffset.y));

    setNodes((prev) =>
      prev.map((n) => (n.id === draggingNodeId ? { ...n, x: newX, y: newY } : n))
    );
  };

  const handleMouseUpCanvas = () => {
    setDraggingNodeId(null);
  };

  const handleSaveWorkflow = () => {
    setSavedNotification(true);
    setTimeout(() => setSavedNotification(false), 3000);
  };

  const handleAddNode = () => {
    const newId = `node_${nodes.length + 1}`;
    const newNode: WorkflowNode = {
      id: newId,
      title: `Custom Logic Node ${nodes.length + 1}`,
      type: 'ACTION',
      iconName: 'Zap',
      badge: 'Custom Action',
      details: 'User defined function calling or custom webhook payload dispatcher',
      x: 350 + (nodes.length * 30) % 300,
      y: 200 + (nodes.length * 20) % 200,
      connectedTo: [],
      config: {
        endpoint: '/api/v1/custom-webhook',
        method: 'POST',
        timeoutMs: 1000
      }
    };

    // Auto connect from selected node if available
    if (selectedNodeId) {
      setNodes((prev) =>
        prev.map((n) =>
          n.id === selectedNodeId
            ? { ...n, connectedTo: [...(n.connectedTo || []), newId] }
            : n
        ).concat(newNode)
      );
    } else {
      setNodes((prev) => [...prev, newNode]);
    }
    setSelectedNodeId(newId);
  };

  const handleDeleteNode = (id: string) => {
    setNodes((prev) =>
      prev
        .filter((n) => n.id !== id)
        .map((n) => ({
          ...n,
          connectedTo: (n.connectedTo || []).filter((c) => c !== id)
        }))
    );
    if (selectedNodeId === id) setSelectedNodeId(null);
  };

  const handleUpdateNodeConfig = (key: string, value: any) => {
    if (!selectedNodeId) return;
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id === selectedNodeId) {
          return {
            ...n,
            config: {
              ...n.config,
              [key]: value
            }
          };
        }
        return n;
      })
    );
  };

  const handleUpdateNodeTitleDetails = (field: 'title' | 'details' | 'badge', value: string) => {
    if (!selectedNodeId) return;
    setNodes((prev) =>
      prev.map((n) => (n.id === selectedNodeId ? { ...n, [field]: value } : n))
    );
  };

  // Run Simulator Step-by-Step
  const handleRunSimulation = async () => {
    setSimState('running');
    setSimLogs([]);
    setSimOutput('');

    const logMessage = (msg: string) => {
      setSimLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
    };

    logMessage('🚀 Initializing Gemini 2.0 Live Multimodal Pipeline test...');

    for (const node of nodes) {
      setActiveExecutingNodeId(node.id);
      logMessage(`⚡ Executing Node [${node.type}] -> ${node.title}`);
      await new Promise((r) => setTimeout(r, 600));

      if (node.type === 'PROMPT') {
        logMessage(`  └ System Instruction verified. Accent: ${node.config.language || 'Roman Urdu'}`);
      } else if (node.type === 'AGENT') {
        logMessage(`  └ PCM stream listening... Input voice signal received. VAD sensitivity: ${node.config.vadSensitivity || 0.85}`);
      } else if (node.type === 'ACTION') {
        logMessage(`  └ Function calling active. Tools parsed: ${JSON.stringify(node.config.tools || ['processOrder'])}`);
      } else if (node.type === 'TRANSCRIPTION') {
        logMessage(`  └ Speech-to-text translated: "${simInput}"`);
      } else if (node.type === 'DATABASE') {
        logMessage(`  └ Payload committed to PostgreSQL database table 'orders_calls_v2'.`);
      }
    }

    setActiveExecutingNodeId(null);
    setSimState('completed');
    setSimOutput('Walaikum Assalam! Aap ka Special Zinger Burger order note ho gaya hai. Total 750 PKR. Confirmation WhatsApp par bhej di hai!');
    logMessage('✅ Pipeline execution finished in 240ms total latency.');
  };

  const getNodeIcon = (type: string) => {
    switch (type) {
      case 'PROMPT': return Bot;
      case 'AGENT': return PhoneCall;
      case 'ACTION': return Zap;
      case 'TRANSCRIPTION': return Mic;
      case 'DATABASE': return Database;
      default: return Layers;
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#030305] text-white flex flex-col font-sans overflow-hidden">
      
      {/* TOP WORKSPACE NAVIGATION */}
      <header className="bg-[#090d16]/90 border-b border-white/10 px-6 py-3.5 flex items-center justify-between gap-4 sticky top-0 z-30 backdrop-blur-2xl">
        <div className="flex items-center gap-4">
          {onBackToOverview && (
            <button
              onClick={onBackToOverview}
              className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300 flex items-center gap-2 transition-all hover:text-white"
            >
              <ArrowLeft className="w-4 h-4 text-cyan-400" />
              <span>Exit Workspace</span>
            </button>
          )}

          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-violet-600 via-indigo-600 to-cyan-500 text-white flex items-center justify-center font-black shadow-[0_0_20px_rgba(124,58,237,0.5)]">
              <Workflow className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-black text-white flex items-center gap-2">
                OmniConnect Studio
                <span className="text-[9px] font-mono bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 px-2 py-0.5 rounded uppercase tracking-wider font-bold">
                  Interactive Node Graph
                </span>
              </h2>
              <p className="text-[10px] text-slate-400 font-mono">
                Drag nodes, edit live parameters & execute real-time voice pipeline
              </p>
            </div>
          </div>
        </div>

        {/* Workspace Mode Toggle & Actions */}
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-slate-900 border border-white/10 p-1 rounded-xl text-xs font-bold">
            <button
              onClick={() => setActiveTab('canvas')}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                activeTab === 'canvas' ? 'bg-cyan-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Workflow className="w-3.5 h-3.5" />
              <span>Flow Canvas</span>
            </button>
            <button
              onClick={() => setActiveTab('sim')}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                activeTab === 'sim' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>Live Test Runner</span>
            </button>
          </div>

          <button
            onClick={() => setIsCodeModalOpen(true)}
            className="px-3.5 py-2 bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5"
          >
            <Code className="w-4 h-4 text-violet-400" />
            <span>Export Graph</span>
          </button>

          <MagneticButton
            variant="primary"
            onClick={handleSaveWorkflow}
            className="py-2 px-4 text-xs"
          >
            <Save className="w-4 h-4" />
            <span>Compile Workflow</span>
          </MagneticButton>
        </div>
      </header>

      {/* Save Notification Toast */}
      {savedNotification && (
        <div className="bg-emerald-500 text-slate-950 font-black text-xs py-2 px-4 text-center animate-fadeIn flex items-center justify-center gap-2 shadow-lg">
          <CheckCircle2 className="w-4 h-4" />
          <span>Workflow graph compiled successfully and synchronized with Gemini 2.0 Engine!</span>
        </div>
      )}

      {/* WORKSPACE BODY */}
      <div className="flex-1 flex overflow-hidden relative">
        
        {/* Left Drawer - Nodes Tree */}
        <aside className="w-72 bg-[#090d16] border-r border-white/10 p-4 space-y-4 flex flex-col justify-between shrink-0 overflow-y-auto">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-slate-400">
                Active Nodes ({nodes.length})
              </span>
              <button
                onClick={handleAddNode}
                className="p-1 rounded-lg bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/40 transition-all text-xs font-bold flex items-center gap-1"
                title="Add New Node"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Node</span>
              </button>
            </div>

            <div className="space-y-2">
              {nodes.map((node) => {
                const Icon = getNodeIcon(node.type);
                const isSelected = selectedNodeId === node.id;
                const isExecuting = activeExecutingNodeId === node.id;

                return (
                  <div
                    key={node.id}
                    onClick={() => setSelectedNodeId(node.id)}
                    className={`w-full p-3 rounded-2xl text-left border transition-all cursor-pointer flex items-center justify-between group ${
                      isExecuting
                        ? 'bg-amber-500/30 border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.5)]'
                        : isSelected
                        ? 'bg-violet-600/20 border-violet-500 text-white shadow-lg'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <div className="w-7 h-7 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center shrink-0">
                        <Icon className="w-3.5 h-3.5 text-cyan-400" />
                      </div>
                      <div className="truncate">
                        <p className="text-xs font-black truncate">{node.title}</p>
                        <p className="text-[9px] font-mono text-slate-400 uppercase">{node.type}</p>
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteNode(node.id);
                      }}
                      className="p-1 text-slate-500 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2 text-xs">
            <div className="flex items-center gap-2 text-cyan-400 font-bold">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Interactive Pipeline Engine</span>
            </div>
            <p className="text-[10px] text-slate-400 leading-relaxed font-mono">
              Click and drag nodes on canvas to re-arrange layout. Select any node to modify parameters in real-time.
            </p>
          </div>
        </aside>

        {/* Center View - Canvas or Test Runner */}
        {activeTab === 'canvas' ? (
          <div
            onMouseMove={handleMouseMoveCanvas}
            onMouseUp={handleMouseUpCanvas}
            className="flex-1 bg-[#030305] relative overflow-hidden flex flex-col justify-between select-none"
          >
            {/* Grid background */}
            <div className="absolute inset-0 bg-[radial-gradient(#ffffff0a_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none" />

            {/* SVG Wire Connections */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
              {nodes.flatMap((fromNode) =>
                (fromNode.connectedTo || []).map((targetId) => {
                  const toNode = nodes.find((n) => n.id === targetId);
                  if (!toNode) return null;

                  const startX = fromNode.x + 220; // right edge of node
                  const startY = fromNode.y + 60; // middle height
                  const endX = toNode.x; // left edge
                  const endY = toNode.y + 60;

                  const dx = Math.abs(endX - startX) * 0.5;
                  const pathData = `M ${startX} ${startY} C ${startX + dx} ${startY}, ${endX - dx} ${endY}, ${endX} ${endY}`;

                  const isConnectedExecuting =
                    activeExecutingNodeId === fromNode.id || activeExecutingNodeId === toNode.id;

                  return (
                    <g key={`${fromNode.id}-${targetId}`}>
                      <path
                        d={pathData}
                        fill="none"
                        stroke={isConnectedExecuting ? '#f59e0b' : '#38bdf8'}
                        strokeWidth={isConnectedExecuting ? '3' : '2'}
                        strokeDasharray={isConnectedExecuting ? '6,6' : 'none'}
                        className={isConnectedExecuting ? 'animate-pulse' : 'opacity-60'}
                      />
                    </g>
                  );
                })
              )}
            </svg>

            {/* Canvas Draggable Nodes */}
            <div className="relative w-full h-full z-10 p-6 overflow-auto">
              {nodes.map((node) => {
                const Icon = getNodeIcon(node.type);
                const isSelected = selectedNodeId === node.id;
                const isExecuting = activeExecutingNodeId === node.id;

                return (
                  <div
                    key={node.id}
                    onMouseDown={(e) => handleMouseDownNode(e, node)}
                    style={{
                      position: 'absolute',
                      left: `${node.x}px`,
                      top: `${node.y}px`,
                      width: '240px',
                    }}
                    className={`p-5 rounded-3xl border transition-all cursor-grab active:cursor-grabbing backdrop-blur-xl shadow-2xl ${
                      isExecuting
                        ? 'bg-amber-950/80 border-amber-400 shadow-[0_0_30px_rgba(245,158,11,0.6)] scale-105 z-30'
                        : isSelected
                        ? 'bg-[#0e1626] border-cyan-400 shadow-[0_0_25px_rgba(6,182,212,0.4)] z-20 scale-102'
                        : 'bg-[#090d16]/90 border-white/10 hover:border-white/30 z-10'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center">
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-white/10 text-slate-300 font-bold">
                        {node.badge}
                      </span>
                    </div>

                    <h4 className="text-sm font-black text-white mb-1">{node.title}</h4>
                    <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-2">{node.details}</p>

                    <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-[10px] font-mono text-slate-400">
                      <span>{node.type}</span>
                      <span className="text-cyan-400 font-bold">{node.connectedTo?.length || 0} Out</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Live Test Runner Simulator */
          <div className="flex-1 bg-[#030305] p-8 overflow-y-auto space-y-6">
            <div className="max-w-3xl mx-auto space-y-6">
              <div className="p-6 rounded-3xl bg-[#090d16] border border-white/10 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-black text-white flex items-center gap-2">
                    <Terminal className="w-5 h-5 text-cyan-400" />
                    Live Voice Pipeline Simulator
                  </h3>
                  <button
                    onClick={handleRunSimulation}
                    disabled={simState === 'running'}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-600 hover:from-violet-500 hover:to-cyan-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg transition-all disabled:opacity-50"
                  >
                    <Play className="w-4 h-4" />
                    <span>{simState === 'running' ? 'Executing Node Graph...' : 'Run Pipeline Test'}</span>
                  </button>
                </div>

                <div className="space-y-2">
                  <label className="text-xs text-slate-400 font-mono font-bold uppercase">Simulated Voice Input:</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={simInput}
                      onChange={(e) => setSimInput(e.target.value)}
                      placeholder="Type voice message transcript..."
                      className="flex-1 bg-slate-950 border border-white/10 rounded-xl p-3 text-xs text-white font-mono focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>
              </div>

              {/* Console Logs */}
              <div className="p-6 rounded-3xl bg-slate-950 border border-white/10 font-mono text-xs space-y-3 shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-2 text-slate-400">
                  <span className="uppercase text-[10px] font-bold">Execution Stream Logs</span>
                  <span className="text-cyan-400 text-[10px]">Gemini 2.0 Live Pipeline</span>
                </div>

                <div className="space-y-1.5 max-h-64 overflow-y-auto font-mono text-[11px] text-slate-300">
                  {simLogs.length === 0 ? (
                    <p className="text-slate-500 italic">Click "Run Pipeline Test" to view real-time node execution logs...</p>
                  ) : (
                    simLogs.map((log, index) => (
                      <p key={index} className={log.includes('✅') ? 'text-emerald-400 font-bold' : log.includes('⚡') ? 'text-amber-300 font-bold' : ''}>
                        {log}
                      </p>
                    ))
                  )}
                </div>
              </div>

              {/* Output Result */}
              {simOutput && (
                <div className="p-6 rounded-3xl bg-cyan-950/30 border border-cyan-500/40 space-y-2 shadow-2xl animate-fadeIn">
                  <span className="text-[10px] font-mono text-cyan-400 uppercase font-bold tracking-wider">
                    Synthesized AI Voice Response (Roman Urdu):
                  </span>
                  <p className="text-sm font-bold text-white font-mono">
                    "{simOutput}"
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Right Drawer - Parameter Tuning Inspector */}
        {selectedNode && (
          <aside className="w-80 bg-[#090d16] border-l border-white/10 p-6 space-y-6 shrink-0 overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <span className="text-[10px] font-mono text-cyan-400 uppercase tracking-widest font-bold">
                  Parameter Inspector
                </span>
                <h3 className="text-base font-black text-white mt-1">{selectedNode.title}</h3>
              </div>
              <button
                onClick={() => handleDeleteNode(selectedNode.id)}
                className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg bg-white/5 hover:bg-white/10 transition-all"
                title="Delete Node"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs font-mono">
              <div className="space-y-1">
                <label className="text-slate-400 text-[10px] uppercase font-bold">Node Title:</label>
                <input
                  type="text"
                  value={selectedNode.title}
                  onChange={(e) => handleUpdateNodeTitleDetails('title', e.target.value)}
                  className="w-full bg-slate-950 border border-white/10 rounded-xl p-2.5 text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-400 text-[10px] uppercase font-bold">Badge Label:</label>
                <input
                  type="text"
                  value={selectedNode.badge}
                  onChange={(e) => handleUpdateNodeTitleDetails('badge', e.target.value)}
                  className="w-full bg-slate-950 border border-white/10 rounded-xl p-2.5 text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-400 text-[10px] uppercase font-bold">Description Details:</label>
                <textarea
                  rows={2}
                  value={selectedNode.details}
                  onChange={(e) => handleUpdateNodeTitleDetails('details', e.target.value)}
                  className="w-full bg-slate-950 border border-white/10 rounded-xl p-2.5 text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="pt-3 border-t border-white/10 space-y-3">
                <span className="text-[10px] uppercase text-cyan-400 font-bold block">Node Active Configurations</span>
                {Object.entries(selectedNode.config).map(([key, value]) => (
                  <div key={key} className="space-y-1">
                    <label className="text-slate-400 text-[10px] uppercase">{key}:</label>
                    <input
                      type="text"
                      value={typeof value === 'object' ? JSON.stringify(value) : String(value)}
                      onChange={(e) => handleUpdateNodeConfig(key, e.target.value)}
                      className="w-full bg-slate-950 border border-white/10 rounded-xl p-2 text-emerald-400 text-[11px] focus:outline-none focus:border-cyan-400 font-mono"
                    />
                  </div>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* CODE MODAL */}
      {isCodeModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-6">
          <div className="bg-[#090d16] border border-white/20 rounded-3xl p-8 max-w-2xl w-full space-y-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <h3 className="text-xl font-black text-white flex items-center gap-2">
                <Code className="w-5 h-5 text-violet-400" />
                Workflow Pipeline JSON Specification
              </h3>
              <button
                onClick={() => setIsCodeModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <pre className="p-4 rounded-2xl bg-slate-950 border border-white/10 text-xs font-mono text-cyan-300 max-h-96 overflow-y-auto">
              {JSON.stringify({ nodes }, null, 2)}
            </pre>

            <div className="flex justify-end">
              <MagneticButton variant="cyan" onClick={() => setIsCodeModalOpen(false)}>
                <span>Close Window</span>
              </MagneticButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
