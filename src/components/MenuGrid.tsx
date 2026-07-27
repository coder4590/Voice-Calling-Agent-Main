import React from 'react';
import { CHATKHARA_MENU } from '../data/menu';
import { ShoppingBag, ShieldAlert } from 'lucide-react';

export const MenuGrid: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* Official Guardrail Banner */}
      <div className="bg-[#151619] border border-[#2A2B2F] rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-[#FF6321]/10 border border-[#FF6321]/20 text-[#FF6321] flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              Official Chatkhara Original Menu Knowledge Base
              <span className="text-[10px] bg-[#1C1D21] font-mono text-green-400 px-2.5 py-0.5 rounded border border-[#2A2B2F]">
                CATEGORY GUIDANCE ACTIVE
              </span>
            </h3>
            <p className="text-xs text-[#8E9299] mt-1 leading-relaxed">
              The voice agent guides users step-by-step through Breakfast, Appetizers, Tawa & BBQ, Karahi & Handi, Chinese, and Tandoor/Sides in conversational Roman Urdu.
            </p>
          </div>
        </div>
      </div>

      {/* Menu Cards Bento Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {CHATKHARA_MENU.map((item) => (
          <div
            key={item.id}
            id={`menu-card-${item.id}`}
            className="bg-[#151619] border border-[#2A2B2F] hover:border-[#FF6321]/50 rounded-2xl p-6 transition-all duration-300 flex flex-col justify-between group shadow-lg"
          >
            <div>
              <div className="flex items-start justify-between gap-3 mb-2">
                <div>
                  <span className="text-[10px] font-mono font-bold tracking-widest text-[#FF6321] uppercase px-2 py-0.5 rounded bg-[#FF6321]/10 border border-[#FF6321]/20 inline-block mb-2">
                    {item.category}
                  </span>
                  <h4 className="text-lg font-bold text-white group-hover:text-[#FF6321] transition-colors">
                    {item.name}
                  </h4>
                </div>
                <span className="text-right text-lg font-bold font-mono text-[#FF6321] shrink-0 bg-[#0C0D0E] px-3 py-1 rounded-xl border border-[#2A2B2F]">
                  {item.pricePKR} <span className="text-xs font-normal text-[#8E9299]">PKR</span>
                </span>
              </div>

              {/* Urdu Title */}
              <p className="text-base font-semibold text-slate-300 dir-rtl font-serif mb-2 text-right">
                {item.nameUrdu}
              </p>

              <p className="text-xs text-[#8E9299] leading-relaxed">
                {item.description}
              </p>
            </div>

            <div className="mt-5 pt-3 border-t border-[#2A2B2F] flex items-center justify-between">
              <span className="text-[11px] text-[#8E9299] font-serif dir-rtl text-right">
                {item.descriptionUrdu}
              </span>
              <div className="w-8 h-8 rounded-lg bg-[#1C1D21] border border-[#2A2B2F] flex items-center justify-center text-[#8E9299] group-hover:bg-[#FF6321] group-hover:text-black group-hover:border-[#FF6321] transition-all">
                <ShoppingBag className="w-4 h-4" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
