import React, { useState } from 'react';
import {
  Sparkles,
  Bot,
  Zap,
  ShieldCheck,
  ArrowRight,
  PhoneCall,
  CheckCircle2,
  Globe,
  Database,
  Phone,
  Clock,
  TrendingUp,
  Users,
  ChevronDown,
  ChevronUp,
  Workflow,
  UtensilsCrossed,
  Radio,
  Cpu,
  Layers,
  Activity,
  Headphones,
  Check,
  MessageSquare,
  Lock,
  Flame,
  Award,
  Server,
  BarChart3,
  Terminal,
  FileCode,
  ShieldAlert,
  ZapOff,
  Sliders,
  DollarSign
} from 'lucide-react';
import { SystemHealth, RestaurantId } from '../types';
import { RESTAURANTS } from '../data/menu';
import { ThreeHeroCanvas } from './3d/ThreeHeroCanvas';
import { ThreeText3D } from './3d/ThreeText3D';
import { MagneticButton } from './3d/MagneticButton';

import { CheckoutPlan } from './CheckoutModal';

interface PlatformOverviewProps {
  health: SystemHealth | null;
  onNavigateMarketplace: () => void;
  onNavigateConsole: () => void;
  onOpenWizard: () => void;
  onSelectAgentTenant?: (id: RestaurantId) => void;
  onOpenCheckout?: (plan: CheckoutPlan) => void;
  onOpenContactSales?: () => void;
}

