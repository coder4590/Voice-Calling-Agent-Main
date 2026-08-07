import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  Zap,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  TrendingUp,
  BarChart3,
  RefreshCw,
  Crown,
  ArrowUpRight,
  Wallet,
  Building2,
  Lock,
  Sparkles,
  PhoneCall,
  MessageSquare,
  ShoppingBag,
} from 'lucide-react';
import { RestaurantId, TenantSubscription, SubscriptionTier, PaymentGateway } from '../types';
import { RESTAURANTS } from '../data/menu';
import { CheckoutPlan } from './CheckoutModal';

interface BillingSubscriptionPanelProps {
  selectedRestaurantId: RestaurantId;
  onSelectRestaurant?: (id: RestaurantId) => void;
  onOpenCheckout?: (plan: CheckoutPlan) => void;
}

export const BillingSubscriptionPanel: React.FC<BillingSubscriptionPanelProps> = ({
  selectedRestaurantId,
  onSelectRestaurant,
  onOpenCheckout,
}) => {
  const [subscription, setSubscription] = useState<TenantSubscription | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [upgradingTier, setUpgradingTier] = useState<SubscriptionTier | null>(null);
  const [selectedGateway, setSelectedGateway] = useState<PaymentGateway>('JAZZCASH');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeTenant = RESTAURANTS[selectedRestaurantId] || RESTAURANTS.chatkhara;

  const fetchSubscription = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/tenant/subscription?tenant_id=${selectedRestaurantId}`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.subscription) {
          setSubscription(data.subscription);
          if (data.subscription.paymentGateway) {
            setSelectedGateway(data.subscription.paymentGateway);
          }
        }
      } else {
        setError('Failed to load subscription governance data');
      }
    } catch (err: any) {
      setError(`Connection error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubscription();
  }, [selectedRestaurantId]);

  const handleUpgrade = async (targetTier: SubscriptionTier) => {
    setUpgradingTier(targetTier);
    setToastMessage(null);
    try {
      const res = await fetch('/api/v1/tenant/subscription/upgrade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: selectedRestaurantId,
          planTier: targetTier,
          paymentGateway: selectedGateway,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSubscription(data.subscription);
        setToastMessage(`Plan updated to ${targetTier} via ${selectedGateway}!`);
        setTimeout(() => setToastMessage(null), 4000);
      } else {
        alert(data.message || 'Upgrade request failed');
      }
    } catch (err: any) {
      alert(`Upgrade error: ${err.message}`);
    } finally {
      setUpgradingTier(null);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn text-slate-900 pb-12">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold shadow-xs">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-600">
                  Manager Governance Panel
                </span>
                <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                  Billing & Subscription Controls
                </h1>
              </div>
            </div>
            <p className="text-xs text-slate-600 max-w-2xl font-medium">
              Monitor real-time voice call telemetry, WhatsApp message metering, plan tier thresholds, and payment gateway options for{' '}
              <strong className="text-slate-900">{activeTenant.name}</strong>.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchSubscription}
              disabled={loading}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl border border-slate-200 transition-all flex items-center gap-2 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Data
            </button>
          </div>
        </div>

        {/* Tenant Selector for Admin */}
        {onSelectRestaurant && (
          <div className="mt-6 pt-6 border-t border-slate-100 flex items-center gap-3 overflow-x-auto">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider shrink-0 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-indigo-600" />
              Select Tenant Account:
            </span>
            {Object.values(RESTAURANTS).map((r) => (
              <button
                key={r.id}
                onClick={() => onSelectRestaurant(r.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 border ${
                  selectedRestaurantId === r.id
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                {r.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="p-4 bg-emerald-50 border-2 border-emerald-500 rounded-2xl text-emerald-900 text-xs font-bold flex items-center gap-3 animate-fadeIn shadow-xs">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Governance Content */}
      {loading ? (
        <div className="p-12 bg-white rounded-3xl border border-slate-200 text-center space-y-3">
          <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-600">Loading tenant metering & billing telemetry...</p>
        </div>
      ) : subscription ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Account Governance & Usage Metering (2 Cols) */}
          <div className="lg:col-span-2 space-y-6">
            {/* Account Status Card */}
            <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Crown className="w-5 h-5 text-amber-500" />
                  <h2 className="text-base font-bold text-slate-900">Current Plan & Status</h2>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider ${
                      subscription.accountStatus === 'ACTIVE'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : 'bg-rose-100 text-rose-800 border border-rose-300'
                    }`}
                  >
                    {subscription.accountStatus}
                  </span>
                  <span className="px-3 py-1 bg-indigo-100 text-indigo-800 border border-indigo-300 rounded-full text-xs font-extrabold uppercase tracking-wider">
                    {subscription.planTier} TIER
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Monthly Recurring</span>
                  <p className="text-lg font-extrabold text-slate-900 mt-0.5">
                    PKR {subscription.monthlyFeePKR.toLocaleString()} <span className="text-xs text-slate-500 font-normal">/mo</span>
                  </p>
                </div>

                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Next Billing Cycle</span>
                  <p className="text-sm font-extrabold text-slate-800 mt-1 font-mono">
                    {new Date(subscription.renewalDate).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </p>
                </div>

                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Active Gateway</span>
                  <p className="text-sm font-extrabold text-indigo-700 mt-1 uppercase flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5" />
                    {subscription.paymentGateway}
                  </p>
                </div>
              </div>

              {/* Limit Alert Badge */}
              {subscription.usage.softLimitWarning && (
                <div className="p-4 bg-amber-50 border border-amber-300 rounded-2xl flex items-start gap-3 text-amber-900 text-xs">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold">Usage Soft Limit Warning (85%+ Reached)</h4>
                    <p className="text-amber-800 mt-0.5">
                      Your monthly voice minutes or message quota is approaching its limit. Upgrade to Professional or Enterprise to ensure uninterrupted AI hotline service.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Real-time Metering Telemetry */}
            <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-indigo-600" />
                  <h2 className="text-base font-bold text-slate-900">Resource Consumption Telemetry</h2>
                </div>
                <span className="text-xs font-mono font-bold text-slate-500">
                  Metering Cycle: Monthly
                </span>
              </div>

              {/* Meter 1: AI Voice Generation Minutes */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-2 text-slate-800">
                    <PhoneCall className="w-4 h-4 text-indigo-600" />
                    AI Voice Generation Minutes
                  </span>
                  <span className="font-mono text-slate-700">
                    {subscription.usage.voiceMinutesUsed} /{' '}
                    {subscription.usage.voiceMinutesLimit > 90000 ? 'UNLIMITED' : subscription.usage.voiceMinutesLimit} Mins
                  </span>
                </div>
                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      subscription.usage.usagePercentage >= 90
                        ? 'bg-rose-500'
                        : subscription.usage.usagePercentage >= 75
                        ? 'bg-amber-500'
                        : 'bg-indigo-600'
                    }`}
                    style={{ width: `${Math.min(100, subscription.usage.usagePercentage)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-500 font-medium">
                  <span>Usage Rate: {subscription.usage.usagePercentage}%</span>
                  <span>
                    {subscription.usage.voiceMinutesLimit > 90000
                      ? 'No throttle cap'
                      : `${subscription.usage.voiceMinutesLimit - subscription.usage.voiceMinutesUsed} mins remaining`}
                  </span>
                </div>
              </div>

              {/* Meter 2: WhatsApp Messages */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-2 text-slate-800">
                    <MessageSquare className="w-4 h-4 text-emerald-600" />
                    WhatsApp Inbound/Outbound Messages
                  </span>
                  <span className="font-mono text-slate-700">
                    {subscription.usage.whatsappMessagesUsed} /{' '}
                    {subscription.usage.whatsappMessagesLimit > 90000 ? 'UNLIMITED' : subscription.usage.whatsappMessagesLimit} Msgs
                  </span>
                </div>
                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((subscription.usage.whatsappMessagesUsed / Math.max(1, subscription.usage.whatsappMessagesLimit)) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>

              {/* Meter 3: Processed Hotline Orders */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-2 text-slate-800">
                    <ShoppingBag className="w-4 h-4 text-amber-600" />
                    Processed Hotline Orders (PKR POS Sync)
                  </span>
                  <span className="font-mono text-slate-700">
                    {subscription.usage.ordersProcessed} /{' '}
                    {subscription.usage.ordersProcessedLimit > 90000 ? 'UNLIMITED' : subscription.usage.ordersProcessedLimit} Orders
                  </span>
                </div>
                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200">
                  <div
                    className="h-full rounded-full bg-amber-500 transition-all duration-500"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((subscription.usage.ordersProcessed / Math.max(1, subscription.usage.ordersProcessedLimit)) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Upgrade Plans & Payment Gateway Selection */}
          <div className="space-y-6">
            {/* Payment Gateway Selector */}
            <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-4">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-indigo-600" />
                Select Payment Gateway
              </h3>

              <div className="space-y-2">
                {[
                  { id: 'JAZZCASH', label: 'JazzCash Mobile Wallet', tag: 'PKR Instant', icon: '⚡' },
                  { id: 'EASYPAISA', label: 'Easypaisa Direct Banking', tag: 'PKR Instant', icon: '📱' },
                  { id: 'STRIPE', label: 'Stripe Credit / Debit Card', tag: 'Global USD/PKR', icon: '💳' },
                ].map((gw) => (
                  <button
                    key={gw.id}
                    onClick={() => setSelectedGateway(gw.id as PaymentGateway)}
                    className={`w-full p-3 rounded-2xl border text-left transition-all flex items-center justify-between ${
                      selectedGateway === gw.id
                        ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-500/20'
                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-lg">{gw.icon}</span>
                      <div>
                        <div className="text-xs font-bold text-slate-900">{gw.label}</div>
                        <div className="text-[10px] text-slate-500 font-medium">{gw.tag}</div>
                      </div>
                    </div>
                    {selectedGateway === gw.id && <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Plan Tier Upgrade Options */}
            <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-4">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-indigo-600" />
                Available Subscription Tiers
              </h3>

              {/* Tier 1: Starter */}
              <div
                className={`p-4 rounded-2xl border transition-all space-y-3 ${
                  subscription.planTier === 'STARTER' ? 'bg-slate-100 border-slate-300' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-extrabold text-slate-900 uppercase">Starter Plan</h4>
                    <p className="text-[10px] text-slate-500">500 Voice Mins • 2k WhatsApp Msgs</p>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-extrabold text-slate-900">15,000 PKR</span>
                    <span className="text-[10px] text-slate-500 block">/month</span>
                  </div>
                </div>

                {subscription.planTier === 'STARTER' ? (
                  <div className="w-full py-2 bg-slate-200 text-slate-700 text-center text-xs font-bold rounded-xl">
                    Current Active Plan
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      if (onOpenCheckout) {
                        onOpenCheckout({
                          id: 'STARTER',
                          name: 'Starter Plan',
                          priceUSD: 199,
                          pricePKR: 15000,
                          billingPeriod: 'monthly',
                          voiceMinutes: '5,000 Mins / Month',
                          features: ['5,000 Voice Minutes', '20,000 WhatsApp Messages', 'Basic POS Sync'],
                        });
                      } else {
                        handleUpgrade('STARTER');
                      }
                    }}
                    disabled={upgradingTier !== null}
                    className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-all"
                  >
                    Switch to Starter
                  </button>
                )}
              </div>

              {/* Tier 2: Professional */}
              <div
                className={`p-4 rounded-2xl border transition-all space-y-3 relative ${
                  subscription.planTier === 'PROFESSIONAL'
                    ? 'bg-indigo-50/70 border-indigo-300'
                    : 'bg-white border-indigo-200 shadow-2xs'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-extrabold text-indigo-900 uppercase">Professional Plan</h4>
                      <span className="px-1.5 py-0.2 bg-indigo-600 text-white text-[9px] font-bold rounded-md">POPULAR</span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-0.5">25,000 Voice Mins • 100k WhatsApp Msgs</p>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-extrabold text-indigo-700">45,000 PKR</span>
                    <span className="text-[10px] text-slate-500 block">/month</span>
                  </div>
                </div>

                {subscription.planTier === 'PROFESSIONAL' ? (
                  <div className="w-full py-2 bg-indigo-600 text-white text-center text-xs font-bold rounded-xl shadow-xs">
                    Current Active Plan
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      if (onOpenCheckout) {
                        onOpenCheckout({
                          id: 'PROFESSIONAL',
                          name: 'Professional Plan',
                          priceUSD: 499,
                          pricePKR: 45000,
                          billingPeriod: 'monthly',
                          voiceMinutes: '25,000 Mins / Month',
                          features: ['25,000 Voice Minutes', '100,000 WhatsApp Messages', 'Thermal POS Printer Hook'],
                        });
                      } else {
                        handleUpgrade('PROFESSIONAL');
                      }
                    }}
                    disabled={upgradingTier !== null}
                    className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all"
                  >
                    Upgrade to Professional
                  </button>
                )}
              </div>

              {/* Tier 3: Enterprise */}
              <div
                className={`p-4 rounded-2xl border transition-all space-y-3 ${
                  subscription.planTier === 'ENTERPRISE' ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-extrabold text-slate-900 uppercase">Enterprise Plan</h4>
                    <p className="text-[10px] text-slate-500">UNLIMITED Mins & Messages • SLA</p>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-extrabold text-slate-900">120,000 PKR</span>
                    <span className="text-[10px] text-slate-500 block">/month</span>
                  </div>
                </div>

                {subscription.planTier === 'ENTERPRISE' ? (
                  <div className="w-full py-2 bg-amber-600 text-white text-center text-xs font-bold rounded-xl shadow-xs">
                    Current Active Plan
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      if (onOpenCheckout) {
                        onOpenCheckout({
                          id: 'ENTERPRISE',
                          name: 'Enterprise Plan',
                          priceUSD: 999,
                          pricePKR: 120000,
                          billingPeriod: 'monthly',
                          voiceMinutes: 'Unlimited Voice Minutes',
                          features: ['Unlimited Voice Minutes', 'Dedicated SIP Trunks', '24/7 SLA Engineering'],
                        });
                      } else {
                        handleUpgrade('ENTERPRISE');
                      }
                    }}
                    disabled={upgradingTier !== null}
                    className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-all"
                  >
                    Upgrade to Enterprise
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-8 bg-rose-50 border border-rose-200 text-rose-800 rounded-3xl text-xs font-semibold">
          {error || 'Unable to retrieve subscription data.'}
        </div>
      )}
    </div>
  );
};
