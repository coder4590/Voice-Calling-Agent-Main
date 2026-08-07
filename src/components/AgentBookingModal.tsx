import React, { useState } from 'react';
import { UserProfile, RestaurantId, RestaurantInfo, AgentBooking } from '../types';
import { RESTAURANTS } from '../data/menu';
import { Bot, CheckCircle2, ShieldCheck, Sparkles, Building2, Phone, X, AlertCircle, PhoneCall, Smartphone } from 'lucide-react';

interface AgentBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  agentId: RestaurantId;
  currentUser: UserProfile | null;
  onBookingComplete: (newBooking: AgentBooking) => void;
  onRequireAuth: () => void;
}

export const AgentBookingModal: React.FC<AgentBookingModalProps> = ({
  isOpen,
  onClose,
  agentId,
  currentUser,
  onBookingComplete,
  onRequireAuth,
}) => {
  if (!isOpen) return null;

  const defaultAgent: RestaurantInfo = {
    id: agentId || 'chatkhara',
    name: agentId && agentId !== 'chatkhara'
      ? agentId.replace(/^agent_/, '').replace(/_\d+$/, '').replace(/_/g, ' ').toUpperCase()
      : 'Chatkhara Original',
    nameUrdu: 'سروس ایجنٹ',
    tagline: 'Enterprise Conversational AI Agent',
    cuisine: 'Enterprise Service',
    accentHex: '#4F46E5',
    categories: ['Main Service'],
  };
  const agent = RESTAURANTS[agentId] || defaultAgent;

  const [metaPhoneId, setMetaPhoneId] = useState<string>('109283748291038');
  const [voiceProfile, setVoiceProfile] = useState<string>('fatima');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  if (!currentUser) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-fadeIn">
        <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 shadow-2xl relative space-y-5 text-center">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 bg-slate-100 rounded-full transition-all"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center mx-auto shadow-sm">
            <Building2 className="w-7 h-7 text-amber-700" />
          </div>

          <div className="space-y-1">
            <h3 className="text-lg font-extrabold text-slate-900">Sign In Required to Book Agent</h3>
            <p className="text-xs text-slate-500 font-medium">
              Please register or sign in with your business details to book <strong>{agent?.name || 'Agent'}</strong> for your organization.
            </p>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={onClose}
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                onClose();
                onRequireAuth();
              }}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-4 h-4 text-emerald-400" />
              Sign In or Register
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleExecuteBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/v1/bookings/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          userEmail: currentUser.email,
          organization: currentUser.organization,
          agentId: agent.id,
          agentName: agent.name,
          metaPhoneNumberId: metaPhoneId,
          voiceProfile,
        }),
      });

      const data = await res.json();
      setIsSubmitting(false);

      if (!res.ok || !data.success) {
        setErrorMsg(data.message || 'Booking creation failed.');
        return;
      }

      if (data.booking) {
        onBookingComplete(data.booking);
        onClose();
      }
    } catch (err: any) {
      setIsSubmitting(false);
      setErrorMsg('Failed to send booking request: ' + err.message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-fadeIn">
      <div className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative overflow-hidden space-y-6">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 text-slate-400 hover:text-slate-700 bg-slate-100 rounded-full transition-all"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold font-serif text-xl shadow-md shrink-0">
            {(agent?.name || 'Agent').charAt(0)}
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">Book AI Agent: {agent?.name || 'Agent'}</h3>
            <p className="text-xs text-slate-500 font-medium">{agent?.nameUrdu || ''} • {agent?.tagline || ''}</p>
          </div>
        </div>

        {/* Organization Pre-filled Card */}
        <div className="p-4 bg-indigo-50/70 border border-indigo-200 rounded-2xl space-y-2 text-xs">
          <div className="font-bold text-indigo-950 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-indigo-700" />
              Target Organization:
            </span>
            <span className="px-2 py-0.5 bg-indigo-200/80 text-indigo-900 rounded-lg text-[11px]">
              {currentUser.role}
            </span>
          </div>
          <p className="text-sm font-black text-slate-900">{currentUser.organization}</p>
          <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 font-mono pt-1">
            <div>Contact: <strong>{currentUser.name}</strong></div>
            <div>Email: <strong>{currentUser.email}</strong></div>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Booking Form */}
        <form onSubmit={handleExecuteBooking} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Meta WhatsApp Phone Number ID (Optional Integration)</label>
            <input
              type="text"
              value={metaPhoneId}
              onChange={(e) => setMetaPhoneId(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900 focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Voice Agent Profile Model</label>
            <select
              value={voiceProfile}
              onChange={(e) => setVoiceProfile(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:ring-2 focus:ring-slate-900"
            >
              <option value="fatima">Fatima — Natural Pakistani Accent (Urdu / English)</option>
              <option value="mariam">Mariam — Technical Billing & Telecom Agent</option>
              <option value="ariba">Ariba — Fast-Food Order & Kitchen Dispatch Specialist</option>
            </select>
          </div>

          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] text-emerald-900 font-medium leading-relaxed">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 inline-block mr-1 -mt-0.5" />
            Booking this agent instantly provisions your organization's dedicated console, order streaming webhook, and voice call pipeline. Stored securely in persistent database storage (`bookings.json`).
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-extrabold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 uppercase tracking-wider disabled:opacity-50"
          >
            {isSubmitting ? (
              <span>Saving Booking to Persistent Database...</span>
            ) : (
              <>
                <PhoneCall className="w-4 h-4 text-emerald-400" />
                Confirm Agent Booking for {currentUser.organization}
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
