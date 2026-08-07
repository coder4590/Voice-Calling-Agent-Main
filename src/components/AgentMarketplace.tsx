import React, { useState } from 'react';
import { Bot, PhoneCall, Sparkles, CheckCircle2, ArrowRight, Smartphone, Settings, UtensilsCrossed, Wifi, ShoppingBag, Stethoscope, Building2, Car, Lock, Key, CalendarCheck } from 'lucide-react';
import { RestaurantInfo, RestaurantId, UserProfile, AgentBooking } from '../types';
import { RESTAURANTS } from '../data/menu';

interface AgentMarketplaceProps {
  onSelectAgentTenant: (id: RestaurantId) => void;
  onOpenWizard: () => void;
  customTenants: RestaurantInfo[];
  onSignUpSingleAgentPortal?: (agentId: RestaurantId) => void;
  currentUser?: UserProfile | null;
  userBookings?: AgentBooking[];
  onBookAgent?: (agentId: RestaurantId) => void;
}

interface AgentTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  status: 'ACTIVE' | 'COMING_SOON';
  tenantId?: RestaurantId;
  icon: React.ElementType;
  badgeColor: string;
  voiceDefault: string;
  features: string[];
}

export const AgentMarketplace: React.FC<AgentMarketplaceProps> = ({
  onSelectAgentTenant,
  onOpenWizard,
  customTenants,
  onSignUpSingleAgentPortal,
  currentUser,
  userBookings,
  onBookAgent,
}) => {
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'COMING_SOON'>('ALL');

  const templates: AgentTemplate[] = [
    {
      id: 'agent-super-ideal-bakers',
      name: 'Super Ideal Bakers Order Taker',
      category: 'Pizzas & Fast Food',
      description: 'Human-like Roman Urdu order taker Fatima for Super Ideal Bakers. Takes pizza, burger, sandwich & shawarma orders with natural conversational warmth ("Acha, theek hai", "Sahi ho gaya").',
      status: 'ACTIVE',
      tenantId: 'super_ideal_bakers',
      icon: UtensilsCrossed,
      badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
      voiceDefault: 'Fatima (Kore / Aoede)',
      features: [
        'Warm Roman Urdu Greeting & Responses',
        'Pizzas, Burgers, Sandwiches & Shawarma Menu',
        'Natural Fillers ("Acha, theek hai", "Sahi ho gaya")',
        'Ultra-Low Token Usage & Instant Sync',
      ],
    },
    {
      id: 'agent-restaurant',
      name: 'Restaurant Order Taking Agent',
      category: 'Food & Hospitality',
      description: 'Human-like Roman Urdu agent that presents menu items, takes delivery addresses, calculates total PKR bill, and handles live order modifications.',
      status: 'ACTIVE',
      tenantId: 'chatkhara',
      icon: UtensilsCrossed,
      badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
      voiceDefault: 'Fatima (Kore)',
      features: [
        'Roman Urdu Conversational Flow',
        'Live Item Add/Remove Modifications',
        'WhatsApp Text & Voice Notes Webhook',
        'JSON Payload Real-Time Sync',
      ],
    },
    {
      id: 'agent-isp',
      name: 'ISP & Broadband Support Representative',
      category: 'Telecom & ISP',
      description: 'Mariam ISP customer care agent that assists with Fibre package upgrades (20/50/100 Mbps), account balance inquiries, and router signal troubleshooting.',
      status: 'ACTIVE',
      tenantId: 'mariam_isp',
      icon: Wifi,
      badgeColor: 'bg-blue-100 text-blue-800 border-blue-200',
      voiceDefault: 'Usman (Puck)',
      features: [
        'Account ID & Phone Verification',
        'Fibre Bandwidth Upgrade Guidance',
        'PON / LOS Router Light Diagnostics',
        'Automated Support Ticket Payload',
      ],
    },
    {
      id: 'agent-ecommerce',
      name: 'E-Commerce Concierge & Order Tracker',
      category: 'Retail & Fashion',
      description: 'Automated shopping assistant for Shopify and WooCommerce stores to look up tracking IDs, process return requests, and recommend products.',
      status: 'COMING_SOON',
      icon: ShoppingBag,
      badgeColor: 'bg-purple-100 text-purple-800 border-purple-200',
      voiceDefault: 'Zainab (Aoede)',
      features: [
        'Courier Tracking Number Lookup',
        'Product Catalog Search & Stock Check',
        'Size Guide & Exchange Assistance',
        'WhatsApp Abandoned Cart Recovery',
      ],
    },
    {
      id: 'agent-clinic',
      name: 'Clinic & Dental Appointment Scheduler',
      category: 'Healthcare & Wellness',
      description: 'Polite healthcare receptionist that checks doctor slot availability, books consultations, and sends WhatsApp confirmation reminders.',
      status: 'COMING_SOON',
      icon: Stethoscope,
      badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      voiceDefault: 'Ayesha (Charon)',
      features: [
        'Doctor Shift Slot Management',
        'Patient Name & Contact Capture',
        'WhatsApp SMS Appointment Reminder',
        'Specialty Consultation Triage',
      ],
    },
    {
      id: 'agent-realestate',
      name: 'Real Estate & Property Lead Qualifier',
      category: 'Property & Housing',
      description: 'Property sales agent that filters leads by budget, location preferences, plot/apartment sizes, and schedules site tours.',
      status: 'COMING_SOON',
      icon: Building2,
      badgeColor: 'bg-indigo-100 text-indigo-800 border-indigo-200',
      voiceDefault: 'Tariq (Fenrir)',
      features: [
        'Budget & Location Matching',
        'Site Visit Date Booking',
        'Property Brochure PDF Dispatch',
        'CRM Lead Score Sync',
      ],
    },
    {
      id: 'agent-autodealer',
      name: 'Auto Dealership & Test Drive Booking',
      category: 'Automotive',
      description: 'Showroom assistant providing car model specs, financing estimation, trade-in valuations, and test drive reservations.',
      status: 'COMING_SOON',
      icon: Car,
      badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
      voiceDefault: 'Usman (Puck)',
      features: [
        'Vehicle Specs & Pricing Info',
        'Test Drive Calendar Slot Check',
        'Trade-In Appraisal Intake',
        'WhatsApp Quotation Generator',
      ],
    },
  ];

  const filteredTemplates = templates.filter((t) => {
    if (filter === 'ACTIVE') return t.status === 'ACTIVE';
    if (filter === 'COMING_SOON') return t.status === 'COMING_SOON';
    return true;
  });

  return (
    <div className="space-y-8 animate-fadeIn text-slate-900">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 rounded-3xl p-6 shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold uppercase tracking-wider mb-2">
            <Bot className="w-3.5 h-3.5" />
            Agent Directory & Marketplace
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Enterprise Agent Templates</h1>
          <p className="text-xs text-slate-500 mt-1">
            Deploy production-grade conversational agents or build custom branded tenants with zero prompt coding.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onOpenWizard}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-2 shrink-0 uppercase tracking-wider"
          >
            <Sparkles className="w-4 h-4" />
            + Spin Up Custom Agent
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setFilter('ALL')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            filter === 'ALL'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          All Agents ({templates.length + customTenants.length})
        </button>
        <button
          onClick={() => setFilter('ACTIVE')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            filter === 'ACTIVE'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          Active & Deployed
        </button>
        <button
          onClick={() => setFilter('COMING_SOON')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            filter === 'COMING_SOON'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          Template Marketplace
        </button>
      </div>

      {/* Grid of Custom Tenants if Any */}
      {customTenants.length > 0 && filter !== 'COMING_SOON' && (
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Your Custom Created Agents</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {customTenants.map((ct) => (
              <div
                key={ct.id}
                className="bg-white border-2 border-indigo-200 rounded-3xl p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                      CUSTOM ACTIVE
                    </span>
                    <span className="text-xs font-serif dir-rtl text-slate-600 font-bold">{ct.nameUrdu}</span>
                  </div>

                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">{ct.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{ct.tagline}</p>
                  </div>
                </div>

                <button
                  onClick={() => onSelectAgentTenant(ct.id)}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs flex items-center justify-center gap-2"
                >
                  <PhoneCall className="w-4 h-4" />
                  Launch Agent Console
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Grid of Agent Templates */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredTemplates.map((item) => {
          const IconComp = item.icon;
          return (
            <div
              key={item.id}
              className={`bg-white border rounded-3xl p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-6 relative overflow-hidden ${
                item.status === 'ACTIVE' ? 'border-slate-300' : 'border-slate-200 opacity-90'
              }`}
            >
              <div className="space-y-4">
                {/* Header Badge & Category */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center font-bold">
                      <IconComp className="w-5 h-5 text-indigo-600" />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        {item.category}
                      </span>
                      <span className="text-xs font-semibold text-slate-600">Voice: {item.voiceDefault}</span>
                    </div>
                  </div>

                  {item.status === 'ACTIVE' ? (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                      ACTIVE & DEPLOYED
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                      COMING SOON
                    </span>
                  )}
                </div>

                {/* Title & Description */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h3 className="text-lg font-bold text-slate-900">{item.name}</h3>
                    <span className="text-[10px] font-mono font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 shrink-0">
                      ⚡ PKR 0.25/sec
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed mt-1">{item.description}</p>
                </div>

                {/* Feature Checklist */}
                <div className="space-y-1.5 pt-2 border-t border-slate-100">
                  {item.features.map((feat, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs text-slate-700">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              {item.status === 'ACTIVE' && item.tenantId ? (
                <div className="pt-2">
                  <button
                    onClick={() => onSelectAgentTenant(item.tenantId!)}
                    className="w-full py-2.5 bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-black text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-2 uppercase tracking-wider"
                  >
                    <PhoneCall className="w-4 h-4" />
                    <span>Select Voice Order Agent</span>
                  </button>
                </div>
              ) : (
                <button
                  disabled
                  className="w-full py-2.5 bg-slate-100 text-slate-400 text-xs font-bold rounded-xl cursor-not-allowed uppercase tracking-wider"
                >
                  Template Locked (Coming Soon)
                </button>
              )}

            </div>
          );
        })}
      </div>
    </div>
  );
};
