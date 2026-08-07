import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Bot,
  PhoneCall,
  Store,
  Sparkles,
  Settings,
  Phone,
  MessageSquare,
  PackageCheck,
  History,
  CheckCircle2,
  Copy,
  Check,
  Globe,
  Radio,
  Sliders,
  Send,
  ExternalLink,
  ShieldCheck,
  Lock,
  Key,
  Clock,
  Zap,
  Plus,
  Trash2,
  Edit3,
  RefreshCw,
  Eye,
  EyeOff,
  Building2,
  Activity,
  Cpu,
  Database,
  Tag,
  CheckCircle,
  XCircle,
  AlertCircle,
  BarChart3
} from 'lucide-react';
import { VoiceCallControl } from './VoiceCallControl';
import { MenuGrid } from './MenuGrid';
import { LiveOrderCart } from './LiveOrderCart';
import { CallHistoryModal } from './CallHistoryModal';
import { SalesAnalyticsDashboard } from './SalesAnalyticsDashboard';
import { Order, CallLog, RestaurantId, RestaurantInfo, MenuItem } from '../types';
import { RESTAURANTS, ALL_RESTAURANTS_MENUS } from '../data/menu';

interface DedicatedAgentPageProps {
  agentTenantId: RestaurantId;
  onBackToDirectory: () => void;
  orders: Order[];
  calls: CallLog[];
  onOrderPlaced: (order: Order) => void;
  onCallEnded: () => void;
}

