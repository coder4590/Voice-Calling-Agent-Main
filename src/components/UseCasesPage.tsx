import React, { useState } from 'react';
import {
  Sparkles,
  PhoneCall,
  Bot,
  Zap,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Headphones,
  Calendar,
  Globe,
  Database,
  Code,
  Users,
  BarChart3,
  Terminal,
  Activity,
  Workflow,
  Building2,
  Layers,
  FileText
} from 'lucide-react';
import { ThreeText3D } from './3d/ThreeText3D';
import { MagneticButton } from './3d/MagneticButton';

interface UseCasesPageProps {
  onNavigatePlayground?: () => void;
  onOpenWizard?: () => void;
  onNavigateConsole?: () => void;
}

export const UseCasesPage: React.FC<UseCasesPageProps> = ({
  onNavigatePlayground,
  onOpenWizard,
  onNavigateConsole
}) => {
  // Section 1: Contact Center Simulator State
  const [activeCallSim, setActiveCallSim] = useState<'handling' | 'handoff' | 'resolved'>('handling');

  // Section 2: Support Simulator State
  const [activeSupportQuery, setActiveSupportQuery] = useState<number>(0);
  const supportQueries = [
    {
      q: "Where is my current shipment / order inquiry?",
      a: "Aap ki request verify ho gayi hai. Rider / agent aglay 10 minutes mein location pohnch jaye ga.",
      intent: "status_tracking",
      json: { inquiryId: "INQ-4829", status: "DISPATCHED", etaMinutes: 10 }
    },
    {
      q: "Can I update my delivery address or schedule?",
      a: "Jee bilkul! Main aap ka record update kar deta hoon. Meherbani farma kar naya address ya time bataein.",
      intent: "update_schedule",
      json: { inquiryId: "INQ-4829", action: "SCHEDULE_UPDATE", status: "AWAITING_INPUT" }
    },
    {
      q: "What are your enterprise operating hours?",
      a: "Humari support lines 24/7 active hain. Dedicated account managers 9:00 AM se 6:00 PM tak available hain.",
      intent: "business_hours",
      json: { status: "ACTIVE_24_7", channel: "VOICE_SIP_TRUNK" }
    }
  ];

  // Section 3: Booking Simulator State
  const [bookingSlot, setBookingSlot] = useState<string>('08:00 PM');
  const [partySize, setPartySize] = useState<number>(4);
  const [bookingConfirmed, setBookingConfirmed] = useState<boolean>(false);

  return (
    <div className="space-y-16 text-white pb-20 relative z-10">
      
      {/* HERO SECTION */}
      <section className="bg-[#090d16]/90 border border-white/10 text-white rounded-3xl p-8 sm:p-14 shadow-2xl relative overflow-hidden backdrop-blur-2xl">
        <div className="max-w-4xl mx-auto text-center space-y-8 relative z-10">
          <ThreeText3D
            badge="Enterprise Voice Architecture"
            text="OmniConnect Use Cases"
            subtext="Deploy human-grade AI voice agents across enterprise contact centers, booking lines, support desks, and logistics workflows with sub-300ms latency and native multi-lingual fluency."
            gradient="from-white via-cyan-100 to-indigo-300"
          />

          <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
            <MagneticButton
              variant="primary"
              onClick={onNavigatePlayground}
              className="py-4 px-7 text-sm"
            >
              <Workflow className="w-4 h-4 text-violet-200" />
              <span>Launch 3D Node Studio</span>
              <ArrowRight className="w-4 h-4" />
            </MagneticButton>

            <MagneticButton
              variant="cyan"
              onClick={onNavigateConsole}
              className="py-4 px-7 text-sm"
            >
              <PhoneCall className="w-4 h-4 text-cyan-200" />
              <span>Try Live Console</span>
            </MagneticButton>

            <MagneticButton
              variant="emerald"
              onClick={onOpenWizard}
              className="py-4 px-7 text-sm"
            >
              <Bot className="w-4 h-4 text-emerald-200" />
              <span>Provision Custom Agent</span>
            </MagneticButton>
          </div>
        </div>

        {/* Dynamic 3D Node Visualizer Canvas */}
        <div className="mt-12 bg-[#030712] border border-white/10 rounded-2xl p-6 shadow-2xl space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-4 text-xs font-mono font-bold text-slate-400">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-rose-500/80 inline-block"></span>
              <span className="w-3 h-3 rounded-full bg-amber-500/80 inline-block"></span>
              <span className="w-3 h-3 rounded-full bg-emerald-500/80 inline-block"></span>
              <span className="ml-2 text-slate-300">OmniConnect Pipeline Engine v2.4</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 px-2.5 py-1 rounded text-[10px] font-mono font-bold flex items-center gap-1">
                <Activity className="w-3 h-3 animate-spin" />
                Pipeline Active
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 py-4 text-xs">
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 text-slate-300 space-y-2">
              <div className="text-[10px] uppercase tracking-wider text-cyan-400 font-black">Inbound Trunk</div>
              <div className="font-bold text-white flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-cyan-400" />
                Meta WhatsApp / SIP Trunk
              </div>
              <div className="text-[11px] text-slate-400">16kHz PCM Audio Stream</div>
            </div>

            <div className="p-4 rounded-xl bg-white/5 border border-violet-500/30 text-slate-300 space-y-2">
              <div className="text-[10px] uppercase tracking-wider text-violet-400 font-black">AI Speech Engine</div>
              <div className="font-bold text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-violet-400" />
                Gemini 2.0 Live Multimodal
              </div>
              <div className="text-[11px] text-slate-400">Roman Urdu & English</div>
            </div>

            <div className="p-4 rounded-xl bg-white/5 border border-emerald-500/30 text-slate-300 space-y-2">
              <div className="text-[10px] uppercase tracking-wider text-emerald-400 font-black">Function Execution</div>
              <div className="font-bold text-white flex items-center gap-2">
                <Code className="w-4 h-4 text-emerald-400" />
                executeAction() Trigger
              </div>
              <div className="text-[11px] text-slate-400">JSON Payload Structured</div>
            </div>

            <div className="p-4 rounded-xl bg-white/5 border border-amber-500/30 text-slate-300 space-y-2">
              <div className="text-[10px] uppercase tracking-wider text-amber-400 font-black">Enterprise Database</div>
              <div className="font-bold text-white flex items-center gap-2">
                <Database className="w-4 h-4 text-amber-400" />
                PostgreSQL / CRM Sync
              </div>
              <div className="text-[11px] text-slate-400">Auto Committed Record</div>
            </div>
          </div>
        </div>
      </section>

      {/* USE CASE 1: BPO CONTACT CENTERS */}
      <section className="bg-[#090d16] border border-white/10 rounded-3xl p-8 sm:p-12 space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-white/10 pb-8">
          <div>
            <span className="text-xs font-black uppercase tracking-widest text-violet-400 bg-violet-500/10 border border-violet-500/20 px-3 py-1 rounded-full">
              Use Case 01
            </span>
            <h2 className="text-3xl font-black text-white mt-3">
              Automated Contact Centers & Customer BPO
            </h2>
            <p className="text-slate-400 text-sm mt-1">
              Replace long call queues with immediate sub-300ms conversational resolution.
            </p>
          </div>

          <div className="flex items-center gap-2 bg-white/5 p-1.5 rounded-2xl border border-white/10">
            <button
              onClick={() => setActiveCallSim('handling')}
              className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${
                activeCallSim === 'handling' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              In-Call Agent
            </button>
            <button
              onClick={() => setActiveCallSim('handoff')}
              className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${
                activeCallSim === 'handoff' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Human Escalation
            </button>
            <button
              onClick={() => setActiveCallSim('resolved')}
              className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${
                activeCallSim === 'resolved' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Resolved
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-3">
            <Headphones className="w-6 h-6 text-violet-400" />
            <h4 className="text-lg font-black text-white">Zero Hold Time</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              10,000 concurrent inbound calls handled simultaneously with zero waiting music or dropped connections.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-3">
            <BarChart3 className="w-6 h-6 text-cyan-400" />
            <h4 className="text-lg font-black text-white">Real-Time Sentiment</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Monitors customer voice pitch, urgency, and emotion to escalate high-priority VIP calls instantly.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-3">
            <ShieldCheck className="w-6 h-6 text-emerald-400" />
            <h4 className="text-lg font-black text-white">Full Call Transcripts</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Searchable audio recording archives with automated summary tags and compliance auditing.
            </p>
          </div>
        </div>
      </section>

      {/* USE CASE 2: SUPPORT & STATUS INQUIRIES */}
      <section className="bg-[#090d16] border border-white/10 rounded-3xl p-8 sm:p-12 space-y-8">
        <div>
          <span className="text-xs font-black uppercase tracking-widest text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-3 py-1 rounded-full">
            Use Case 02
          </span>
          <h2 className="text-3xl font-black text-white mt-3">
            Customer Support & Status Inquiries
          </h2>
          <p className="text-slate-400 text-sm mt-1">
            Never leave a customer question unanswered. OmniConnect agents understand product catalogs, policy documents, operating schedules, and logistics statuses to resolve 80%+ of inbound inquiries autonomously.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-3">
            {supportQueries.map((item, idx) => (
              <button
                key={idx}
                onClick={() => setActiveSupportQuery(idx)}
                className={`w-full p-4 rounded-2xl text-left border transition-all ${
                  activeSupportQuery === idx
                    ? 'bg-cyan-600/20 border-cyan-500 text-white shadow-lg'
                    : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-xs font-bold font-mono text-cyan-400 mb-1">
                  Query #{idx + 1} • {item.intent}
                </div>
                <div className="text-sm font-black text-white">{item.q}</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-7 p-6 rounded-2xl bg-black border border-white/10 font-mono text-xs text-slate-300 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 text-cyan-400 font-bold">
              <span>LIVE AI AUDIO & JSON RESPONSE</span>
              <span className="text-[10px] bg-cyan-500/20 px-2 py-0.5 rounded text-cyan-300">280ms</span>
            </div>
            <div>
              <div className="text-slate-500 text-[10px] uppercase">Agent Audio Output:</div>
              <div className="text-white text-sm font-sans font-bold mt-1 text-emerald-400">
                "{supportQueries[activeSupportQuery].a}"
              </div>
            </div>
            <div>
              <div className="text-slate-500 text-[10px] uppercase mb-1">Structured JSON Output:</div>
              <pre className="p-3 bg-slate-900 rounded-xl border border-white/10 text-violet-300 overflow-x-auto text-[11px]">
                {JSON.stringify(supportQueries[activeSupportQuery].json, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* USE CASE 3: TABLE & SERVICE BOOKINGS */}
      <section className="bg-[#090d16] border border-white/10 rounded-3xl p-8 sm:p-12 space-y-8">
        <div>
          <span className="text-xs font-black uppercase tracking-widest text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full">
            Use Case 03
          </span>
          <h2 className="text-3xl font-black text-white mt-3">
            Automated Reservations & Appointment Scheduling
          </h2>
          <p className="text-slate-400 text-sm mt-1">
            Eliminate phone tag and booking double-entry. OmniConnect checks calendar availability in real time during the call, books slots, and sends automatic WhatsApp confirmation details.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-white/5 border border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-6 items-center">
          <div className="space-y-2">
            <label className="text-xs font-mono text-slate-400">Preferred Reservation Slot:</label>
            <select
              value={bookingSlot}
              onChange={(e) => setBookingSlot(e.target.value)}
              className="w-full bg-slate-900 border border-white/20 rounded-xl p-3 text-white text-sm font-bold focus:outline-none focus:border-emerald-400"
            >
              <option value="07:00 PM">07:00 PM (Peak Dinner)</option>
              <option value="08:00 PM">08:00 PM (Prime Slot)</option>
              <option value="09:30 PM">09:30 PM (Late Slot)</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-mono text-slate-400">Guest Count / Party Size:</label>
            <div className="flex items-center gap-3 bg-slate-900 border border-white/20 rounded-xl p-2.5">
              <button
                onClick={() => setPartySize(Math.max(1, partySize - 1))}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white font-black"
              >
                -
              </button>
              <span className="font-black text-white text-base mx-auto">{partySize} Guests</span>
              <button
                onClick={() => setPartySize(partySize + 1)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white font-black"
              >
                +
              </button>
            </div>
          </div>

          <MagneticButton
            variant="emerald"
            onClick={() => setBookingConfirmed(true)}
            className="w-full py-3.5"
          >
            <Calendar className="w-4 h-4" />
            <span>Simulate Reservation</span>
          </MagneticButton>
        </div>

        {bookingConfirmed && (
          <div className="p-4 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-between gap-4 animate-fadeIn">
            <span>
              Reservation confirmed for <strong>{partySize} guests</strong> at <strong>{bookingSlot}</strong>. Automatic WhatsApp confirmation details dispatched!
            </span>
            <button
              onClick={() => setBookingConfirmed(false)}
              className="text-white hover:underline shrink-0"
            >
              Reset
            </button>
          </div>
        )}
      </section>

      {/* USE CASE 4: REGIONAL DEEP-DIVE CASE STUDIES */}
      <section className="bg-[#090d16] border border-white/10 rounded-3xl p-8 sm:p-12 space-y-8">
        <div className="space-y-3">
          <span className="text-xs font-black uppercase tracking-widest text-amber-400 bg-amber-500/10 border border-amber-500/20 px-3 py-1 rounded-full">
            Use Case 04 • Real-World Impact
          </span>
          <h2 className="text-3xl font-black text-white">
            Regional Case Studies & Enterprise Deployments
          </h2>
          <p className="text-slate-400 text-sm">
            How leading Pakistani and regional enterprises scaled customer operations using sub-300ms Roman Urdu voice intelligence.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-4 hover:border-amber-500/40 transition-all">
            <div className="flex items-center justify-between">
              <span className="p-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 text-xs font-mono font-bold">
                Food & Hospitality
              </span>
              <span className="text-[10px] font-mono text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded">
                74% Order Recovery
              </span>
            </div>
            <div>
              <h4 className="text-lg font-black text-white">Chatkhara Food House (Karachi)</h4>
              <div className="text-xs text-slate-400 font-mono">Multi-Outlet Restaurant Chain</div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              During weekend dinner rushes (8 PM - 11 PM), human phone lines dropped 35% of orders due to congestion. OmniConnect deployed an automated Roman Urdu voice agent that handles 500+ simultaneous WhatsApp voice notes and phone calls, dumping kitchen tickets directly to thermal printers.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-4 hover:border-amber-500/40 transition-all">
            <div className="flex items-center justify-between">
              <span className="p-2.5 rounded-xl border border-violet-500/30 bg-violet-500/10 text-violet-400 text-xs font-mono font-bold">
                Logistics & Parcel
              </span>
              <span className="text-[10px] font-mono text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded">
                88% Auto Resolution
              </span>
            </div>
            <div>
              <h4 className="text-lg font-black text-white">Express Courier & Logistics (Lahore)</h4>
              <div className="text-xs text-slate-400 font-mono">Nationwide Parcel Tracking</div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Automated 12,000 daily parcel status calls in mixed Roman Urdu and English. Customers speak their tracking ID or phone number; the agent queries the PostgreSQL backend and issues immediate SMS and WhatsApp live rider tracking links.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-4 hover:border-amber-500/40 transition-all">
            <div className="flex items-center justify-between">
              <span className="p-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-xs font-mono font-bold">
                Healthcare & Diagnostic
              </span>
              <span className="text-[10px] font-mono text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded">
                0 Sec Waiting Time
              </span>
            </div>
            <div>
              <h4 className="text-lg font-black text-white">Islamabad Diagnostic Center</h4>
              <div className="text-xs text-slate-400 font-mono">Healthcare Booking Desk</div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Patients call or send voice notes to schedule lab test appointments and MRI slots. The agent confirms doctor availability, locks calendar slots, and dispatches fasting instructions in bilingual Roman Urdu.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
