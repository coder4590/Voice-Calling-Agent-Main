import React, { useState } from 'react';
import { ShieldAlert, Lock, CheckCircle2, X, ArrowRight, Key, Sparkles, AlertCircle } from 'lucide-react';
import { RestaurantId, RestaurantInfo } from '../types';
import { RESTAURANTS } from '../data/menu';

interface SecurityAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'VIOLATION_WARNING' | 'PORTAL_SIGNUP';
  agentTenantId?: RestaurantId;
  violationMessage?: string;
  onConfirmPortalSignup?: (sessionData: { token: string; agentId: RestaurantId; email: string }) => void;
  onSwitchToMasterAdmin?: () => void;
}

export const SecurityAccessModal: React.FC<SecurityAccessModalProps> = ({
  isOpen,
  onClose,
  type,
  agentTenantId = 'chatkhara',
  violationMessage,
  onConfirmPortalSignup,
  onSwitchToMasterAdmin,
}) => {
  if (!isOpen) return null;

  const defaultTenant: RestaurantInfo = {
    id: agentTenantId || 'chatkhara',
    name: agentTenantId && agentTenantId !== 'chatkhara'
      ? agentTenantId.replace(/^agent_/, '').replace(/_\d+$/, '').replace(/_/g, ' ').toUpperCase()
      : 'Chatkhara Original',
    nameUrdu: 'سروس ایجنٹ',
    tagline: 'Enterprise Conversational AI Agent',
    cuisine: 'Enterprise Service',
    accentHex: '#4F46E5',
    categories: ['Main Service'],
  };
  const tenantInfo: RestaurantInfo = RESTAURANTS[agentTenantId] || RESTAURANTS.chatkhara || defaultTenant;

  const [signupEmail, setSignupEmail] = useState<string>('owner@' + (tenantInfo?.id || 'chatkhara') + '.com');
  const [isProvisioning, setIsProvisioning] = useState<boolean>(false);
  const [provisionResult, setProvisionResult] = useState<any | null>(null);

  const handleExecuteSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProvisioning(true);

    try {
      const res = await fetch('/api/v1/auth/signup-portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: signupEmail,
          agentId: agentTenantId,
          tenantName: tenantInfo?.name || 'Agent',
        }),
      });

      const data = await res.json();
      setIsProvisioning(false);

      if (data.success && data.session) {
        setProvisionResult(data.session);
        if (onConfirmPortalSignup) {
          setTimeout(() => {
            onConfirmPortalSignup({
              token: data.session.token,
              agentId: agentTenantId,
              email: signupEmail,
            });
            onClose();
          }, 1200);
        }
      }
    } catch (err) {
      setIsProvisioning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
      <div className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative overflow-hidden space-y-6">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 text-slate-400 hover:text-slate-700 bg-slate-100 rounded-full transition-all"
        >
          <X className="w-4 h-4" />
        </button>

        {/* TYPE 1: SECURITY ACCESS VIOLATION WARNING */}
        {type === 'VIOLATION_WARNING' && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6 text-amber-700" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">Access Restricted: Single-Tenant Lock</h3>
                <p className="text-xs text-amber-800 font-semibold mt-0.5">Cross-Agent Usage Forbidden</p>
              </div>
            </div>

            <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl space-y-2 text-xs text-amber-950 leading-relaxed">
              <p className="font-medium">
                {violationMessage ||
                  `Users signing up through a specific agent's portal (${tenantInfo?.name || 'Agent'}) are strictly locked to that agent only. You are forbidden from accessing or switching to other platform agents or modules.`}
              </p>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1 text-[11px] font-mono text-slate-600">
              <div className="flex justify-between">
                <span>Active Portal ID:</span>
                <strong className="text-slate-900">{tenantInfo?.id || agentTenantId}</strong>
              </div>
              <div className="flex justify-between">
                <span>Security Token:</span>
                <strong className="text-indigo-600">sat_token_restricted_active</strong>
              </div>
              <div className="flex justify-between">
                <span>Directory Access:</span>
                <strong className="text-rose-600">DENIED (Locked)</strong>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
              <button
                onClick={onClose}
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs transition-all"
              >
                Return to {tenantInfo?.name || 'Agent'} Portal
              </button>

              {onSwitchToMasterAdmin && (
                <button
                  onClick={() => {
                    onSwitchToMasterAdmin();
                    onClose();
                  }}
                  className="w-full py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5"
                >
                  <Key className="w-3.5 h-3.5 text-emerald-700" />
                  Switch to Enterprise Admin Mode
                </button>
              )}
            </div>
          </div>
        )}

        {/* TYPE 2: SINGLE-AGENT PORTAL SIGNUP & DEMO BOOKING */}
        {type === 'PORTAL_SIGNUP' && (
          <form onSubmit={handleExecuteSignup} className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center text-xl font-bold font-serif shrink-0 shadow-md">
                {(tenantInfo?.name || 'Agent').charAt(0)}
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">Sign Up — Dedicated Agent Portal</h3>
                <p className="text-xs text-slate-500">{tenantInfo?.name || 'Agent'} ({tenantInfo?.nameUrdu || ''})</p>
              </div>
            </div>

            <div className="p-4 bg-indigo-50/70 border border-indigo-200 rounded-2xl space-y-1.5 text-xs text-indigo-950">
              <div className="font-bold flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-indigo-700" />
                Isolated Workflow Provisioning
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Creating an account for this agent locks your session exclusively to <strong>{tenantInfo?.name || 'this agent'}</strong>. Cross-agent access is disabled for maximum data isolation.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Business Owner / Admin Email
                </label>
                <input
                  type="email"
                  required
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Workflow & Agent Tier
                </label>
                <input
                  type="text"
                  readOnly
                  value={`Dedicated ${tenantInfo.name} Order & WhatsApp Workflow`}
                  className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs font-mono text-indigo-700"
                />
              </div>
            </div>

            {provisionResult && (
              <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-xs font-mono text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Token Provisioned: {provisionResult.token}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isProvisioning}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 uppercase tracking-wider disabled:opacity-50"
            >
              {isProvisioning ? (
                <span>Provisioning Single-Tenant Token...</span>
              ) : (
                <>
                  <Key className="w-4 h-4" />
                  Sign Up & Launch Dedicated Agent Portal
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