export const PlatformOverview: React.FC<PlatformOverviewProps> = ({
  health,
  onNavigateMarketplace,
  onNavigateConsole,
  onOpenWizard,
  onSelectAgentTenant,
  onOpenCheckout,
  onOpenContactSales,
}) => {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSubscribed, setNewsletterSubscribed] = useState(false);
  const [activeRoadmapStage, setActiveRoadmapStage] = useState<number>(0);
  const [pricingPeriod, setPricingPeriod] = useState<'monthly' | 'annual'>('annual');

  const toggleFaq = (index: number) => {
    setOpenFaqIndex(openFaqIndex === index ? null : index);
  };

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newsletterEmail.trim()) {
      setNewsletterSubscribed(true);
      setTimeout(() => setNewsletterSubscribed(false), 4000);
      setNewsletterEmail('');
    }
  };

  const faqs = [
    {
      q: 'How does WhatsApp automation handle voice notes in Roman Urdu?',
      a: 'When a customer sends a WhatsApp voice note (e.g., "Mujhe 2 Zinger Burger aur 1 Large Pizza bhej dein"), Meta Webhook routes the audio file directly to our Gemini 2.0 Multimodal pipeline. The AI transcribes the audio, extracts items and instructions, and sends an immediate Roman Urdu text or voice reply confirming the order.',
    },
    {
      q: 'Can the AI agent handle last-minute order modifications or cancellations?',
      a: 'Yes! Our agents are state-aware and equipped with function-calling tools (place_order). If a customer says "Wait, cancel the pizza and add 1 Shawarma instead", the agent intelligently updates the active session cart without losing context.',
    },
    {
      q: 'How is role segregation maintained between restaurant managers and end-customers?',
      a: 'End-customers chatting on WhatsApp or using the live web widget experience only the clean conversational order flow with zero visibility into administrative metrics. Restaurant owners log in securely to their admin dashboard to access usage meters, subscription tiers, and configuration options.',
    },
    {
      q: 'Can I integrate OmniConnect with our existing POS printer or backend database?',
      a: 'Absolutely. OmniConnect exposes REST webhooks, JSON payload dumps ([PAYLOAD_START]), and direct database integrations for PostgreSQL, Drizzle, and thermal kitchen receipt printers.',
    },
    {
      q: 'What channels and phone gateways are supported out of the box?',
      a: 'We support Meta WhatsApp Cloud API, Web Browser 16kHz WebSocket audio streaming, direct GSM SIM gateways, and SIP/PSTN enterprise call center trunking, along with Pakistani payment gateways (JazzCash, Easypaisa, Stripe).',
    },
  ];

  const deploymentSteps = [
    {
      stage: 'Phase 01',
      title: 'Knowledge Base Ingestion & Menu Mapping',
      desc: 'Ingest catalog JSON, operating hours, localized pricing, custom add-on rules, and dietary specifications into structured vector stores.',
      details: 'Our system automatically builds strict schema-validated tool definitions for order items, table reservations, and customer support lookups.',
      icon: Database,
      color: 'text-cyan-400 border-cyan-500/30 bg-cyan-500/10'
    },
    {
      stage: 'Phase 02',
      title: 'Roman Urdu & Code-Switching Calibration',
      desc: 'Fine-tune system instructions for natural bilingual comprehension across Urdu, English, Punjabi, and regional dialect variations.',
      details: 'Eliminates robotic translation bottlenecks by executing native speech-to-speech audio understanding at the model architecture layer.',
      icon: Globe,
      color: 'text-violet-400 border-violet-500/30 bg-violet-500/10'
    },
    {
      stage: 'Phase 03',
      title: 'Meta WhatsApp & SIP Trunk Provisioning',
      desc: 'Bind official Meta WhatsApp Business Cloud Webhooks or connect corporate SIP PSTN lines with dedicated 16kHz PCM audio buffers.',
      details: 'Configures secure SSL webhooks, automated fallback lines, and high-concurrency event queues for peak demand periods.',
      icon: PhoneCall,
      color: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10'
    },
    {
      stage: 'Phase 04',
      title: 'Sub-300ms WebGL & Audio Stream Benchmarking',
      desc: 'Execute real-time latency stress tests with 3D audio waveform visualizations and voice pitch sentiment tracking.',
      details: 'Verifies <300ms roundtrip delay, echo cancellation, background noise suppression, and function-calling trigger verification.',
      icon: Activity,
      color: 'text-amber-400 border-amber-500/30 bg-amber-500/10'
    },
    {
      stage: 'Phase 05',
      title: 'Autonomous Production Scaling & POS Dispatch',
      desc: 'Go live across 10,000+ concurrent channels with automated thermal printer dumps, SMS/WhatsApp receipts, and CRM sync.',
      details: 'Full administrative access to call logs, token budgets, sentiment analytics, and real-time agent parameter tuning.',
      icon: Cpu,
      color: 'text-rose-400 border-rose-500/30 bg-rose-500/10'
    }
  ];

  return (
    <div className="space-y-24 text-white pb-24 relative z-10">
      
      {/* ====================================================================== */}
      {/* 1. SPACEX / APPLE-GRADE 3D HERO SECTION                                 */}
      {/* ====================================================================== */}
      <section className="relative rounded-3xl border border-white/15 bg-[#030712]/90 p-8 sm:p-14 shadow-[0_20px_50px_rgba(0,0,0,0.9)] overflow-hidden backdrop-blur-2xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          
          {/* Left Hero Column: 3D Text & Magnetic Controls */}
          <div className="lg:col-span-7 space-y-8 relative z-20">
            <ThreeText3D
              text="Every Call Answered. Zero Delay."
              subtext="Automate enterprise customer phone calls and WhatsApp orders with sub-300ms Roman Urdu & English voice intelligence. Uninterrupted 24/7 reliability with direct POS & CRM synchronization."
              gradient="from-white via-cyan-100 to-violet-300"
            />

            {/* Interactive Magnetic CTA Cluster */}
            <div className="flex flex-wrap items-center gap-4 pt-4">
              <MagneticButton
                variant="primary"
                onClick={onOpenWizard}
                className="py-4 px-8 text-base shadow-[0_0_30px_rgba(124,58,237,0.5)]"
              >
                <Sparkles className="w-5 h-5 text-amber-300 animate-spin" />
                <span>Build Your AI Agent</span>
                <ArrowRight className="w-5 h-5 text-white" />
              </MagneticButton>

              <MagneticButton
                variant="cyan"
                onClick={onNavigateMarketplace}
                className="py-4 px-7 text-base"
              >
                <UtensilsCrossed className="w-5 h-5 text-cyan-200" />
                <span>Explore Agent Hub</span>
              </MagneticButton>

              <MagneticButton
                variant="emerald"
                onClick={onNavigateConsole}
                className="py-4 px-7 text-base"
              >
                <PhoneCall className="w-5 h-5 text-emerald-200" />
                <span>Live Voice Console</span>
              </MagneticButton>
            </div>


          </div>

          {/* Right Hero Column: Interactive Three.js WebGL Core */}
          <div className="lg:col-span-5 relative">
            <ThreeHeroCanvas />
          </div>
        </div>

        {/* Floating 3D Metrics Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-12 pt-8 border-t border-white/10">
          <div className="p-5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md hover:border-cyan-500/50 transition-all hover:scale-[1.02] shadow-xl">
            <div className="flex items-center gap-2 text-cyan-400 mb-1">
              <Phone className="w-4 h-4" />
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Daily Calls</span>
            </div>
            <p className="text-3xl font-black text-white">142,850+</p>
            <p className="text-xs text-slate-400 mt-1">99.98% Autonomous Resolution</p>
          </div>

          <div className="p-5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md hover:border-violet-500/50 transition-all hover:scale-[1.02] shadow-xl">
            <div className="flex items-center gap-2 text-violet-400 mb-1">
              <Clock className="w-4 h-4" />
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Avg Latency</span>
            </div>
            <p className="text-3xl font-black text-white">280ms</p>
            <p className="text-xs text-slate-400 mt-1">Faster Than Human Perception</p>
          </div>

          <div className="p-5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md hover:border-emerald-500/50 transition-all hover:scale-[1.02] shadow-xl">
            <div className="flex items-center gap-2 text-emerald-400 mb-1">
              <TrendingUp className="w-4 h-4" />
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Cost Savings</span>
            </div>
            <p className="text-3xl font-black text-white">82%</p>
            <p className="text-xs text-slate-400 mt-1">Reduced BPO Payroll Overhead</p>
          </div>

          <div className="p-5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md hover:border-amber-500/50 transition-all hover:scale-[1.02] shadow-xl">
            <div className="flex items-center gap-2 text-amber-400 mb-1">
              <Users className="w-4 h-4" />
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Voice Agents</span>
            </div>
            <p className="text-3xl font-black text-white">500+ Active</p>
            <p className="text-xs text-slate-400 mt-1">Enterprise Multi-Tenants</p>
          </div>
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 2. REGIONAL MARKET STORYTELLING & DEEP-DIVE ARCHITECTURE                */}
      {/* ====================================================================== */}
      <section className="bg-[#090d16] border border-white/10 rounded-3xl p-8 sm:p-14 space-y-10 relative overflow-hidden">
        <div className="max-w-4xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-violet-500/10 border border-violet-500/30 text-violet-400 text-xs font-black uppercase tracking-widest">
            <Globe className="w-4 h-4" />
            Regional Market Insight • South Asia & Middle East
          </div>
          <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight">
            Why Traditional Call Centers Fail in Roman Urdu & Code-Switched Environments
          </h2>
          <p className="text-slate-300 text-base leading-relaxed font-normal">
            In markets like Pakistan, UAE, and Saudi Arabia, over 85% of consumer interactions occur via voice calls and WhatsApp voice notes. Customers naturally blend Roman Urdu, English, and local dialects (e.g., <em>"Mera order INQ-4829 dispatched hua hai ya nahi? Please rider ko speed up karayein"</em>).
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4">
          {/* Legacy IVR Flaws */}
          <div className="p-8 rounded-3xl bg-rose-950/20 border border-rose-500/30 space-y-5">
            <div className="flex items-center gap-3 text-rose-400">
              <ZapOff className="w-6 h-6" />
              <h3 className="text-xl font-black text-white">Traditional STT-LLM-TTS Bottlenecks</h3>
            </div>
            <ul className="space-y-3 text-xs text-slate-300 font-medium">
              <li className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span><strong>2.4+ Seconds Audio Latency:</strong> Cascading Speech-to-Text, LLM processing, and Text-to-Speech synthesis cause awkward, jarring silences.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span><strong>Loss of Emotional Context:</strong> Transcribing audio to text strips out pitch, tone, urgency, and customer frustration markers.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span><strong>High BPO Churn & Cost:</strong> Call centers face 40%+ quarterly staff turnover, leading to inconsistent agent quality and high retraining expense.</span>
              </li>
            </ul>
          </div>

          {/* OmniConnect Native Gemini 2.0 Solution */}
          <div className="p-8 rounded-3xl bg-emerald-950/20 border border-emerald-500/30 space-y-5">
            <div className="flex items-center gap-3 text-emerald-400">
              <Zap className="w-6 h-6" />
              <h3 className="text-xl font-black text-white">OmniConnect Sub-300ms Native Multimodal OS</h3>
            </div>
            <ul className="space-y-3 text-xs text-slate-300 font-medium">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>Direct Speech-to-Speech Processing:</strong> Gemini 2.0 Live ingests 16kHz PCM audio buffers directly and emits natural voice streams under 300ms.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>Bilingual Code-Switching Fluency:</strong> Comprehends Roman Urdu, English, regional accents, and colloquial slang with 98.4% accuracy.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>Automated POS & CRM Integration:</strong> Triggers real-time function calls to dispatch kitchen tickets, update database records, and issue WhatsApp confirmations.</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 3. ARCHITECTURAL 3D CAPABILITIES & FEATURE NODES                       */}
      {/* ====================================================================== */}
      <section className="space-y-12">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-black uppercase tracking-widest">
            <Cpu className="w-4 h-4" />
            Next-Gen Neural Architecture
          </div>
          <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
            Engineered for High-Concurrency Enterprise Ops
          </h2>
          <p className="text-slate-400 text-base">
            From WhatsApp audio messages to live SIP phone lines, OmniConnect provides an unshakeable full-stack conversational engine.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Card 1 */}
          <div className="p-8 rounded-3xl bg-[#090d16] border border-white/10 hover:border-violet-500/50 transition-all duration-300 hover:-translate-y-2 group shadow-2xl relative overflow-hidden">
            <div className="w-14 h-14 rounded-2xl bg-violet-600/20 border border-violet-500/30 text-violet-400 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
              <Radio className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-black text-white mb-3 flex items-center justify-between">
              Sub-300ms Audio Pipeline
              <ArrowRight className="w-5 h-5 text-violet-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
            </h3>
            <p className="text-slate-400 text-sm leading-relaxed font-normal">
              Direct 16kHz PCM WebSocket stream feeding Gemini 2.0 Multimodal API. No cascading STT-TTS latency delays.
            </p>
          </div>

          {/* Card 2 */}
          <div className="p-8 rounded-3xl bg-[#090d16] border border-white/10 hover:border-cyan-500/50 transition-all duration-300 hover:-translate-y-2 group shadow-2xl relative overflow-hidden">
            <div className="w-14 h-14 rounded-2xl bg-cyan-600/20 border border-cyan-500/30 text-cyan-400 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
              <Globe className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-black text-white mb-3 flex items-center justify-between">
              Roman Urdu Native Agent
              <ArrowRight className="w-5 h-5 text-cyan-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
            </h3>
            <p className="text-slate-400 text-sm leading-relaxed font-normal">
              Understands code-switched Pakistani accents, slang, custom menu items, and localized customer preferences effortlessly.
            </p>
          </div>

          {/* Card 3 */}
          <div className="p-8 rounded-3xl bg-[#090d16] border border-white/10 hover:border-emerald-500/50 transition-all duration-300 hover:-translate-y-2 group shadow-2xl relative overflow-hidden">
            <div className="w-14 h-14 rounded-2xl bg-emerald-600/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
              <Database className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-black text-white mb-3 flex items-center justify-between">
              Automated POS & Order Sync
              <ArrowRight className="w-5 h-5 text-emerald-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
            </h3>
            <p className="text-slate-400 text-sm leading-relaxed font-normal">
              Function-calling trigger automatically parses items, total prices, addresses, and dumps structured JSON directly to kitchen printers.
            </p>
          </div>
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 4. STEP-BY-STEP 5-STAGE IMPLEMENTATION ROADMAP                        */}
      {/* ====================================================================== */}
      <section className="bg-[#090d16] border border-white/10 rounded-3xl p-8 sm:p-12 space-y-10">
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-black uppercase tracking-widest">
            <Workflow className="w-4 h-4" />
            Implementation Blueprint
          </div>
          <h2 className="text-3xl sm:text-4xl font-black text-white">
            5-Stage Enterprise Deployment Roadmap
          </h2>
          <p className="text-slate-400 text-sm">
            From initial knowledge base ingestion to 10,000+ concurrent channel deployment in under 24 hours.
          </p>
        </div>

        {/* Interactive Step Switcher */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {deploymentSteps.map((step, idx) => {
            const IconComp = step.icon;
            const isActive = activeRoadmapStage === idx;
            return (
              <button
                key={idx}
                onClick={() => setActiveRoadmapStage(idx)}
                className={`p-4 rounded-2xl text-left border transition-all space-y-2 ${
                  isActive
                    ? 'bg-white/10 border-cyan-400 text-white shadow-lg'
                    : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono font-bold">
                  <span className={step.color.split(' ')[0]}>{step.stage}</span>
                  {isActive && <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />}
                </div>
                <div className="text-xs font-black text-white truncate">{step.title}</div>
              </button>
            );
          })}
        </div>

        {/* Selected Stage Detail Panel */}
        <div className="p-8 rounded-3xl bg-slate-950 border border-white/10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-8 space-y-4">
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-2xl ${deploymentSteps[activeRoadmapStage].color}`}>
                {React.createElement(deploymentSteps[activeRoadmapStage].icon, { className: 'w-6 h-6' })}
              </div>
              <div>
                <span className="text-xs font-mono font-bold text-slate-400 uppercase">
                  {deploymentSteps[activeRoadmapStage].stage} Operational Phase
                </span>
                <h3 className="text-2xl font-black text-white">
                  {deploymentSteps[activeRoadmapStage].title}
                </h3>
              </div>
            </div>
            <p className="text-slate-300 text-sm leading-relaxed font-medium">
              {deploymentSteps[activeRoadmapStage].desc}
            </p>
            <p className="text-xs text-slate-400 leading-relaxed font-mono bg-white/5 p-4 rounded-xl border border-white/10">
              ⚡ <strong>Engineering Detail:</strong> {deploymentSteps[activeRoadmapStage].details}
            </p>
          </div>

          <div className="md:col-span-4 p-6 rounded-2xl bg-white/5 border border-white/10 space-y-4 text-center">
            <div className="text-xs font-mono text-cyan-400 font-bold uppercase">Target SLA Metric</div>
            <div className="text-3xl font-black text-white">&lt; 24 Hours</div>
            <div className="text-xs text-slate-400">Time to full production deployment with active SIP trunks and WhatsApp webhooks.</div>
            <MagneticButton
              variant="cyan"
              onClick={onOpenWizard}
              className="w-full py-3 text-xs"
            >
              <span>Start Stage 1 Setup</span>
              <ArrowRight className="w-4 h-4" />
            </MagneticButton>
          </div>
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 5. INTERACTIVE SLA BENCHMARK MATRIX TABLE                              */}
      {/* ====================================================================== */}
      <section className="bg-[#090d16] border border-white/10 rounded-3xl p-8 sm:p-12 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-black uppercase tracking-widest mb-3">
              <BarChart3 className="w-4 h-4" />
              Technical Comparison Matrix
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-white">
              Enterprise Voice Benchmark Specifications
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-400">
            * Benchmarked on 10,000 concurrent simulated lines in South Asian market conditions.
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-slate-400 font-mono uppercase">
                <th className="py-4 px-4">Performance Vector</th>
                <th className="py-4 px-4">Legacy Human Call Center</th>
                <th className="py-4 px-4">Standard STT-LLM-TTS Stack</th>
                <th className="py-4 px-4 text-cyan-400 font-black">OmniConnect Gemini 2.0 Live OS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-300 font-medium">
              <tr>
                <td className="py-4 px-4 font-bold text-white">Turn Latency</td>
                <td className="py-4 px-4 text-rose-400">3,000ms - 15,000ms (Hold)</td>
                <td className="py-4 px-4 text-amber-400">2,200ms - 3,500ms</td>
                <td className="py-4 px-4 text-emerald-400 font-black">280ms - 310ms (Native)</td>
              </tr>
              <tr>
                <td className="py-4 px-4 font-bold text-white">Code-Switching Fluency</td>
                <td className="py-4 px-4">High (Variable Agent Skill)</td>
                <td className="py-4 px-4 text-rose-400">Low (Fails on Roman Urdu)</td>
                <td className="py-4 px-4 text-emerald-400 font-black">98.4% Accuracy (Native)</td>
              </tr>
              <tr>
                <td className="py-4 px-4 font-bold text-white">Concurrency Limit</td>
                <td className="py-4 px-4 text-rose-400">50 - 100 Seats (Capped)</td>
                <td className="py-4 px-4">500 Seats (Rate Limited)</td>
                <td className="py-4 px-4 text-emerald-400 font-black">10,000+ Concurrent Lines</td>
              </tr>
              <tr>
                <td className="py-4 px-4 font-bold text-white">POS / CRM Automation</td>
                <td className="py-4 px-4 text-rose-400">Manual Data Entry (Typos)</td>
                <td className="py-4 px-4">Delayed Batch Sync</td>
                <td className="py-4 px-4 text-emerald-400 font-black">Real-Time Function Trigger</td>
              </tr>
              <tr>
                <td className="py-4 px-4 font-bold text-white">Monthly Operating Cost</td>
                <td className="py-4 px-4 text-rose-400">PKR 1.2M - 3.5M Payroll</td>
                <td className="py-4 px-4 text-amber-400">PKR 600K SaaS Overhead</td>
                <td className="py-4 px-4 text-emerald-400 font-black">80%+ Cost Reduction</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 6. FEATURED AGENTS SHOWCASE GRID                                      */}
      {/* ====================================================================== */}
      <section className="space-y-10 bg-[#090d16]/80 p-8 sm:p-12 rounded-3xl border border-white/10 backdrop-blur-xl">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-violet-500/10 border border-violet-500/30 text-violet-400 text-xs font-black uppercase tracking-wider mb-3">
              <UtensilsCrossed className="w-3.5 h-3.5" />
              Pre-Configured Voice Agents
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-white">
              Instant Deployment Ready
            </h2>
          </div>

          <MagneticButton
            variant="cyan"
            onClick={onNavigateMarketplace}
            className="text-xs py-3 px-6"
          >
            <span>View All Agents</span>
            <ArrowRight className="w-4 h-4" />
          </MagneticButton>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Object.entries(RESTAURANTS).slice(0, 3).map(([id, tenant]) => (
            <div
              key={id}
              onClick={() => onSelectAgentTenant && onSelectAgentTenant(id as RestaurantId)}
              className="p-6 rounded-2xl bg-white/5 border border-white/10 hover:border-violet-500/60 hover:bg-white/10 transition-all cursor-pointer group space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/30">
                  {tenant.nameUrdu}
                </span>
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              </div>

              <div>
                <h4 className="text-xl font-black text-white group-hover:text-cyan-300 transition-colors">
                  {tenant.name}
                </h4>
                <p className="text-xs text-slate-400 mt-1 font-medium">
                  {tenant.tagline}
                </p>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-white/10 text-xs font-bold text-slate-300">
                <span>Menu Items: {tenant.categories?.length || 3} Categories</span>
                <span className="text-cyan-400 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  Launch Voice Agent →
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 7. ENTERPRISE PRICING & SLA PLANS                                      */}
      {/* ====================================================================== */}
      <section className="bg-[#090d16] border border-white/10 rounded-3xl p-8 sm:p-14 space-y-12">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-black uppercase tracking-widest">
            <DollarSign className="w-4 h-4" />
            Transparent Enterprise Pricing
          </div>
          <h2 className="text-3xl sm:text-5xl font-black text-white">
            Scale From Single Outlets to National Contact Centers
          </h2>
          <p className="text-slate-400 text-sm">
            Zero setup fee. Transparent usage tiers with guaranteed sub-300ms SLA and dedicated support.
          </p>

          {/* Monthly / Annual Toggle */}
          <div className="inline-flex items-center bg-white/5 border border-white/10 p-1 rounded-2xl text-xs font-bold mt-4">
            <button
              onClick={() => setPricingPeriod('monthly')}
              className={`px-5 py-2 rounded-xl transition-all ${
                pricingPeriod === 'monthly' ? 'bg-cyan-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
              }`}
            >
              Monthly Billing
            </button>
            <button
              onClick={() => setPricingPeriod('annual')}
              className={`px-5 py-2 rounded-xl transition-all flex items-center gap-1.5 ${
                pricingPeriod === 'annual' ? 'bg-cyan-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>Annual Billing</span>
              <span className="text-[10px] bg-emerald-400 text-black px-2 py-0.5 rounded-full font-black">
                Save 20%
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Starter Plan */}
          <div className="p-8 rounded-3xl bg-white/5 border border-white/10 space-y-6 flex flex-col justify-between hover:border-cyan-500/40 transition-all">
            <div className="space-y-4">
              <span className="text-xs font-mono font-bold uppercase text-slate-400">Single Business Outlet</span>
              <h3 className="text-2xl font-black text-white">Starter Voice Agent</h3>
              <div className="text-4xl font-black text-white">
                {pricingPeriod === 'annual' ? '$199' : '$249'}
                <span className="text-xs text-slate-400 font-normal"> / month</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Ideal for individual restaurants, clinics, or boutiques automating WhatsApp voice orders and phone bookings.
              </p>
              <ul className="space-y-2.5 text-xs text-slate-300 font-medium border-t border-white/10 pt-4">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>Up to 5,000 Voice Minutes / Mo</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>Meta WhatsApp Business Webhook Integration</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>Roman Urdu & English Multimodal Engine</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>Live Web Booking Console & Audio Logs</span>
                </li>
              </ul>
            </div>
            <MagneticButton
              variant="cyan"
              onClick={() => {
                if (onOpenCheckout) {
                  onOpenCheckout({
                    id: 'STARTER',
                    name: 'Starter Voice Agent',
                    priceUSD: pricingPeriod === 'annual' ? 199 : 249,
                    pricePKR: pricingPeriod === 'annual' ? 55000 : 69000,
                    billingPeriod: pricingPeriod,
                    voiceMinutes: '5,000 Mins / Month',
                    features: [
                      'Up to 5,000 Voice Minutes / Mo',
                      'Meta WhatsApp Business Webhook Integration',
                      'Roman Urdu & English Multimodal Engine',
                      'Live Web Booking Console & Audio Logs',
                    ],
                  });
                } else {
                  onOpenWizard();
                }
              }}
              className="w-full py-3.5 text-xs"
            >
              <span>Subscribe Starter Plan</span>
            </MagneticButton>
          </div>

          {/* Franchise Pro Plan */}
          <div className="p-8 rounded-3xl bg-gradient-to-b from-violet-900/40 via-slate-900 to-slate-950 border-2 border-violet-500 space-y-6 flex flex-col justify-between relative shadow-[0_0_40px_rgba(124,58,237,0.3)]">
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-violet-600 text-white text-[10px] font-black uppercase px-3.5 py-1 rounded-full tracking-wider shadow-md">
              Most Popular Enterprise Choice
            </div>
            <div className="space-y-4">
              <span className="text-xs font-mono font-bold uppercase text-violet-300">Multi-Branch Franchise</span>
              <h3 className="text-2xl font-black text-white">Franchise Pro OS</h3>
              <div className="text-4xl font-black text-white">
                {pricingPeriod === 'annual' ? '$499' : '$599'}
                <span className="text-xs text-slate-400 font-normal"> / month</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Designed for multi-location food chains, logistics centers, and retail chains with POS receipt printer dumping.
              </p>
              <ul className="space-y-2.5 text-xs text-slate-200 font-medium border-t border-white/10 pt-4">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-violet-400 shrink-0" />
                  <span>Up to 25,000 Voice Minutes / Mo</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-violet-400 shrink-0" />
                  <span>Direct POS Thermal Kitchen Printer Webhooks</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-violet-400 shrink-0" />
                  <span>Custom Voice Persona Cloning & Accent Tuning</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-violet-400 shrink-0" />
                  <span>Role-Based Multi-User Admin Access</span>
                </li>
              </ul>
            </div>
            <MagneticButton
              variant="primary"
              onClick={() => {
                if (onOpenCheckout) {
                  onOpenCheckout({
                    id: 'FRANCHISE_PRO',
                    name: 'Franchise Pro OS',
                    priceUSD: pricingPeriod === 'annual' ? 499 : 599,
                    pricePKR: pricingPeriod === 'annual' ? 138000 : 165000,
                    billingPeriod: pricingPeriod,
                    voiceMinutes: '25,000 Mins / Month',
                    features: [
                      'Up to 25,000 Voice Minutes / Mo',
                      'Direct POS Thermal Kitchen Printer Webhooks',
                      'Custom Voice Persona Cloning & Accent Tuning',
                      'Role-Based Multi-User Admin Access',
                    ],
                  });
                } else {
                  onOpenWizard();
                }
              }}
              className="w-full py-3.5 text-xs"
            >
              <span>Subscribe Franchise Pro</span>
            </MagneticButton>
          </div>

          {/* BPO Global Scale Plan */}
          <div className="p-8 rounded-3xl bg-white/5 border border-white/10 space-y-6 flex flex-col justify-between hover:border-emerald-500/40 transition-all">
            <div className="space-y-4">
              <span className="text-xs font-mono font-bold uppercase text-slate-400">Enterprise Contact Center</span>
              <h3 className="text-2xl font-black text-white">BPO Contact Scale</h3>
              <div className="text-4xl font-black text-white">
                Custom
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                High-concurrency PSTN/SIP trunks, dedicated Cloud Run nodes, 99.99% uptime SLA, and custom model fine-tuning.
              </p>
              <ul className="space-y-2.5 text-xs text-slate-300 font-medium border-t border-white/10 pt-4">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Unlimited Voice Minutes & Concurrency</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Dedicated SIP Trunks & Private Cloud Compute</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>99.99% Uptime Guarantee with Dedicated Engineer</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>On-Premise PostgreSQL & Compliance Archiving</span>
                </li>
              </ul>
            </div>
            <MagneticButton
              variant="emerald"
              onClick={() => {
                if (onOpenContactSales) {
                  onOpenContactSales();
                } else {
                  onNavigateConsole();
                }
              }}
              className="w-full py-3.5 text-xs"
            >
              <span>Contact Enterprise Sales</span>
            </MagneticButton>
          </div>
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 8. ACCORDION FAQ SECTION                                               */}
      {/* ====================================================================== */}
      <section className="max-w-4xl mx-auto space-y-8">
        <div className="text-center space-y-3">
          <h2 className="text-3xl sm:text-4xl font-black text-white">
            Frequently Asked Questions
          </h2>
          <p className="text-slate-400 text-sm">
            Everything you need to know about our sub-300ms Roman Urdu voice agent platform.
          </p>
        </div>

        <div className="space-y-4">
          {faqs.map((faq, index) => {
            const isOpen = openFaqIndex === index;
            return (
              <div
                key={index}
                className="rounded-2xl border border-white/10 bg-[#090d16] overflow-hidden transition-all"
              >
                <button
                  onClick={() => toggleFaq(index)}
                  className="w-full p-6 text-left font-black text-base text-white flex items-center justify-between gap-4 hover:text-cyan-400 transition-colors"
                >
                  <span>{faq.q}</span>
                  {isOpen ? (
                    <ChevronUp className="w-5 h-5 text-cyan-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-6 pb-6 text-slate-300 text-sm leading-relaxed border-t border-white/5 pt-4">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 9. NEWSLETTER / UPDATES CTA                                             */}
      {/* ====================================================================== */}
      <section className="rounded-3xl bg-gradient-to-r from-violet-900/60 via-indigo-900/60 to-slate-900 border border-violet-500/30 p-8 sm:p-12 text-center space-y-6 shadow-[0_0_50px_rgba(124,58,237,0.3)]">
        <h3 className="text-3xl font-black text-white">
          Stay Ahead of Voice AI Technology
        </h3>
        <p className="text-slate-300 text-sm max-w-xl mx-auto">
          Get weekly insights on sub-300ms voice agents, WhatsApp automation, and Gemini 2.0 multimodal voice updates.
        </p>

        {newsletterSubscribed ? (
          <div className="p-4 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black text-sm max-w-md mx-auto flex items-center justify-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <span>Successfully Subscribed to Voice AI Updates!</span>
          </div>
        ) : (
          <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row items-center justify-center gap-3 max-w-md mx-auto">
            <input
              type="email"
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your enterprise email..."
              required
              className="w-full px-5 py-3.5 rounded-2xl bg-slate-900/90 border border-white/20 text-white placeholder-slate-400 text-sm focus:outline-none focus:border-cyan-400 font-medium"
            />
            <MagneticButton variant="emerald" className="w-full sm:w-auto py-3.5 px-6 shrink-0">
              <span>Subscribe</span>
            </MagneticButton>
          </form>
        )}
      </section>
    </div>
  );
};

