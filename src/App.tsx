import React, { useState, useEffect } from 'react';
import { useControlPlaneSession } from "./auth/keycloak/use-control-plane-session";
import { Header, MainTabType } from './components/Header';
import { PlatformOverview } from './components/PlatformOverview';
import { AgentMarketplace } from './components/AgentMarketplace';
import { VoiceCallControl } from './components/VoiceCallControl';
import { MenuGrid } from './components/MenuGrid';
import { LiveOrderCart } from './components/LiveOrderCart';
import { SalesAnalyticsDashboard } from './components/SalesAnalyticsDashboard';
import { CallHistoryModal } from './components/CallHistoryModal';
import { BpoIntegrationPanel } from './components/BpoIntegrationPanel';
import { BillingSubscriptionPanel } from './components/BillingSubscriptionPanel';
import { AgentWizardModal } from './components/AgentWizardModal';
import { DedicatedAgentPage } from './components/DedicatedAgentPage';
import { AuthModal } from './components/AuthModal';
import { AgentBookingModal } from './components/AgentBookingModal';
import { UseCasesPage } from './components/UseCasesPage';
import { AgentsPlayground } from './components/AgentsPlayground';
import { ThreeBgCanvas } from './components/3d/ThreeBgCanvas';
import { SystemHealth, Order, CallLog, RestaurantId, RestaurantInfo, UserProfile, AgentBooking } from './types';
import { RESTAURANTS, ALL_RESTAURANTS_MENUS } from './data/menu';
import { CheckCircle2, ShieldCheck, Sparkles, Activity } from 'lucide-react';

import { CheckoutModal, CheckoutPlan } from './components/CheckoutModal';
import { EnterpriseContactModal } from './components/EnterpriseContactModal';
import { SecurityGate } from './components/SecurityGate';
import { ProtectedRoute } from './components/ProtectedRoute';

import { FloatingRobotGuide } from './components/FloatingRobotGuide';

