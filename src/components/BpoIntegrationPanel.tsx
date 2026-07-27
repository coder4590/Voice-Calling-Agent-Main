import React, { useState, useEffect } from 'react';
import { Network, Server, Cpu, Activity, RefreshCw, Send, CheckCircle, ShieldAlert, FileText, Globe, Radio } from 'lucide-react';

interface BpoCampaign {
  id: string;
  name: string;
  tenant: string;
  defaultAgent: string;
  sipURI: string;
  status: string;
}

interface BpoAuditLog {
  id: string;
  timestamp: string;
  eventType: string;
  callerId: string;
  agentId: string;
  tenantId: string;
  sipTrunk: string;
  details: Record<string, any>;
  latencyMs: number;
}

interface PbxStatus {
  gatewayStatus: string;
  sipTrunk: string;
  codec: string;
  concurrentCapacity: number;
  activeChannels: number;
  jitterMs: number;
  mosScore: number;
  avgLatencyMs: number;
  bpoAuditLogs: BpoAuditLog[];
}

export const BpoIntegrationPanel: React.FC = () => {
  const [pbxStatus, setPbxStatus] = useState<PbxStatus | null>(null);
  const [campaigns, setCampaigns] = useState<BpoCampaign[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [simulatedCaller, setSimulatedCaller] = useState<string>('+923009876543');
  const [selectedEventType, setSelectedEventType] = useState<string>('SIP_INVITE');
  const [testResult, setTestResult] = useState<string | null>(null);
  const [activeTabSub, setActiveTabSub] = useState<'logs' | 'campaigns' | 'code'>('logs');

  const fetchData = async () => {
    try {
      setLoading(true);
      const [statusRes, campRes] = await Promise.all([
        fetch('/api/v1/pbx/status'),
        fetch('/api/v1/bpo/campaigns'),
      ]);

      if (statusRes.ok) {
        const data = await statusRes.json();
        setPbxStatus(data);
      }
      if (campRes.ok) {
        const campData = await campRes.json();
        setCampaigns(campData);
      }
    } catch (err) {
      console.error('Failed to load BPO gateway status:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const timer = setInterval(fetchData, 4000);
    return () => clearInterval(timer);
  }, []);

  const triggerTestWebhook = async () => {
    try {
      setTestResult('Sending PBX event to gateway...');
      const res = await fetch('/api/v1/telephony/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventType: selectedEventType,
          callerId: simulatedCaller,
          agentId: 'fatima',
          tenantId: 'bpo_pakistan_hotline',
          details: {
            source: 'PBX_INTEGRATION_TESTER',
            sipHeader: 'INVITE sip:orders@nomnosh.bpo.pakistan SIP/2.0',
            codec: 'Opus 16kHz',
          },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setTestResult(`Success: ${data.message} (Event ID: ${data.eventId})`);
        fetchData();
      } else {
        setTestResult('Error sending PBX event');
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
    <div className="space-y-6">
      {/* Enterprise Gateway Top Banner */}
      <div className="bg-[#121316] border border-[#272930] rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-[#22242A] pb-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#FF6321]/10 border border-[#FF6321]/30 text-[#FF6321] flex items-center justify-center shrink-0">
              <Network className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold text-white uppercase tracking-wider">
                  Enterprise BPO & ISP Telephony Gateway
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 uppercase">
                  BPO Live Ready
                </span>
              </div>
              <p className="text-xs text-[#8E9299] mt-0.5">
                High-concurrency SIP trunk gateway with zero-lag Gemini Live voice processing and automated CRM Webhooks
              </p>
            </div>
          </div>

          <button
            onClick={fetchData}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#1A1B20] hover:bg-[#25272F] text-[#8E9299] hover:text-white text-xs font-semibold border border-[#272930] transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Telephony Status
          </button>
        </div>

        {/* Telephony Metrics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-5">
          <div className="bg-[#18191E] border border-[#25272E] p-4 rounded-xl">
            <div className="flex items-center gap-2 text-[#8E9299] text-xs">
              <Radio className="w-3.5 h-3.5 text-emerald-400" />
              <span>SIP Trunk URI</span>
            </div>
            <p className="text-sm font-mono font-bold text-white mt-1 truncate">
              {pbxStatus?.sipTrunk || 'sip.nomnosh.bpo.pakistan'}
            </p>
            <span className="text-[10px] text-emerald-400 font-medium">Port 5060 • TLS / SRTP</span>
          </div>

          <div className="bg-[#18191E] border border-[#25272E] p-4 rounded-xl">
            <div className="flex items-center gap-2 text-[#8E9299] text-xs">
              <Activity className="w-3.5 h-3.5 text-[#FF6321]" />
              <span>Audio Ping / TTFT</span>
            </div>
            <p className="text-sm font-mono font-bold text-[#FF6321] mt-1">
              {pbxStatus?.avgLatencyMs || 18} ms
            </p>
            <span className="text-[10px] text-[#8E9299] font-medium">Zero-Lag VAD Active</span>
          </div>

          <div className="bg-[#18191E] border border-[#25272E] p-4 rounded-xl">
            <div className="flex items-center gap-2 text-[#8E9299] text-xs">
              <Server className="w-3.5 h-3.5 text-cyan-400" />
              <span>Voice MOS Score</span>
            </div>
            <p className="text-sm font-mono font-bold text-cyan-400 mt-1">
              {pbxStatus?.mosScore || 4.48} / 5.0
            </p>
            <span className="text-[10px] text-[#8E9299] font-medium">Codec: Opus 16kHz</span>
          </div>

          <div className="bg-[#18191E] border border-[#25272E] p-4 rounded-xl">
            <div className="flex items-center gap-2 text-[#8E9299] text-xs">
              <Cpu className="w-3.5 h-3.5 text-indigo-400" />
              <span>Trunk Capacity</span>
            </div>
            <p className="text-sm font-mono font-bold text-indigo-400 mt-1">
              {pbxStatus?.activeChannels || 0} / {pbxStatus?.concurrentCapacity || 500}
            </p>
            <span className="text-[10px] text-[#8E9299] font-medium">Isolated Sessions</span>
          </div>
        </div>
      </div>

      {/* Interactive Webhook Tester & Campaign Management */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Col: PBX Webhook Tester */}
        <div className="bg-[#121316] border border-[#272930] rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#22242A] pb-3">
            <Send className="w-4 h-4 text-[#FF6321]" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              PBX Telephony Webhook Simulator
            </h3>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#8E9299] mb-1">
                Simulated Caller ID (E.164)
              </label>
              <input
                type="text"
                value={simulatedCaller}
                onChange={(e) => setSimulatedCaller(e.target.value)}
                className="w-full bg-[#18191E] border border-[#272930] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#FF6321] font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#8E9299] mb-1">
                SIP Telephony Event Type
              </label>
              <select
                value={selectedEventType}
                onChange={(e) => setSelectedEventType(e.target.value)}
                className="w-full bg-[#18191E] border border-[#272930] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#FF6321]"
              >
                <option value="SIP_INVITE">SIP_INVITE (Inbound Call Trigger)</option>
                <option value="DTMF_SIGNAL">DTMF_SIGNAL (Touchtone Keypress)</option>
                <option value="CALL_TERMINATED">CALL_TERMINATED (Hangup Event)</option>
                <option value="SIP_TRUNK_HEALTH">SIP_TRUNK_HEALTH (Heartbeat)</option>
              </select>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <button
                onClick={triggerTestWebhook}
                className="w-full py-2.5 px-4 bg-[#FF6321] hover:bg-[#ff7336] text-black text-xs font-bold rounded-xl transition-all uppercase tracking-wider flex items-center justify-center gap-2"
              >
                <Send className="w-3.5 h-3.5" />
                Fire Telephony Webhook
              </button>

              <button
                onClick={triggerCrmSyncTest}
                className="w-full py-2.5 px-4 bg-[#1A1B20] hover:bg-[#25272F] text-white text-xs font-bold rounded-xl border border-[#272930] transition-all uppercase tracking-wider flex items-center justify-center gap-2"
              >
                <Globe className="w-3.5 h-3.5 text-cyan-400" />
                Test CRM Sync Webhook
              </button>
            </div>

            {testResult && (
              <div className="p-3 bg-[#18191E] border border-[#272930] rounded-xl text-xs font-mono text-emerald-400 break-all">
                {testResult}
              </div>
            )}
          </div>
        </div>

        {/* Right Col: Multi-Tenant BPO Campaign Cards & Audit Logs */}
        <div className="lg:col-span-2 bg-[#121316] border border-[#272930] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#22242A] pb-3">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#FF6321]" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Enterprise Telephony & Campaign Hub
              </h3>
            </div>

            <div className="flex items-center bg-[#1A1B20] p-1 rounded-xl border border-[#272930]">
              <button
                onClick={() => setActiveTabSub('logs')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                  activeTabSub === 'logs' ? 'bg-[#FF6321] text-black' : 'text-[#8E9299]'
                }`}
              >
                Audit Stream
              </button>
              <button
                onClick={() => setActiveTabSub('campaigns')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                  activeTabSub === 'campaigns' ? 'bg-[#FF6321] text-black' : 'text-[#8E9299]'
                }`}
              >
                BPO Campaigns ({campaigns.length})
              </button>
              <button
                onClick={() => setActiveTabSub('code')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                  activeTabSub === 'code' ? 'bg-[#FF6321] text-black' : 'text-[#8E9299]'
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
                      className="bg-[#18191E] border border-[#25272E] rounded-xl p-3 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              log.eventType === 'CRM_SYNC_PUSH'
                                ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30'
                                : log.eventType === 'SIP_INVITE'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                : 'bg-purple-500/10 text-purple-400 border border-purple-500/30'
                            }`}
                          >
                            {log.eventType}
                          </span>
                          <span className="font-mono text-white font-semibold">{log.callerId}</span>
                        </div>
                        <span className="text-[10px] text-[#8E9299] font-mono">
                          {new Date(log.timestamp).toLocaleTimeString()} • {log.latencyMs}ms
                        </span>
                      </div>

                      <div className="text-[11px] text-[#A0A5B0] font-mono bg-[#121316] p-2 rounded-lg overflow-x-auto border border-[#22242A]">
                        {JSON.stringify(log.details)}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-12 text-[#8E9299] text-xs">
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
                <div key={camp.id} className="bg-[#18191E] border border-[#25272E] p-4 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white uppercase">{camp.name}</span>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                      {camp.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#8E9299]">Tenant: <strong className="text-white">{camp.tenant}</strong></p>
                  <p className="text-xs text-[#8E9299]">Assigned Agent: <strong className="text-[#FF6321] capitalize">{camp.defaultAgent}</strong></p>
                  <div className="bg-[#121316] p-2 rounded-lg border border-[#22242A] text-[10px] font-mono text-cyan-400 select-all">
                    {camp.sipURI}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Sub-tab 3: PBX Integration Snippets */}
          {activeTabSub === 'code' && (
            <div className="space-y-3">
              <p className="text-xs text-[#8E9299]">
                Use these cURL and Asterisk configuration templates to route inbound calls from ViciDial, Asterisk, or FreePBX directly into this voice reception agent:
              </p>
              <pre className="bg-[#18191E] border border-[#25272E] p-3 rounded-xl text-[11px] font-mono text-[#E0E0E0] overflow-x-auto">
{`# 1. Asterisk / ViciDial sip.conf Integration
[nomnosh-bpo-trunk]
type=peer
host=sip.nomnosh.bpo.pakistan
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
