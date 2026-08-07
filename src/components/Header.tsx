import React from 'react';
import { Bot, Sparkles, ShieldCheck, UserCheck, LogOut, User, ArrowRight, Workflow, Activity, ShoppingBag, BarChart3, PhoneCall, Utensils } from 'lucide-react';
import { SystemHealth, RestaurantId, UserProfile, AgentBooking } from '../types';
import { RESTAURANTS } from '../data/menu';
import { MagneticButton } from './3d/MagneticButton';

export type MainTabType = 'overview' | 'use_cases' | 'playground' | 'marketplace' | 'agent_page' | 'terminal' | 'menu' | 'orders' | 'analytics' | 'history' | 'bpo' | 'billing';

interface HeaderProps {
  health: SystemHealth | null;
  activeTab: MainTabType;
  setActiveTab: (tab: MainTabType) => void;
  selectedRestaurantId: RestaurantId;
  setSelectedRestaurantId: (id: RestaurantId) => void;
  onOpenWizard: () => void;
  currentUser?: UserProfile | null;
  userBookings?: AgentBooking[];
  onOpenAuth?: () => void;
  onSignOut?: () => void;
  onOpenContactSales?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  health,
  activeTab,
  setActiveTab,
  selectedRestaurantId,
  setSelectedRestaurantId,
  onOpenWizard,
  currentUser,
  userBookings = [],
  onOpenAuth,
  onSignOut,
  onOpenContactSales,
}) => {
  const activeRestaurant = RESTAURANTS[selectedRestaurantId] || RESTAURANTS.chatkhara;

  const handleNavClick = (sectionId?: string) => {
    setActiveTab('overview');
    if (sectionId) {
      setTimeout(() => {
        const element = document.getElementById(sectionId);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth' });
        }
      }, 50);
    }
  };

  return (
    <header className="sticky top-0 z-50 bg-[#030712]/80 backdrop-blur-xl border-b border-white/10 text-white shadow-[0_10px_30px_rgba(0,0,0,0.8)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4">
        
        {/* Left Branding */}
        <div className="flex items-center gap-3 shrink-0">
          <div
            onClick={() => setActiveTab('overview')}
            className="flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 via-indigo-600 to-violet-600 text-white flex items-center justify-center font-black shadow-[0_0_20px_rgba(6,182,212,0.5)] group-hover:scale-105 transition-all shrink-0 border border-white/20">
              <Bot className="w-5 h-5 text-white animate-pulse" />
            </div>
            <div className="flex flex-col">
              <span className="text-lg font-black text-white tracking-tight flex items-center gap-1.5 leading-none">
                Omni<span className="text-cyan-400 font-extrabold">Order</span>
                <span className="bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider hidden sm:inline-flex items-center gap-1">
                  AI Order System
                </span>
              </span>
              <span className="text-[10px] text-slate-400 font-medium tracking-wide mt-1">
                Automated Voice Order Taking & Sales OS
              </span>
            </div>
          </div>
        </div>

        {/* Center Nav Links - Focused Order System Nav */}
        <nav className="hidden lg:flex items-center gap-5 text-xs font-black tracking-wide text-slate-300">
          <button
            onClick={() => setActiveTab('overview')}
            className={`hover:text-cyan-400 transition-all flex items-center gap-1.5 ${
              activeTab === 'overview' ? 'text-cyan-400 font-black border-b-2 border-cyan-400 pb-0.5' : ''
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span>Home (3D Showcase)</span>
          </button>

          <button
            onClick={() => setActiveTab('agent_page')}
            className={`hover:text-cyan-400 transition-all flex items-center gap-1.5 ${
              activeTab === 'agent_page' || activeTab === 'terminal' ? 'text-cyan-400 font-black border-b-2 border-cyan-400 pb-0.5' : ''
            }`}
          >
            <PhoneCall className="w-3.5 h-3.5 text-cyan-400" />
            <span>Voice Order Taker</span>
          </button>

          <button
            onClick={() => setActiveTab('orders')}
            className={`hover:text-amber-400 transition-all flex items-center gap-1.5 ${
              activeTab === 'orders' ? 'text-amber-400 font-black border-b-2 border-amber-400 pb-0.5' : ''
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5 text-amber-400" />
            <span>Order Management</span>
          </button>

          <button
            onClick={() => setActiveTab('analytics')}
            className={`hover:text-emerald-400 transition-all flex items-center gap-1.5 ${
              activeTab === 'analytics' ? 'text-emerald-400 font-black border-b-2 border-emerald-400 pb-0.5' : ''
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Sales Dashboard</span>
          </button>

          <button
            onClick={() => setActiveTab('menu')}
            className={`hover:text-violet-400 transition-all flex items-center gap-1.5 ${
              activeTab === 'menu' ? 'text-violet-400 font-black border-b-2 border-violet-400 pb-0.5' : ''
            }`}
          >
            <Utensils className="w-3.5 h-3.5 text-violet-400" />
            <span>Menu Catalog</span>
          </button>

          <button
            onClick={() => setActiveTab('marketplace')}
            className={`hover:text-slate-200 transition-all ${
              activeTab === 'marketplace' ? 'text-white font-black border-b-2 border-slate-200 pb-0.5' : ''
            }`}
          >
            Agent Directory
          </button>
        </nav>

        {/* Right CTA Actions */}
        <div className="flex items-center gap-3 shrink-0">
          <MagneticButton
            variant="primary"
            onClick={onOpenWizard}
            className="text-xs py-2.5 px-4"
          >
            <Sparkles className="w-4 h-4 text-amber-300 animate-spin" />
            <span>Create Custom Agent</span>
          </MagneticButton>
        </div>
      </div>
    </header>
  );
};