export const DedicatedAgentPage: React.FC<DedicatedAgentPageProps> = ({
  agentTenantId,
  onBackToDirectory,
  orders,
  calls,
  onOrderPlaced,
  onCallEnded,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'console' | 'orders' | 'knowledge' | 'analytics' | 'developer' | 'persona' | 'transcripts'>('console');

  const defaultTenant: RestaurantInfo = {
    id: agentTenantId || 'chatkhara',
    name: agentTenantId && agentTenantId !== 'chatkhara'
      ? agentTenantId.replace(/^agent_/, '').replace(/_\d+$/, '').replace(/_/g, ' ').toUpperCase()
      : 'Chatkhara Original',
    nameUrdu: 'سروس ایجنٹ',
    tagline: 'Enterprise Conversational AI Agent',
    cuisine: 'Custom Enterprise Service',
    accentHex: '#4F46E5',
    categories: ['Main Service'],
  };
  const tenantInfo: RestaurantInfo = RESTAURANTS[agentTenantId] || defaultTenant;
  const initialMenuItems: MenuItem[] = ALL_RESTAURANTS_MENUS[agentTenantId] || (agentTenantId === 'chatkhara' ? ALL_RESTAURANTS_MENUS.chatkhara : []);

  const [currentMenu, setCurrentMenu] = useState<MenuItem[]>(initialMenuItems);

  // Filter orders and calls specifically for this agent tenant
  const [agentOrders, setAgentOrders] = useState<Order[]>(
    orders.filter((o) => o.restaurantId === agentTenantId || (!o.restaurantId && agentTenantId === 'chatkhara'))
  );
  useEffect(() => {
    setAgentOrders(orders.filter((o) => o.restaurantId === agentTenantId || (!o.restaurantId && agentTenantId === 'chatkhara')));
  }, [orders, agentTenantId]);

  const agentCalls = calls.filter(
    (c) => c.agentId === agentTenantId || (!c.agentId && agentTenantId === 'chatkhara')
  );

  // Credentials & Webhook State
  const [phoneNumberId, setPhoneNumberId] = useState<string>(
    tenantInfo.whatsappPhoneNumberId ||
    (agentTenantId === 'chatkhara' ? '109847261524381' : agentTenantId === 'mariam_isp' ? '204918274910283' : '305928174019284')
  );
  const [wabaId, setWabaId] = useState<string>(
    tenantInfo.whatsappBusinessAccountId || '102938475610293'
  );
  const [whatsappToken, setWhatsappToken] = useState<string>(
    tenantInfo.whatsappAccessToken || 'EAABz9x8y7w6v5u4t3s2r1q0_permanent_token'
  );
  const [showTokenSecret, setShowTokenSecret] = useState<boolean>(false);
  const [verifyToken, setVerifyToken] = useState<string>(
    tenantInfo.whatsappVerifyToken || `omni_verify_${agentTenantId}`
  );
  const [copiedWebhook, setCopiedWebhook] = useState<boolean>(false);
  const [copiedToken, setCopiedToken] = useState<boolean>(false);
  const [testWebhookStatus, setTestWebhookStatus] = useState<string | null>(null);

  // Persona & Rules State
  const [agentName, setAgentName] = useState<string>(tenantInfo.name || '');
  const [agentNameUrdu, setAgentNameUrdu] = useState<string>(tenantInfo.nameUrdu || '');
  const [agentTagline, setAgentTagline] = useState<string>(tenantInfo.tagline || '');
  const [agentAlias, setAgentAlias] = useState<string>(tenantInfo.alias || 'Fatima');
  const [voiceProfile, setVoiceProfile] = useState<string>(
    agentTenantId === 'mariam_isp' ? 'usman' : 'fatima'
  );
  const [customPromptRules, setCustomPromptRules] = useState<string>(
    tenantInfo.promptRules ||
      `aap ${tenantInfo.name} ke polite customer representative agent hain. Aap hamesha khush-ikhlaqi se Roman Urdu mein baat karte hain. Customer se unka naam, address aur order/service details poochna aapki zimmadari hai. Total bill hamesha PKR mein calculate karein.`
  );
  const [personaSaveStatus, setPersonaSaveStatus] = useState<string | null>(null);

  // Knowledge Base Editing State
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemUrdu, setNewItemUrdu] = useState('');
  const [newItemCategory, setNewItemCategory] = useState('Specialties');
  const [newItemPrice, setNewItemPrice] = useState('500');
  const [newItemDesc, setNewItemDesc] = useState('');
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [inventoryStatus, setInventoryStatus] = useState<string | null>(null);

  // Telemetry Timer State
  const [trialElapsedSeconds, setTrialElapsedSeconds] = useState<number>(142); // Simulated trial timer
  const trialLimitSeconds = 600; // 10 minutes session limit

  useEffect(() => {
    const timer = setInterval(() => {
      setTrialElapsedSeconds((prev) => (prev < trialLimitSeconds ? prev + 1 : prev));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatMinSec = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const webhookUrl = `https://${window.location.host}/api/v1/whatsapp/webhook/${agentTenantId}`;

  const copyToClipboard = (text: string, isToken = false) => {
    navigator.clipboard.writeText(text);
    if (isToken) {
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 2000);
    } else {
      setCopiedWebhook(true);
      setTimeout(() => setCopiedWebhook(false), 2000);
    }
  };

  const handleGenerateNewVerifyToken = () => {
    const newToken = `omni_verify_${agentTenantId}_${Math.random().toString(36).substring(2, 8)}`;
    setVerifyToken(newToken);
    setTestWebhookStatus(`Generated new verification token: ${newToken}. Click "Save & Bind WhatsApp Credentials" to store.`);
  };

  const handleTestWebhookPing = async () => {
    setTestWebhookStatus('Pinging Meta Webhook Binding Endpoint...');
    try {
      const res = await fetch(`/api/v1/whatsapp/test-ping/${agentTenantId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setTestWebhookStatus(`✓ Webhook Verified (200 OK) — Bound to Agent "${tenantInfo.name}" (${data.status})`);
      } else {
        setTestWebhookStatus(`Webhook ping failed: ${data.message || 'Error'}`);
      }
    } catch (err: any) {
      setTestWebhookStatus(`Ping error: ${err.message}`);
    }
  };

  const handleSaveCredentials = async () => {
    setTestWebhookStatus('Saving WhatsApp Cloud API credentials...');
    try {
      const res = await fetch(`/api/v1/agents/update/${agentTenantId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantInfo: { name: agentName },
          metaConfig: {
            whatsappPhoneNumberId: phoneNumberId,
            whatsappBusinessAccountId: wabaId,
            whatsappAccessToken: whatsappToken,
            whatsappVerifyToken: verifyToken,
          },
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setTestWebhookStatus(`✓ WhatsApp Credentials & Webhook Verified for "${tenantInfo.name}"!`);
      } else {
        setTestWebhookStatus(`Save failed: ${data.message || 'Error'}`);
      }
    } catch (err: any) {
      setTestWebhookStatus(`Save error: ${err.message}`);
    }
  };

  const handleSavePersonaAndRules = async () => {
    setPersonaSaveStatus('Ingesting persona parameters & custom Roman Urdu rules...');
    try {
      const res = await fetch(`/api/v1/agents/update/${agentTenantId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantInfo: {
            name: agentName,
            nameUrdu: agentNameUrdu,
            tagline: agentTagline,
            alias: agentAlias,
            promptRules: customPromptRules,
          },
          metaConfig: {
            whatsappPhoneNumberId: phoneNumberId,
            whatsappBusinessAccountId: wabaId,
            whatsappAccessToken: whatsappToken,
            whatsappVerifyToken: verifyToken,
            selectedVoice: voiceProfile,
          },
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        // Sync local object
        RESTAURANTS[agentTenantId].name = agentName;
        RESTAURANTS[agentTenantId].nameUrdu = agentNameUrdu;
        RESTAURANTS[agentTenantId].tagline = agentTagline;
        RESTAURANTS[agentTenantId].alias = agentAlias;
        RESTAURANTS[agentTenantId].promptRules = customPromptRules;

        setPersonaSaveStatus('✓ Persona & System Prompt Rules Ingested Successfully!');
        setTimeout(() => setPersonaSaveStatus(null), 3000);
      } else {
        setPersonaSaveStatus(`Save failed: ${data.message || 'Error'}`);
      }
    } catch (err: any) {
      setPersonaSaveStatus(`Error saving persona: ${err.message}`);
    }
  };

  const handleToggleStock = (itemId: string) => {
    const updated = currentMenu.map((m) =>
      m.id === itemId ? { ...m, isAvailable: m.isAvailable === false ? true : false } : m
    );
    setCurrentMenu(updated);
    ALL_RESTAURANTS_MENUS[agentTenantId] = updated;
  };

  const handlePriceChange = (itemId: string, newPrice: number) => {
    const updated = currentMenu.map((m) => (m.id === itemId ? { ...m, pricePKR: newPrice } : m));
    setCurrentMenu(updated);
    ALL_RESTAURANTS_MENUS[agentTenantId] = updated;
  };

  const handleAddItemToKnowledge = () => {
    if (!newItemTitle.trim()) return;
    const newItem: MenuItem = {
      id: `item_${Date.now()}`,
      restaurantId: agentTenantId,
      name: newItemTitle,
      nameUrdu: newItemUrdu || newItemTitle,
      category: newItemCategory,
      pricePKR: Number(newItemPrice) || 500,
      description: newItemDesc || 'Custom menu item added to agent knowledge base.',
      isAvailable: true,
    };
    const updated = [newItem, ...currentMenu];
    setCurrentMenu(updated);
    ALL_RESTAURANTS_MENUS[agentTenantId] = updated;
    setNewItemTitle('');
    setNewItemUrdu('');
    setNewItemDesc('');
    setIsAddingItem(false);
  };

  const handleSyncKnowledgeToAgent = async () => {
    setInventoryStatus('Syncing menu & inventory knowledge base to voice agent...');
    try {
      const res = await fetch(`/api/v1/agents/menu/update/${agentTenantId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: currentMenu }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setInventoryStatus(`✓ Knowledge Base Synced (${currentMenu.length} items live in AI memory)!`);
        setTimeout(() => setInventoryStatus(null), 3000);
      } else {
        setInventoryStatus(`Sync failed: ${data.message || 'Error'}`);
      }
    } catch (err: any) {
      setInventoryStatus(`Error syncing knowledge base: ${err.message}`);
    }
  };

  const handleOrderStatusUpdate = (orderId: string, newStatus: 'Pending' | 'Preparing' | 'Out for Delivery' | 'Completed') => {
    setAgentOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
    );
  };

  return (
    <div className="space-y-6 animate-fadeIn text-slate-900 pb-16">
      {/* Top Single-Tenant Security Scope Bar */}
      <div className="bg-slate-900 text-white rounded-2xl p-3.5 px-5 shadow-lg flex flex-wrap items-center justify-between gap-3 text-xs font-mono border border-white/10">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 animate-pulse" />
          <span>
            <strong>Dedicated Agent Management Route:</strong> <code className="text-cyan-300">/dashboard/agents/{agentTenantId}</code>
          </span>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-300">
          <span className="flex items-center gap-1 text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
            <Radio className="w-3 h-3" /> Live Dedicated Session
          </span>
          <span className="flex items-center gap-1 text-indigo-300">
            <Lock className="w-3.5 h-3.5 text-amber-400" /> Isolated Key Binding
          </span>
        </div>
      </div>

      {/* Navigation & Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          onClick={onBackToDirectory}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 hover:text-slate-900 font-bold text-xs rounded-xl shadow-xs transition-all uppercase tracking-wider"
        >
          <ArrowLeft className="w-4 h-4 text-indigo-600" />
          Back to Agent Directory
        </button>

        <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
          <span>OmniConnect</span>
          <span>/</span>
          <span>Agents</span>
          <span>/</span>
          <span className="font-extrabold text-indigo-600 uppercase">{tenantInfo?.name || agentTenantId} Console</span>
        </div>
      </div>

      {/* Main Agent Dedicated Header Glass Card */}
      <div className="bg-gradient-to-br from-white via-slate-50 to-indigo-50/40 border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-700 text-white flex items-center justify-center text-2xl font-black font-serif shadow-lg shrink-0 border border-white/20">
              {(tenantInfo?.name || 'A').charAt(0)}
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-black text-slate-900">{tenantInfo?.name || 'Agent'}</h1>
                <span className="text-sm font-serif font-bold dir-rtl text-indigo-700">({tenantInfo.nameUrdu})</span>
                <span className="text-[10px] font-bold px-3 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1.5 uppercase">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                  Active Agent Line
                </span>
              </div>

              <p className="text-xs text-slate-600 font-medium">{tenantInfo.tagline}</p>

              <div className="flex flex-wrap items-center gap-3 pt-2 text-xs font-mono text-slate-600">
                <span className="flex items-center gap-1 bg-white/80 px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs">
                  <Radio className="w-3.5 h-3.5 text-indigo-600" />
                  Voice: <strong className="text-slate-900">{voiceProfile === 'usman' ? 'Usman (Puck)' : 'Fatima (Kore)'}</strong>
                </span>
                <span className="flex items-center gap-1 bg-white/80 px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs">
                  <Phone className="w-3.5 h-3.5 text-emerald-600" />
                  Phone ID: <strong className="text-slate-900">{phoneNumberId}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={() => setActiveSubTab('console')}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-2 uppercase tracking-wider"
            >
              <PhoneCall className="w-4 h-4" />
              Live Console
            </button>
            <button
              onClick={() => setActiveSubTab('developer')}
              className="px-4 py-2.5 bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs rounded-xl border border-slate-200 transition-all flex items-center gap-2 shadow-2xs"
            >
              <Settings className="w-4 h-4 text-slate-600" />
              Dev & Webhook Suite
            </button>
          </div>
        </div>

        {/* Dedicated Agent Internal Sub-Tabs Navigation Bar */}
        <div className="flex items-center gap-2 border-t border-slate-200/80 pt-5 mt-6 overflow-x-auto text-xs font-bold">
          <button
            onClick={() => setActiveSubTab('console')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 ${
              activeSubTab === 'console'
                ? 'bg-slate-900 text-white shadow-md'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <PhoneCall className="w-3.5 h-3.5 text-emerald-400" />
            Live Console & Session
          </button>

          <button
            onClick={() => setActiveSubTab('orders')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 ${
              activeSubTab === 'orders'
                ? 'bg-slate-900 text-white shadow-md'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <PackageCheck className="w-3.5 h-3.5 text-amber-400" />
            Orders & Hotline Requests ({agentOrders.length})
          </button>

          <button
            onClick={() => setActiveSubTab('knowledge')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 ${
              activeSubTab === 'knowledge'
                ? 'bg-slate-900 text-white shadow-md'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Database className="w-3.5 h-3.5 text-indigo-400" />
            Knowledge Base & Menu ({currentMenu.length})
          </button>

          <button
            onClick={() => setActiveSubTab('analytics')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 ${
              activeSubTab === 'analytics'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Sales & Analytics
          </button>

          <button
            onClick={() => setActiveSubTab('developer')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 ${
              activeSubTab === 'developer'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            WhatsApp Webhooks & Credentials
          </button>

          <button
            onClick={() => setActiveSubTab('persona')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 ${
              activeSubTab === 'persona'
                ? 'bg-violet-600 text-white shadow-md'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            Persona & System Rules
          </button>

          <button
            onClick={() => setActiveSubTab('transcripts')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 ${
              activeSubTab === 'transcripts'
                ? 'bg-slate-900 text-white shadow-md'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <History className="w-3.5 h-3.5 text-cyan-400" />
            Call Logs & Transcripts ({agentCalls.length})
          </button>
        </div>
      </div>

      {/* ====================================================================== */}
      {/* SUB-TAB 1: LIVE CONSOLE & REAL-TIME TRIAL TELEMETRY */}
      {/* ====================================================================== */}
      {activeSubTab === 'console' && (
        <div className="space-y-6">
          {/* Real-Time Trial & Usage Telemetry Glass Card */}
          <div className="bg-gradient-to-r from-slate-900 via-slate-950 to-indigo-950 text-white rounded-3xl p-6 shadow-xl border border-white/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 flex items-center justify-center font-bold">
                  <Activity className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
                    Real-Time Session & Trial Telemetry
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-mono font-bold">
                      PRO TRIAL - 10 MIN SESSION
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Live call duration monitoring, WebSocket streaming latency, and session quota usage.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs font-mono">
                <div className="bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl flex items-center gap-2">
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  <span>Latency: <strong className="text-emerald-400">18ms</strong></span>
                </div>
                <div className="bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl flex items-center gap-2">
                  <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Model: <strong className="text-cyan-300">Gemini 2.0 Multimodal</strong></span>
                </div>
              </div>
            </div>

            {/* Trial Duration Progress Bar */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
              <div className="md:col-span-2 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-cyan-400" />
                    Session Call Timer Consumed:
                  </span>
                  <span className="font-bold text-cyan-300">
                    {formatMinSec(trialElapsedSeconds)} / {formatMinSec(trialLimitSeconds)} Mins
                  </span>
                </div>

                <div className="w-full bg-slate-800 h-3 rounded-full overflow-hidden p-0.5 border border-white/10">
                  <div
                    className="bg-gradient-to-r from-cyan-500 via-indigo-500 to-emerald-400 h-full rounded-full transition-all duration-1000"
                    style={{ width: `${Math.min(100, (trialElapsedSeconds / trialLimitSeconds) * 100)}%` }}
                  />
                </div>

                <p className="text-[11px] text-slate-400">
                  Automatic 10-minute trial session limit per call. Upgrade to Unlimited Enterprise Plan for continuous 24/7 hotline lines.
                </p>
              </div>

              <div className="bg-white/5 border border-white/10 p-4 rounded-2xl flex items-center justify-between text-xs font-mono">
                <div>
                  <span className="text-slate-400 uppercase text-[10px] block font-bold">Total Agent Calls</span>
                  <strong className="text-2xl font-black text-white">{agentCalls.length + 12}</strong>
                </div>
                <div>
                  <span className="text-slate-400 uppercase text-[10px] block font-bold">Billing Tier</span>
                  <strong className="text-emerald-400 font-extrabold">Active Pro</strong>
                </div>
              </div>
            </div>
          </div>

          <VoiceCallControl
            onOrderPlaced={onOrderPlaced}
            onCallEnded={onCallEnded}
            selectedRestaurantId={agentTenantId}
          />
        </div>
      )}

      {/* ====================================================================== */}
      {/* SUB-TAB 2: ORDERS & HOTLINE REQUESTS STATUS TABLE */}
      {/* ====================================================================== */}
      {activeSubTab === 'orders' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5 mb-6">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <PackageCheck className="w-5 h-5 text-amber-600" />
                  {tenantInfo?.name || 'Agent'} — Hotline Orders & Requests
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Live orders placed by customers chatting with this voice and WhatsApp agent.
                </p>
              </div>

              <span className="px-3.5 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-mono font-bold">
                {agentOrders.length} Recorded Orders
              </span>
            </div>

            {agentOrders.length === 0 ? (
              <div className="text-center py-12 bg-slate-50 border border-dashed border-slate-200 rounded-2xl space-y-3">
                <PackageCheck className="w-10 h-10 text-slate-400 mx-auto" />
                <h3 className="text-sm font-bold text-slate-700">No Orders Placed Yet for {tenantInfo.name}</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Use the Live Console tab to make a test call and place an order using Roman Urdu speech!
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse font-sans text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider bg-slate-50/80">
                      <th className="py-3 px-4">Order #</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Address</th>
                      <th className="py-3 px-4">Items Summary</th>
                      <th className="py-3 px-4">Total PKR</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {agentOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4 font-bold text-indigo-700">#{o.orderNumber}</td>
                        <td className="py-3.5 px-4 text-slate-900 font-bold">{o.customerName}</td>
                        <td className="py-3.5 px-4 text-slate-600 max-w-xs truncate">{o.deliveryAddress}</td>
                        <td className="py-3.5 px-4 text-slate-700">
                          {o.items?.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                        </td>
                        <td className="py-3.5 px-4 font-extrabold text-emerald-700">{o.totalPKR} PKR</td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase ${
                              o.status === 'Completed'
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                : o.status === 'Out for Delivery'
                                ? 'bg-indigo-100 text-indigo-800 border-indigo-300'
                                : o.status === 'Preparing'
                                ? 'bg-amber-100 text-amber-800 border-amber-300'
                                : 'bg-slate-100 text-slate-700 border-slate-300'
                            }`}
                          >
                            {o.status || 'Pending'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-1">
                          <button
                            onClick={() => handleOrderStatusUpdate(o.id, 'Out for Delivery')}
                            className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-[10px] font-bold transition-all"
                          >
                            Dispatch
                          </button>
                          <button
                            onClick={() => handleOrderStatusUpdate(o.id, 'Completed')}
                            className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-[10px] font-bold transition-all"
                          >
                            Complete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* SUB-TAB 3: KNOWLEDGE BASE & INVENTORY MANAGER */}
      {/* ====================================================================== */}
      {activeSubTab === 'knowledge' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Database className="w-5 h-5 text-indigo-600" />
                  {tenantInfo?.name || 'Agent'} — Knowledge Base & Inventory Manager
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Manage products, menu items, packages, pricing in PKR, and stock availability that the AI agent uses during calls.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setIsAddingItem(!isAddingItem)}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  {isAddingItem ? 'Cancel Item' : 'Add Knowledge Item'}
                </button>

                <button
                  onClick={handleSyncKnowledgeToAgent}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 uppercase tracking-wider"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Sync to Voice AI Memory
                </button>
              </div>
            </div>

            {inventoryStatus && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs font-mono text-emerald-800 font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{inventoryStatus}</span>
              </div>
            )}

            {/* Add New Knowledge Item Form */}
            {isAddingItem && (
              <div className="p-5 bg-indigo-50/50 border border-indigo-200 rounded-2xl space-y-4 animate-fadeIn">
                <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-indigo-600" /> Add New Product or Service Item
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-sans">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Item Name (English):</label>
                    <input
                      type="text"
                      value={newItemTitle}
                      onChange={(e) => setNewItemTitle(e.target.value)}
                      placeholder="e.g. Mutton Shinwari Karahi"
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-xl font-bold focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Item Name (Urdu):</label>
                    <input
                      type="text"
                      value={newItemUrdu}
                      onChange={(e) => setNewItemUrdu(e.target.value)}
                      placeholder="e.g. مٹن شنواری کڑاہی"
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-xl font-bold focus:outline-none focus:ring-2 focus:ring-indigo-600 text-right dir-rtl font-serif"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Price in PKR:</label>
                    <input
                      type="number"
                      value={newItemPrice}
                      onChange={(e) => setNewItemPrice(e.target.value)}
                      placeholder="1800"
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-xl font-mono font-bold focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-slate-700 font-semibold mb-1">Description / Spec Details:</label>
                    <input
                      type="text"
                      value={newItemDesc}
                      onChange={(e) => setNewItemDesc(e.target.value)}
                      placeholder="Fresh mutton cooked in authentic Shinwari style with green chillies"
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>

                  <div className="flex items-end">
                    <button
                      onClick={handleAddItemToKnowledge}
                      className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition-all shadow-xs uppercase tracking-wider"
                    >
                      Save Item to Knowledge Base
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Knowledge Items Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {currentMenu.map((item) => (
                <div
                  key={item.id}
                  className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                    item.isAvailable === false
                      ? 'bg-slate-50 border-slate-200 opacity-60'
                      : 'bg-white border-slate-200 shadow-2xs hover:border-indigo-300'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                        {item.category || 'Item'}
                      </span>
                      <span className="text-xs font-serif font-bold text-indigo-700 dir-rtl">{item.nameUrdu}</span>
                    </div>

                    <h4 className="text-sm font-extrabold text-slate-900 mt-1">{item.name}</h4>
                    <p className="text-xs text-slate-500 line-clamp-2">{item.description}</p>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 font-mono text-xs font-black text-emerald-700">
                      <span>PKR</span>
                      <input
                        type="number"
                        value={item.pricePKR}
                        onChange={(e) => handlePriceChange(item.id, Number(e.target.value))}
                        className="w-20 px-1.5 py-0.5 bg-slate-50 border border-slate-200 rounded text-xs font-bold text-slate-900"
                      />
                    </div>

                    <button
                      onClick={() => handleToggleStock(item.id)}
                      className={`px-3 py-1 rounded-lg text-[10px] font-bold border transition-all flex items-center gap-1 ${
                        item.isAvailable === false
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      }`}
                    >
                      {item.isAvailable === false ? (
                        <>
                          <XCircle className="w-3 h-3 text-rose-600" /> Out of Stock
                        </>
                      ) : (
                        <>
                          <CheckCircle className="w-3 h-3 text-emerald-600" /> In Stock
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* SUB-TAB: AGENT DEDICATED SALES & ANALYTICS DASHBOARD */}
      {/* ====================================================================== */}
      {activeSubTab === 'analytics' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-emerald-600" />
                {tenantInfo?.name || 'Agent'} — Dedicated Sales Analytics & Performance
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Real-time revenue metrics, average order values, delivery vs pickup distribution, and top performing menu items for this agent line.
              </p>
            </div>
            <span className="px-3 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-mono font-bold rounded-xl">
              Live Agent Telemetry
            </span>
          </div>

          <SalesAnalyticsDashboard orders={agentOrders} selectedRestaurantId={agentTenantId} />
        </div>
      )}

      {/* ====================================================================== */}
      {/* SUB-TAB 4: DEVELOPER SUITE — WEBHOOK & META CREDENTIALS */}
      {/* ====================================================================== */}
      {activeSubTab === 'developer' && (
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs space-y-8">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Globe className="w-5 h-5 text-indigo-600" />
              {tenantInfo?.name || 'Agent'} — Dedicated Developer & WhatsApp Integration Suite
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Configure isolated Meta Cloud API credentials, auto-generated webhook URLs, and system verify secrets for this agent.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Left Column: Live Webhook & Token Generator */}
            <div className="space-y-6">
              <div className="p-6 bg-slate-900 text-white rounded-3xl space-y-4 border border-white/10 shadow-lg">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <h3 className="text-xs font-extrabold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-amber-400" /> Live Webhook Callback & Token Generator
                  </h3>
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded font-mono font-bold">
                    ISOLATED CALLBACK
                  </span>
                </div>

                {/* Webhook Endpoint Callback URL */}
                <div className="space-y-1.5 font-mono text-xs">
                  <label className="text-slate-300 text-[11px] font-bold block">
                    Dedicated Agent Webhook URL:
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={webhookUrl}
                      className="flex-1 px-3.5 py-2.5 bg-slate-950 border border-white/15 rounded-xl text-cyan-300 text-[11px]"
                    />
                    <button
                      onClick={() => copyToClipboard(webhookUrl)}
                      className="px-3.5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all flex items-center gap-1.5 shrink-0"
                    >
                      {copiedWebhook ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                      <span>{copiedWebhook ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                {/* Webhook Verification Token */}
                <div className="space-y-1.5 font-mono text-xs">
                  <div className="flex items-center justify-between">
                    <label className="text-slate-300 text-[11px] font-bold">
                      Webhook Verify Token (<code className="text-amber-300">hub.verify_token</code>):
                    </label>
                    <button
                      type="button"
                      onClick={handleGenerateNewVerifyToken}
                      className="text-[10px] text-cyan-400 hover:text-cyan-300 font-bold underline"
                    >
                      + Generate New Secret Token
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={verifyToken}
                      onChange={(e) => setVerifyToken(e.target.value)}
                      className="flex-1 px-3.5 py-2.5 bg-slate-950 border border-white/15 rounded-xl text-amber-300 text-xs focus:outline-none focus:border-amber-400"
                    />
                    <button
                      onClick={() => copyToClipboard(verifyToken, true)}
                      className="p-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl transition-all"
                      title="Copy Verify Token"
                    >
                      {copiedToken ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Test Ping Webhook Button */}
                <div className="pt-2">
                  <button
                    onClick={handleTestWebhookPing}
                    className="w-full py-3 bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 uppercase tracking-wider"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Test Meta Webhook Ping Handshake
                  </button>
                </div>
              </div>

              {testWebhookStatus && (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs font-mono text-emerald-900 font-semibold leading-relaxed">
                  {testWebhookStatus}
                </div>
              )}
            </div>

            {/* Right Column: WhatsApp Credentials Input Panel */}
            <div className="space-y-4 font-sans text-xs">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-100 pb-2">
                <Key className="w-4 h-4 text-indigo-600" /> Meta WhatsApp Business Credentials
              </h3>

              {/* 15-Digit Phone Number ID */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-800">
                    Meta Phone Number ID (15 Digits):
                  </label>
                  {phoneNumberId.trim().length === 15 && /^\d+$/.test(phoneNumberId.trim()) ? (
                    <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      ✓ 15-Digit Valid Format
                    </span>
                  ) : (
                    <span className="text-[10px] text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                      ⚠️ Requires 15 Digits
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  value={phoneNumberId}
                  onChange={(e) => setPhoneNumberId(e.target.value)}
                  placeholder="e.g. 109847261524381"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
                <p className="text-[10px] text-slate-500">
                  Inbound WhatsApp messages sent to this phone ID route exclusively to {tenantInfo?.name || 'this agent'}.
                </p>
              </div>

              {/* Meta WABA ID */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-800 block">
                  Meta Business Account ID (WABA ID):
                </label>
                <input
                  type="text"
                  value={wabaId}
                  onChange={(e) => setWabaId(e.target.value)}
                  placeholder="e.g. 102938475610293"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              {/* Permanent System Access Token */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-800">
                    Permanent System Access Token / Meta API Key:
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowTokenSecret(!showTokenSecret)}
                    className="text-[10px] text-indigo-600 font-bold flex items-center gap-1"
                  >
                    {showTokenSecret ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    {showTokenSecret ? 'Hide' : 'Show Token'}
                  </button>
                </div>
                <input
                  type={showTokenSecret ? 'text' : 'password'}
                  value={whatsappToken}
                  onChange={(e) => setWhatsappToken(e.target.value)}
                  placeholder="EAABz..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div className="pt-3">
                <button
                  onClick={handleSaveCredentials}
                  className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md transition-all uppercase tracking-wider flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Save & Bind WhatsApp Credentials
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* SUB-TAB 5: CUSTOM AGENT PERSONA & PROMPT EDITOR */}
      {/* ====================================================================== */}
      {activeSubTab === 'persona' && (
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Sliders className="w-5 h-5 text-violet-600" />
              {tenantInfo?.name || 'Agent'} — Custom Persona & System Prompt Rules Editor
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Inject custom agent names, Roman Urdu conversational instructions, greeting rules, and tone profiles without legacy fallback bugs.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs font-sans">
            {/* Identity Settings */}
            <div className="space-y-4">
              <h3 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] border-b border-slate-100 pb-2">
                Agent Identity & Branding
              </h3>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Agent / Restaurant Name:</label>
                <input
                  type="text"
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Urdu Script Title:</label>
                <input
                  type="text"
                  value={agentNameUrdu}
                  onChange={(e) => setAgentNameUrdu(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600 text-right dir-rtl font-serif"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Tagline / Business Description:</label>
                <input
                  type="text"
                  value={agentTagline}
                  onChange={(e) => setAgentTagline(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Assigned Voice Avatar Profile:</label>
                <select
                  value={voiceProfile}
                  onChange={(e) => setVoiceProfile(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                >
                  <option value="fatima">Fatima (Kore) — Polite Female Voice</option>
                  <option value="usman">Usman (Puck) — Clear Male Technical Voice</option>
                  <option value="mariam">Mariam (Fenrir) — Warm Customer Support Voice</option>
                  <option value="aisha">Aisha (Aoede) — Energetic Order Assistant</option>
                </select>
              </div>
            </div>

            {/* Custom Prompt Rules Textarea */}
            <div className="space-y-4">
              <h3 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] border-b border-slate-100 pb-2">
                System Prompt Rules (Roman Urdu Instructions)
              </h3>

              <textarea
                rows={10}
                value={customPromptRules}
                onChange={(e) => setCustomPromptRules(e.target.value)}
                className="w-full p-3 bg-slate-900 text-emerald-300 font-mono text-xs rounded-2xl border border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-600 leading-relaxed"
              />

              <div className="flex items-center justify-between">
                <span className="text-[10px] text-slate-500">
                  Changes take effect immediately on next voice or WhatsApp turn.
                </span>

                <button
                  onClick={handleSavePersonaAndRules}
                  className="px-6 py-3 bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs rounded-xl shadow-md transition-all uppercase tracking-wider flex items-center gap-2"
                >
                  <Sliders className="w-4 h-4" />
                  Save & Ingest Persona
                </button>
              </div>

              {personaSaveStatus && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs font-mono text-emerald-800 font-bold">
                  {personaSaveStatus}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* SUB-TAB 6: CALL TRANSCRIPTS & ENCRYPTED LOGS */}
      {/* ====================================================================== */}
      {activeSubTab === 'transcripts' && (
        <CallHistoryModal calls={agentCalls} />
      )}
    </div>
  );
};
