import React, { useState, useEffect } from 'react';
import { PhoneCall, Network, Server, Cpu, Activity, RefreshCw, Send, CheckCircle2, AlertCircle, FileText, Globe, Radio } from 'lucide-react';
import { BpoAuditLog, BpoCampaign } from '../types';

interface PbxStatus {
  sipTrunk: string;
  avgLatencyMs: number;
  mosScore: number;
  activeChannels: number;
  concurrentCapacity: number;
  bpoAuditLogs: BpoAuditLog[];
}

export const BpoIntegrationPanel: React.FC = () => {
  const [pbxStatus, setPbxStatus] = useState<PbxStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [simulatedCaller, setSimulatedCaller] = useState<string>('+923009876543');
  const [selectedEventType, setSelectedEventType] = useState<string>('SIP_INVITE');
  const [testResult, setTestResult] = useState<string | null>(null);
  const [activeTabSub, setActiveTabSub] = useState<'logs' | 'campaigns' | 'code'>('logs');

  const campaigns: BpoCampaign[] = [
    {
      id: 'camp-chatkhara-voice',
      name: 'Chatkhara Original Voice Helpline',
      tenant: 'Chatkhara Original',
      status: 'LIVE_ACTIVE',
      sipURI: 'sip:chatkhara@omniconnect.bpo.pakistan',
      defaultAgent: 'fatima',
    },
    {
      id: 'camp-mariam-isp',
      name: 'Mariam ISP & Broadband Customer Care',
      tenant: 'Mariam ISP',
      status: 'LIVE_ACTIVE',
      sipURI: 'sip:isp-support@omniconnect.bpo.pakistan',
      defaultAgent: 'mariam',
    },
    {
      id: 'camp-nomnosh-hotline',
      name: 'Nom Nosh Quick Orders Hotline',
      tenant: 'Nom Nosh Kitchen',
      status: 'LIVE_ACTIVE',
      sipURI: 'sip:orders@omniconnect.bpo.pakistan',
      defaultAgent: 'aisha',
    },
  ];

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/telephony/status');
      if (res.ok) {
        const contentType = res.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const data = await res.json();
          setPbxStatus(data);
        }
      }
    } catch (err) {
      console.error('Failed to fetch PBX telephony status:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 8000);
    return () => clearInterval(interval);
  }, []);

  const triggerTestWebhook = async () => {
    try {
      setTestResult('Sending Telephony Webhook Event...');
      const res = await fetch('/api/v1/telephony/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          callerId: simulatedCaller,
          eventType: selectedEventType,
          agentId: 'fatima',
          tenantId: 'bpo_pakistan_hotline',
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setTestResult(`Success (200 OK): ${data.message || 'Webhook delivered'}`);
        fetchData();
      } else {
        setTestResult(`Error (${res.status}): Failed to trigger webhook`);
      }
    } catch (err: any) {
      setTestResult(`Failed: ${err.message || 'Network error'}`);
    }
  };

  const triggerCrmSyncTest = async () => {
    try {
      setTestResult('Triggering CRM Sync Webhook...');
      const res = await fetch('/api/v1/crm/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          callerId: simulatedCaller,
          agentId: 'fatima',
          tenantId: 'bpo_pakistan_hotline',
          orderId: `NN-${Math.floor(1000 + Math.random() * 9000)}`,
          customerName: 'Tariq Mehmood',
          totalPKR: 830,
          deliveryType: 'DELIVERY',
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setTestResult(`CRM Synced OK: ${data.message}`);
        fetchData();
      }
    } catch (err: any) {
      setTestResult(`Failed: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6 text-slate-900 animate-fadeIn">
      {/* Enterprise Gateway Top Banner */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
              <Network className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold text-slate-900 uppercase tracking-wider">
                  Enterprise BPO & Meta WhatsApp Telephony Gateway
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                  BPO Live Ready
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                High-concurrency SIP trunk & WhatsApp Cloud API webhook gateway with zero-lag Gemini Live voice processing
              </p>
            </div>
          </div>

          <button
            onClick={fetchData}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200 transition-all shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Telephony Status
          </button>
        </div>

        {/* Telephony Metrics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-5">
          <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
            <div className="flex items-center gap-2 text-slate-500 text-xs">
              <Radio className="w-3.5 h-3.5 text-emerald-600" />
              <span>SIP Trunk URI</span>
            </div>
            <p className="text-sm font-mono font-bold text-slate-900 mt-1 truncate">
              {pbxStatus?.sipTrunk || 'sip.omniconnect.bpo.pakistan'}
            </p>
            <span className="text-[10px] text-emerald-700 font-bold">Port 5060 • TLS / SRTP</span>
          </div>

          <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
            <div className="flex items-center gap-2 text-slate-500 text-xs">
              <Activity className="w-3.5 h-3.5 text-indigo-600" />
              <span>Audio Ping / TTFT</span>
            </div>
            <p className="text-sm font-mono font-bold text-indigo-600 mt-1">
              {pbxStatus?.avgLatencyMs || 18} ms
            </p>
            <span className="text-[10px] text-slate-500 font-medium">Zero-Lag VAD Active</span>
          </div>

          <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
            <div className="flex items-center gap-2 text-slate-500 text-xs">
              <Server className="w-3.5 h-3.5 text-cyan-600" />
              <span>Voice MOS Score</span>
            </div>
            <p className="text-sm font-mono font-bold text-cyan-700 mt-1">
              {pbxStatus?.mosScore || 4.48} / 5.0
            </p>
            <span className="text-[10px] text-slate-500 font-medium">Codec: Opus 16kHz</span>
          </div>

          <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
            <div className="flex items-center gap-2 text-slate-500 text-xs">
              <Cpu className="w-3.5 h-3.5 text-purple-600" />
              <span>Trunk Capacity</span>
            </div>
            <p className="text-sm font-mono font-bold text-purple-700 mt-1">
              {pbxStatus?.activeChannels || 0} / {pbxStatus?.concurrentCapacity || 500}
            </p>
            <span className="text-[10px] text-slate-500 font-medium">Isolated Sessions</span>
          </div>
        </div>
      </div>

      {/* Interactive Webhook Tester & Campaign Management */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Col: PBX Webhook Tester */}
        <div className="bg-white border border-slate-200 rounded-3xl p-5 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Send className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              PBX Telephony Webhook Simulator
            </h3>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Simulated Caller ID (E.164)
              </label>
              <input
                type="text"
                value={simulatedCaller}
                onChange={(e) => setSimulatedCaller(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                SIP Telephony Event Type
              </label>
              <select
                value={selectedEventType}
                onChange={(e) => setSelectedEventType(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600 font-medium"
              >
                <option value="SIP_INVITE">SIP_INVITE (Inbound Call Trigger)</option>
                <option value="DTMF_SIGNAL">DTMF_SIGNAL (Touchtone Keypress)</option>
                <option value="CALL_TERMINATED">CALL_TERMINATED (Hangup Event)</option>
                <option value="WHATSAPP_INBOUND_MSG">WHATSAPP_INBOUND_MSG (Meta Cloud API)</option>
                <option value="SIP_TRUNK_HEALTH">SIP_TRUNK_HEALTH (Heartbeat)</option>
              </select>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <button
                onClick={triggerTestWebhook}
                className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-all uppercase tracking-wider flex items-center justify-center gap-2 shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                Fire Telephony Webhook
              </button>

              <button
                onClick={triggerCrmSyncTest}
                className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl border border-slate-200 transition-all uppercase tracking-wider flex items-center justify-center gap-2"
              >
                <Globe className="w-3.5 h-3.5 text-indigo-600" />
                Test CRM Sync Webhook
              </button>
            </div>

            {testResult && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-emerald-700 break-all font-semibold">
                {testResult}
              </div>
            )}
          </div>
        </div>

        {/* Right Col: Multi-Tenant BPO Campaign Cards & Audit Logs */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-3xl p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Enterprise Telephony & Campaign Hub
              </h3>
            </div>

            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                onClick={() => setActiveTabSub('logs')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  activeTabSub === 'logs' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-600'
                }`}
              >
                Audit Stream
              </button>
              <button
                onClick={() => setActiveTabSub('campaigns')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  activeTabSub === 'campaigns' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-600'
                }`}
              >
                BPO Campaigns ({campaigns.length})
              </button>
              <button
                onClick={() => setActiveTabSub('code')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  activeTabSub === 'code' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-600'
                }`}
              >
                PBX Setup Snippet
              </button>
            </div>
          </div>

          {/* Sub-tab 1: BPO Audit Logs */}
          {activeTabSub === 'logs' && (
            <div className="space-y-3">
              <div className="max-h-[340px] overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                {pbxStatus?.bpoAuditLogs && pbxStatus.bpoAuditLogs.length > 0 ? (
                  pbxStatus.bpoAuditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              log.eventType === 'CRM_SYNC_PUSH'
                                ? 'bg-cyan-100 text-cyan-800 border border-cyan-200'
                                : log.eventType === 'SIP_INVITE'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : 'bg-purple-100 text-purple-800 border border-purple-200'
                            }`}
                          >
                            {log.eventType}
                          </span>
                          <span className="font-mono text-slate-900 font-bold">{log.callerId}</span>
                        </div>
                        <span className="text-[10px] text-slate-500 font-mono">
                          {new Date(log.timestamp).toLocaleTimeString()} • {log.latencyMs}ms
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-700 font-mono bg-white p-2 rounded-xl overflow-x-auto border border-slate-200">
                        {JSON.stringify(log.details)}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-12 text-slate-500 text-xs font-medium">
                    No telephony audit logs recorded yet. Use the Webhook Simulator to send a test event.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Sub-tab 2: Multi-Tenant BPO Campaigns */}
          {activeTabSub === 'campaigns' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[340px] overflow-y-auto pr-1">
              {campaigns.map((camp) => (
                <div key={camp.id} className="bg-slate-50 border border-slate-200 p-4 rounded-2xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 uppercase">{camp.name}</span>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                      {camp.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">Tenant: <strong className="text-slate-900">{camp.tenant}</strong></p>
                  <p className="text-xs text-slate-600">Assigned Agent: <strong className="text-indigo-600 capitalize">{camp.defaultAgent}</strong></p>
                  <div className="bg-white p-2 rounded-xl border border-slate-200 text-[10px] font-mono text-indigo-700 select-all font-bold">
                    {camp.sipURI}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Sub-tab 3: PBX Integration Snippets */}
          {activeTabSub === 'code' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600">
                Use these cURL and Asterisk configuration templates to route inbound calls from ViciDial, Asterisk, or FreePBX directly into this voice reception agent:
              </p>
              <pre className="bg-slate-900 border border-slate-800 p-3 rounded-2xl text-[11px] font-mono text-emerald-400 overflow-x-auto">
{`# 1. Asterisk / ViciDial sip.conf Integration
[omniconnect-bpo-trunk]
type=peer
host=sip.omniconnect.bpo.pakistan
port=5060
context=incoming-voice-agent
insecure=port,invite
disallow=all
allow=opus
allow=ulaw

# 2. Asterisk extensions.conf Dialplan
[incoming-voice-agent]
exten => _X.,1,Answer()
exten => _X.,n,Set(CALLER_ID=\${CALLERID(num)})
exten => _X.,n,CURL(http://localhost:3000/api/v1/telephony/webhook,eventType=SIP_INVITE&callerId=\${CALLER_ID})
exten => _X.,n,Hangup()`}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
