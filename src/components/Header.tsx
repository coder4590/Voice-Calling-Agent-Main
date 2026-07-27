import React from 'react';
import { UtensilsCrossed } from 'lucide-react';
import { SystemHealth } from '../types';

interface HeaderProps {
  health: SystemHealth | null;
  activeTab: 'terminal' | 'menu' | 'orders' | 'history' | 'bpo';
  setActiveTab: (tab: 'terminal' | 'menu' | 'orders' | 'history' | 'bpo') => void;
}

export const Header: React.FC<HeaderProps> = ({ health, activeTab, setActiveTab }) => {
  return (
    <header className="bg-[#121316]/90 border-b border-[#22242A] text-[#E0E0E0] sticky top-0 z-50 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Brand Identity */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-[#FF6321] rounded-xl flex items-center justify-center font-bold text-black shadow-md shadow-[#FF6321]/15 shrink-0">
            <UtensilsCrossed className="w-4 h-4 text-black" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-extrabold tracking-tight text-white uppercase">
                CHATKHARA <span className="text-[#FF6321] font-normal">ORIGINAL</span>
              </h1>
              <span className="text-[11px] text-[#8E9299] font-serif dir-rtl">
                (چٹخارہ اوریجنل)
              </span>
            </div>
            <p className="text-xs text-[#8E9299]">
              AI Voice Receptionists (Fatima, Mariam, Ariba, Rabia)
            </p>
          </div>
        </div>

        {/* Minimalist Navigation Tabs */}
        <nav className="flex items-center bg-[#1A1B20] p-1 rounded-xl border border-[#272930]">
          <button
            id="tab-terminal-btn"
            onClick={() => setActiveTab('terminal')}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'terminal'
                ? 'bg-[#FF6321] text-black font-bold shadow'
                : 'text-[#8E9299] hover:text-white'
            }`}
          >
            Voice Call
          </button>
          <button
            id="tab-menu-btn"
            onClick={() => setActiveTab('menu')}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'menu'
                ? 'bg-[#FF6321] text-black font-bold shadow'
                : 'text-[#8E9299] hover:text-white'
            }`}
          >
            Menu Board
          </button>
          <button
            id="tab-orders-btn"
            onClick={() => setActiveTab('orders')}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'orders'
                ? 'bg-[#FF6321] text-black font-bold shadow'
                : 'text-[#8E9299] hover:text-white'
            }`}
          >
            Orders {health?.totalOrders ? `(${health.totalOrders})` : ''}
          </button>
          <button
            id="tab-history-btn"
            onClick={() => setActiveTab('history')}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'history'
                ? 'bg-[#FF6321] text-black font-bold shadow'
                : 'text-[#8E9299] hover:text-white'
            }`}
          >
            Call Logs
          </button>
          <button
            id="tab-bpo-btn"
            onClick={() => setActiveTab('bpo')}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
              activeTab === 'bpo'
                ? 'bg-[#FF6321] text-black font-bold shadow'
                : 'text-[#8E9299] hover:text-white'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            BPO / ISP Gateway
          </button>
        </nav>
      </div>
    </header>
  );
};


