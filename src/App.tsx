import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { VoiceCallControl } from './components/VoiceCallControl';
import { MenuGrid } from './components/MenuGrid';
import { LiveOrderCart } from './components/LiveOrderCart';
import { CallHistoryModal } from './components/CallHistoryModal';
import { BpoIntegrationPanel } from './components/BpoIntegrationPanel';
import { SystemHealth, Order, CallLog } from './types';
import { CheckCircle2 } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<'terminal' | 'menu' | 'orders' | 'history' | 'bpo'>('terminal');
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [calls, setCalls] = useState<CallLog[]>([]);
  const [lastPlacedOrder, setLastPlacedOrder] = useState<Order | null>(null);

  const fetchHealthAndData = async () => {
    try {
      const fetchJson = async (path: string) => {
        try {
          const res = await fetch(path);
          if (res.ok) return await res.json();
        } catch (_) {
          // Silent fallback for transient connection blips
        }
        return null;
      };

      const [healthData, ordersData, callsData] = await Promise.all([
        fetchJson('/api/health'),
        fetchJson('/api/orders'),
        fetchJson('/api/calls'),
      ]);

      if (healthData) setHealth(healthData);
      if (ordersData) setOrders(ordersData);
      if (callsData) setCalls(callsData);
    } catch (err) {
      console.warn('Backend data polling paused during connection refresh');
    }
  };

  useEffect(() => {
    fetchHealthAndData();
    const interval = setInterval(fetchHealthAndData, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleOrderPlaced = (newOrder: Order) => {
    setOrders((prev) => [newOrder, ...prev.filter((o) => o.id !== newOrder.id)]);
    setLastPlacedOrder(newOrder);
    fetchHealthAndData();
  };

  const handleCallEnded = () => {
    fetchHealthAndData();
  };

  return (
    <div className="min-h-screen bg-[#0A0B0D] text-[#E0E0E0] font-sans selection:bg-[#FF6321] selection:text-black flex flex-col justify-between">
      <div>
        {/* Navigation & Header */}
        <Header health={health} activeTab={activeTab} setActiveTab={setActiveTab} />

        {/* Main Content Area */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
          {/* Order Placement Success Toast Notification */}
          {lastPlacedOrder && (
            <div className="bg-[#121316] border border-[#FF6321]/40 rounded-2xl p-4 shadow-xl flex items-center justify-between gap-4 animate-fadeIn">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FF6321] text-black flex items-center justify-center font-bold shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    Order #{lastPlacedOrder.orderNumber} Confirmed
                    <span className="text-xs font-serif text-[#FF6321] font-normal dir-rtl">
                      (آرڈر محفوظ ہو گیا)
                    </span>
                  </h4>
                  <p className="text-xs text-[#8E9299] mt-0.5">
                    Customer: <strong className="text-white">{lastPlacedOrder.customerName}</strong> • Total: <strong className="text-[#FF6321]">{lastPlacedOrder.totalPKR} PKR</strong> • Address: <strong className="text-white">{lastPlacedOrder.deliveryAddress}</strong>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveTab('orders')}
                className="px-4 py-2 bg-[#FF6321] hover:bg-[#ff7336] text-black text-xs font-bold rounded-xl transition-all shrink-0 uppercase tracking-wider"
              >
                View Order
              </button>
            </div>
          )}

          {/* Tab 1: Voice Call */}
          {activeTab === 'terminal' && (
            <div>
              <VoiceCallControl onOrderPlaced={handleOrderPlaced} onCallEnded={handleCallEnded} />
            </div>
          )}

          {/* Tab 2: Menu Board */}
          {activeTab === 'menu' && (
            <div>
              <MenuGrid />
            </div>
          )}

          {/* Tab 3: Live Orders */}
          {activeTab === 'orders' && (
            <div>
              <LiveOrderCart orders={orders} activeOrderId={lastPlacedOrder?.id} />
            </div>
          )}

          {/* Tab 4: Call Logs */}
          {activeTab === 'history' && (
            <div>
              <CallHistoryModal calls={calls} />
            </div>
          )}

          {/* Tab 5: Enterprise BPO & ISP Gateway */}
          {activeTab === 'bpo' && (
            <div>
              <BpoIntegrationPanel />
            </div>
          )}
        </main>
      </div>

      {/* Footer */}
      <footer className="border-t border-[#1F2025] bg-[#101114] py-5 text-center text-xs text-[#71757E] mt-12">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>© {new Date().getFullYear()} Chatkhara Original (چٹخارہ اوریجنل)</p>
          <p className="text-[#8E9299]">
            AI Voice Receptionists • Islamabad, Pakistan
          </p>
        </div>
      </footer>
    </div>
  );
}