export default function App() {
  const controlPlane =
  useControlPlaneSession();
  const [activeTab, setActiveTab] = useState<MainTabType>('overview');
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<RestaurantId>('super_ideal_bakers');
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [calls, setCalls] = useState<CallLog[]>([]);
  const [lastPlacedOrder, setLastPlacedOrder] = useState<Order | null>(null);
  const [isWizardOpen, setIsWizardOpen] = useState<boolean>(false);
  const [customTenants, setCustomTenants] = useState<RestaurantInfo[]>([]);

  // Commerce & Sales Modals State
  const [checkoutPlan, setCheckoutPlan] = useState<CheckoutPlan | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState<boolean>(false);
  const [isContactSalesOpen, setIsContactSalesOpen] = useState<boolean>(false);

  // Default User Profile - No Auth Gate
  const [currentUser] = useState<UserProfile>({
    id: 'user_default',
    name: 'Order Manager',
    email: 'admin@omniconnect.ai',
    organization: 'OmniOrder Enterprise',
    role: 'ADMIN',
  });

  const handleOpenCheckout = (plan: CheckoutPlan) => {
    setCheckoutPlan(plan);
    setIsCheckoutOpen(true);
  };

  const handleOpenContactSales = () => {
    setIsContactSalesOpen(true);
  };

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

    // Sync route from URL Hash (#/dashboard/agents/{agent_id} or #/console/{agent_id})
    const syncRouteFromHash = () => {
      const hash = window.location.hash || '';
      if (hash.includes('/dashboard/agents/') || hash.includes('/console/') || hash.includes('/agent/')) {
        const parts = hash.split('/');
        const agentId = parts[parts.length - 1];
        if (agentId && (RESTAURANTS[agentId as RestaurantId] || agentId)) {
          setSelectedRestaurantId(agentId as RestaurantId);
          setActiveTab('agent_page');
        }
      }
    };

    syncRouteFromHash();
    window.addEventListener('hashchange', syncRouteFromHash);

    syncRouteFromHash();
    window.addEventListener('hashchange', syncRouteFromHash);

    return () => {
      clearInterval(interval);
      window.removeEventListener('hashchange', syncRouteFromHash);
    };
  }, []);

  const handleOpenWizard = () => {
    setIsWizardOpen(true);
  };

  const handleTabChange = (tab: MainTabType, agentId?: RestaurantId) => {
    if (agentId) {
      setSelectedRestaurantId(agentId);
    }
    setActiveTab(tab);

    if (tab === 'agent_page') {
      const targetId = agentId || selectedRestaurantId;
      window.location.hash = `#/dashboard/agents/${targetId}`;
    } else {
      window.location.hash = `#/${tab}`;
    }
  };

  const handleOrderPlaced = (newOrder: Order) => {
    setOrders((prev) => [newOrder, ...prev.filter((o) => o.id !== newOrder.id)]);
    setLastPlacedOrder(newOrder);
    fetchHealthAndData();
  };

  const handleCallEnded = () => {
    fetchHealthAndData();
  };

  const handleAgentCreated = (
    newTenantInfo: RestaurantInfo,
    metaConfig: {
      phoneId: string;
      token: string;
      voiceProfile: string;
      alias: string;
      classification: string;
      promptRules: string;
    },
    customMenuItems: any[]
  ) => {
    const customId = newTenantInfo.id;

    // Register dynamically in memory
    RESTAURANTS[customId] = newTenantInfo;
    ALL_RESTAURANTS_MENUS[customId] = customMenuItems && customMenuItems.length > 0 ? customMenuItems : [];

    setCustomTenants((prev) => [newTenantInfo, ...prev.filter((t) => t.id !== customId)]);
    setSelectedRestaurantId(customId);
    handleTabChange('agent_page');
  };

  const activeRestaurant = RESTAURANTS[selectedRestaurantId] || RESTAURANTS.chatkhara;

  return (
    <div className="min-h-screen bg-[#030712] text-white font-sans selection:bg-cyan-500 selection:text-black flex flex-col justify-between relative overflow-x-hidden">
      {/* Dynamic 3D WebGL Starfield Background */}
      <ThreeBgCanvas />

      <div className="relative z-10 flex-1 flex flex-col justify-between">
        {/* Apple-Grade Header */}
        <Header
          health={health}
          activeTab={activeTab}
          setActiveTab={handleTabChange}
          selectedRestaurantId={selectedRestaurantId}
          setSelectedRestaurantId={setSelectedRestaurantId}
          onOpenWizard={handleOpenWizard}
          currentUser={currentUser}
          onOpenContactSales={handleOpenContactSales}
        />

        {/* Main Content Area */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 flex-1 w-full">
          {/* Order Placement Success Toast Notification */}
          {lastPlacedOrder && (
            <div className="bg-[#090d16] border-2 border-cyan-500 rounded-3xl p-4 shadow-2xl flex items-center justify-between gap-4 animate-fadeIn">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-cyan-600 text-white flex items-center justify-center font-bold shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                    Order #{lastPlacedOrder.orderNumber} Confirmed ({lastPlacedOrder.restaurantName || activeRestaurant.name})
                    <span className="text-xs text-cyan-400 font-bold dir-rtl">
                      (آرڈر محفوظ ہو گیا)
                    </span>
                  </h4>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Customer: <strong className="text-white">{lastPlacedOrder.customerName}</strong> • Total: <strong className="text-emerald-400 font-extrabold">{lastPlacedOrder.totalPKR} PKR</strong> • Address: <strong className="text-white">{lastPlacedOrder.deliveryAddress}</strong>
                  </p>
                </div>
              </div>
              <button
                onClick={() => handleTabChange('orders')}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold rounded-xl transition-all shrink-0 uppercase tracking-wider shadow-md"
              >
                View Order
              </button>
            </div>
          )}

          {/* Tab 1: Platform Overview & SaaS Landing Page */}
          {activeTab === 'overview' && (
            <PlatformOverview
              health={health}
              onNavigateMarketplace={() => handleTabChange('marketplace')}
              onNavigateConsole={() => handleTabChange('agent_page')}
              onOpenWizard={handleOpenWizard}
              onSelectAgentTenant={(tenantId) => {
                setSelectedRestaurantId(tenantId);
                handleTabChange('agent_page');
              }}
              onOpenCheckout={handleOpenCheckout}
              onOpenContactSales={handleOpenContactSales}
            />
          )}

          {/* Dedicated Use Cases Architecture Page */}
          {activeTab === 'use_cases' && (
            <UseCasesPage
              onNavigatePlayground={() => handleTabChange('playground')}
              onNavigateConsole={() => handleTabChange('agent_page')}
              onOpenWizard={handleOpenWizard}
            />
          )}

          {/* Dedicated Agents Playground Workspace */}
          {activeTab === 'playground' && (
            <AgentsPlayground
              onBackToOverview={() => handleTabChange('agent_page')}
              onOpenWizard={handleOpenWizard}
            />
          )}

          {/* Tab 2: Agent Directory & Marketplace */}
          {activeTab === 'marketplace' && (
            <AgentMarketplace
              onSelectAgentTenant={(tenantId) => {
                setSelectedRestaurantId(tenantId);
                handleTabChange('agent_page');
              }}
              onOpenWizard={handleOpenWizard}
              customTenants={customTenants}
              currentUser={currentUser}
            />
          )}

          {/* Dedicated Full Page View for Selected Agent */}
          {activeTab === 'agent_page' && (
            <DedicatedAgentPage
              agentTenantId={selectedRestaurantId}
              onBackToDirectory={() => handleTabChange('marketplace')}
              orders={orders}
              calls={calls}
              onOrderPlaced={handleOrderPlaced}
              onCallEnded={handleCallEnded}
            />
          )}

          {/* Tab 3: Live Voice Console */}
{activeTab === 'terminal' && (
  <VoiceCallControl
    onOrderPlaced={handleOrderPlaced}
    onCallEnded={handleCallEnded}
    selectedRestaurantId={selectedRestaurantId}
    onSelectRestaurant={setSelectedRestaurantId}
    controlPlaneAuthenticated={
      controlPlane.authenticated
    }
    controlPlaneOrganizationId={
      controlPlane.session?.session?.organizationId ?? null
    }
  />
)}

          {/* Tab 4: Menu Board */}
          {activeTab === 'menu' && (
            <MenuGrid selectedRestaurantId={selectedRestaurantId} />
          )}

          {/* Tab 5: Live Orders */}
          {activeTab === 'orders' && (
            <LiveOrderCart
              orders={orders}
              activeOrderId={lastPlacedOrder?.id}
              selectedRestaurantId={selectedRestaurantId}
              onOrderPlaced={handleOrderPlaced}
            />
          )}

          {/* Tab 5.5: Sales Analytics Dashboard */}
          {activeTab === 'analytics' && (
            <SalesAnalyticsDashboard
              orders={orders}
              selectedRestaurantId={selectedRestaurantId}
            />
          )}

          {/* Tab 6: Call Logs */}
          {activeTab === 'history' && (
            <CallHistoryModal calls={calls} />
          )}

          {/* Tab 7: WhatsApp & Telephony Gateway */}
          {activeTab === 'bpo' && (
            <BpoIntegrationPanel />
          )}

          {/* Tab 8: Billing & Subscription Controls */}
          {activeTab === 'billing' && (
            <BillingSubscriptionPanel
              selectedRestaurantId={selectedRestaurantId}
              onSelectRestaurant={setSelectedRestaurantId}
              onOpenCheckout={handleOpenCheckout}
            />
          )}
        </main>

        {/* Fullscreen 3D Agent Studio Wizard */}
        <AgentWizardModal
          isOpen={isWizardOpen}
          onClose={() => setIsWizardOpen(false)}
          onAgentCreated={handleAgentCreated}
        />

        {/* Live Checkout & Commerce Payment Modal */}
        <CheckoutModal
          isOpen={isCheckoutOpen}
          onClose={() => setIsCheckoutOpen(false)}
          plan={checkoutPlan}
          selectedRestaurantId={selectedRestaurantId}
        />

        {/* Enterprise Consultation & Sales Scheduling Portal */}
        <EnterpriseContactModal
          isOpen={isContactSalesOpen}
          onClose={() => setIsContactSalesOpen(false)}
        />

        {/* SpaceX/Apple Dark-Matter Footer */}
        <footer className="border-t border-white/10 bg-[#030712]/90 backdrop-blur-xl py-8 text-center text-xs text-slate-400 mt-16 shadow-2xl relative z-10">
          <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
              <p className="font-extrabold text-white">
                OmniConnect
              </p>
            </div>

            <p className="text-slate-400 text-[11px] font-mono font-medium">
              Multimodal Speech Engine • Gemini 2.0 Live • WhatsApp & SIP Trunk Active
            </p>
          </div>
        </footer>

        {/* Global 3D Voice Robot Guide */}
        <FloatingRobotGuide 
          onNavigate={handleTabChange} 
          activeTab={activeTab} 
        />
      </div>
    </div>
  );
}
