import React from 'react';
import { ShieldCheck, Lock, Key, Sparkles, UserCheck, ArrowRight, Building2, CheckCircle2 } from 'lucide-react';
import { MagneticButton } from './3d/MagneticButton';

interface SecurityGateProps {
  sectionTitle: string;
  onOpenAuth: () => void;
  onNavigatePublic?: () => void;
}

export const SecurityGate: React.FC<SecurityGateProps> = ({
  sectionTitle,
  onOpenAuth,
  onNavigatePublic,
}) => {
  return (
    <div className="max-w-3xl mx-auto my-12 p-8 md:p-12 rounded-3xl bg-[#090d16]/95 border border-cyan-500/30 text-white shadow-[0_0_50px_rgba(6,182,212,0.15)] backdrop-blur-2xl text-center space-y-6 relative overflow-hidden animate-fadeIn">
      {/* Background Subtle Glow */}
      <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none"></div>
      <div className="absolute -bottom-24 -left-24 w-64 h-64 rounded-full bg-violet-500/10 blur-3xl pointer-events-none"></div>

      {/* Lock Icon */}
      <div className="mx-auto w-20 h-20 rounded-3xl bg-gradient-to-tr from-cyan-600 via-indigo-600 to-violet-600 text-white flex items-center justify-center font-black shadow-[0_0_30px_rgba(6,182,212,0.4)] border border-white/20">
        <Lock className="w-10 h-10 text-white animate-pulse" />
      </div>

      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 text-xs font-mono font-bold uppercase tracking-wider">
          <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
          OmniConnect Enterprise Security Wall
        </div>
        <h3 className="text-2xl md:text-3xl font-black text-white tracking-tight">
          Restricted Access: {sectionTitle}
        </h3>
        <p className="text-xs md:text-sm text-slate-300 max-w-xl mx-auto leading-relaxed">
          Open unauthenticated access to internal workspace terminals, WhatsApp API gateways, live voice streaming controls, and billing engines is strictly blocked. Please authenticate with your enterprise business credentials.
        </p>
      </div>

      {/* Feature Bullet List */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg mx-auto text-left text-xs font-mono">
        <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-slate-200">Sub-300ms Roman Urdu Engine Access</span>
        </div>
        <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-slate-200">Isolated Multi-Tenant Session Tokens</span>
        </div>
        <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-slate-200">Meta WhatsApp Cloud API Gateway</span>
        </div>
        <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-slate-200">256-Bit Encrypted Audit Logging</span>
        </div>
      </div>

      {/* Action CTA Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
        <MagneticButton variant="cyan" onClick={onOpenAuth} className="py-3.5 px-8 text-xs w-full sm:w-auto">
          <UserCheck className="w-4 h-4 text-white" />
          <span>Sign In / Register Enterprise Account</span>
        </MagneticButton>

        {onNavigatePublic && (
          <button
            onClick={onNavigatePublic}
            className="py-3.5 px-6 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300 transition-all w-full sm:w-auto"
          >
            Explore Public Agent Directory
          </button>
        )}
      </div>
    </div>
  );
};
