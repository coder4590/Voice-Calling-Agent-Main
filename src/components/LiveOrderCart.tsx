import React from 'react';
import { ShoppingBag, Truck, MapPin, PhoneCall, CheckCircle2, Clock, DollarSign, PackageCheck } from 'lucide-react';
import { Order } from '../types';

interface LiveOrderCartProps {
  orders: Order[];
  activeOrderId?: string | null;
}

export const LiveOrderCart: React.FC<LiveOrderCartProps> = ({ orders, activeOrderId }) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2 uppercase tracking-wider">
            Chatkhara Original Orders
            <span className="bg-[#FF6321]/10 text-[#FF6321] border border-[#FF6321]/20 text-[10px] font-mono px-2.5 py-0.5 rounded uppercase">
              LIVE DB
            </span>
          </h2>
          <p className="text-xs text-[#8E9299] font-mono mt-0.5">
            Orders placed automatically by voice agent via Gemini tool call <code className="text-[#FF6321]">place_order()</code>
          </p>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="bg-[#151619] border border-[#2A2B2F] rounded-2xl p-12 text-center flex flex-col items-center justify-center">
          <div className="w-16 h-16 rounded-2xl bg-[#1C1D21] border border-[#2A2B2F] flex items-center justify-center text-[#8E9299] mb-4">
            <PackageCheck className="w-8 h-8 text-[#FF6321]" />
          </div>
          <h3 className="text-base font-bold text-white uppercase tracking-wider">No Orders Drafted Yet</h3>
          <p className="text-xs text-[#8E9299] font-mono mt-1 max-w-sm">
            Start a voice call with Fatima to place an order. Once confirmed, the order will automatically register here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {orders.map((order) => {
            const isActive = order.id === activeOrderId;
            return (
              <div
                key={order.id}
                id={`order-card-${order.id}`}
                className={`bg-[#151619] border rounded-2xl p-6 transition-all duration-300 relative overflow-hidden flex flex-col justify-between ${
                  isActive
                    ? 'border-[#FF6321] ring-2 ring-[#FF6321]/30 shadow-2xl shadow-[#FF6321]/10 scale-[1.02]'
                    : 'border-[#2A2B2F] hover:border-slate-700'
                }`}
              >
                {/* Active Call Badge Glow */}
                {isActive && (
                  <div className="absolute top-0 right-0 bg-[#FF6321] text-black text-[10px] font-mono font-bold uppercase tracking-wider px-3 py-1 rounded-bl-xl flex items-center gap-1 shadow-md">
                    <span className="w-1.5 h-1.5 rounded-full bg-black animate-ping"></span> Just Placed
                  </div>
                )}

                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <span className="text-xs font-mono font-bold text-[#FF6321] bg-[#0C0D0E] px-2.5 py-1 rounded-lg border border-[#2A2B2F] inline-block mb-1">
                        {order.orderNumber}
                      </span>
                      <h4 className="text-base font-bold text-white flex items-center gap-1.5">
                        {order.customerName}
                      </h4>
                    </div>
                    <span className="text-[10px] font-mono font-bold uppercase px-2.5 py-1 rounded bg-[#FF6321] text-black">
                      {order.deliveryType}
                    </span>
                  </div>

                  {/* Caller ID & Source */}
                  <div className="text-xs text-[#8E9299] font-mono space-y-1 mb-4 pb-3 border-b border-[#2A2B2F]">
                    <div className="flex items-center gap-1.5">
                      <PhoneCall className="w-3.5 h-3.5 text-[#FF6321]" />
                      <span className="text-slate-200">{order.callerId}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#FF6321]" />
                      <span className="text-slate-200">
                        {order.deliveryAddress === 'PICKUP' ? 'Self Pickup at Restaurant' : order.deliveryAddress}
                      </span>
                    </div>
                  </div>

                  {/* Items Ordered List */}
                  <div className="space-y-2 mb-4">
                    <p className="text-[10px] font-mono font-bold text-[#8E9299] uppercase tracking-wider">
                      ORDERED ITEMS:
                    </p>
                    <ul className="space-y-1.5">
                      {order.items.map((item, idx) => (
                        <li key={idx} className="flex items-center justify-between text-xs text-slate-200 bg-[#0C0D0E] p-2.5 rounded-lg border border-[#2A2B2F]">
                          <span className="font-medium text-slate-100">{item.name}</span>
                          <span className="font-mono font-bold text-[#FF6321]">
                            {item.pricePKR} PKR
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Footer Total & Time */}
                <div className="pt-3 border-t border-[#2A2B2F] flex items-center justify-between font-mono">
                  <div>
                    <span className="text-[10px] text-[#8E9299] uppercase tracking-wider block">TOTAL</span>
                    <span className="text-xl font-bold text-white">
                      {order.totalPKR} PKR
                    </span>
                  </div>
                  <span className="text-[11px] text-[#8E9299] flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[#FF6321]" />
                    {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
