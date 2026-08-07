import React, { useState } from 'react';
import {
  X,
  CreditCard,
  Lock,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Zap,
  Building2,
  DollarSign,
  ArrowRight,
  Download,
  FileText,
  Copy,
  Check,
  RefreshCw,
} from 'lucide-react';
import { RestaurantId } from '../types';

export interface CheckoutPlan {
  id: string;
  name: string;
  priceUSD: number;
  pricePKR: number;
  billingPeriod: 'monthly' | 'annual';
  voiceMinutes: string;
  features: string[];
}

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  plan: CheckoutPlan | null;
  selectedRestaurantId?: RestaurantId;
  onPaymentSuccess?: (receipt: any) => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  onClose,
  plan,
  selectedRestaurantId = 'chatkhara',
  onPaymentSuccess,
}) => {
  const [activeTab, setActiveTab] = useState<'CARD' | 'PAYPAL' | 'MOBILE_WALLET'>('CARD');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [receipt, setReceipt] = useState<any | null>(null);
  const [copiedTx, setCopiedTx] = useState<boolean>(false);

  // Card Form Fields
  const [cardNumber, setCardNumber] = useState<string>('4242 4242 4242 4242');
  const [cardExpiry, setCardExpiry] = useState<string>('12/28');
  const [cardCvc, setCardCvc] = useState<string>('888');
  const [cardName, setCardName] = useState<string>('Enterprise Billing Lead');
  const [zipCode, setZipCode] = useState<string>('75500');

  // PayPal Form Fields
  const [paypalEmail, setPaypalEmail] = useState<string>('checkout@enterprise.com');

  // Mobile Wallet Fields
  const [walletPhone, setWalletPhone] = useState<string>('+92 300 1234567');
  const [walletPin, setWalletPin] = useState<string>('••••');

  if (!isOpen || !plan) return null;

  const getCardBrand = (num: string) => {
    const clean = num.replace(/\s+/g, '');
    if (clean.startsWith('4')) return { brand: 'VISA', color: 'text-blue-400', bg: 'bg-blue-500/10' };
    if (clean.startsWith('5')) return { brand: 'MASTERCARD', color: 'text-amber-400', bg: 'bg-amber-500/10' };
    if (clean.startsWith('3')) return { brand: 'AMEX', color: 'text-cyan-400', bg: 'bg-cyan-500/10' };
    return { brand: 'CARD', color: 'text-slate-300', bg: 'bg-slate-800' };
  };

  const cardInfo = getCardBrand(cardNumber);

  const handleFormatCardNumber = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/\D/g, '');
    val = val.substring(0, 16);
    const parts = [];
    for (let i = 0; i < val.length; i += 4) {
      parts.push(val.substring(i, i + 4));
    }
    setCardNumber(parts.join(' '));
  };

  const handleProcessCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);

    try {
      const res = await fetch('/api/v1/checkout/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: plan.id,
          paymentMethod: activeTab === 'CARD' ? 'STRIPE' : activeTab === 'PAYPAL' ? 'PAYPAL' : 'JAZZCASH',
          tenantId: selectedRestaurantId,
          amountUSD: plan.priceUSD,
          amountPKR: plan.pricePKR,
          billingDetails: {
            cardNumber,
            cardName,
            paypalEmail,
            walletPhone,
          },
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setReceipt(data.receipt);
        if (onPaymentSuccess) {
          onPaymentSuccess(data.receipt);
        }
      } else {
        alert(data.message || 'Payment processing failed');
      }
    } catch (err: any) {
      alert('Checkout network error: ' + err.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const copyTransactionId = () => {
    if (receipt?.transactionId) {
      navigator.clipboard.writeText(receipt.transactionId);
      setCopiedTx(true);
      setTimeout(() => setCopiedTx(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-4xl bg-[#090d16] border border-white/15 rounded-3xl shadow-[0_25px_70px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Header */}
        <div className="p-6 border-b border-white/10 flex items-center justify-between bg-white/5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 to-indigo-600 text-white flex items-center justify-center font-black shadow-lg">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-black text-white">OmniConnect Live Checkout</h3>
                <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[9px] font-mono px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                  SSL 256-bit Secured
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium">
                Subscribe to <strong className="text-white">{plan.name}</strong> ({plan.billingPeriod.toUpperCase()})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center transition-all border border-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        {receipt ? (
          /* RECEIPT / SUCCESS CONFIRMATION VIEW */
          <div className="p-8 overflow-y-auto space-y-6 text-center animate-fadeIn">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-500 text-emerald-400 flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(16,185,129,0.3)]">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div>
              <span className="text-xs font-mono font-bold text-emerald-400 uppercase tracking-widest">
                Payment Authorized & Captured
              </span>
              <h2 className="text-2xl font-black text-white mt-1">
                Subscription Upgraded to {receipt.planTier}!
              </h2>
              <p className="text-xs text-slate-400 max-w-md mx-auto mt-1">
                Your account for <strong>{receipt.tenantName}</strong> has been updated in real time. Full voice limits and features are now active.
              </p>
            </div>

            {/* Invoice Ticket Box */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6 text-left max-w-xl mx-auto space-y-4 font-mono text-xs">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-slate-400">Invoice Number</span>
                <span className="font-bold text-white">{receipt.invoiceNumber}</span>
              </div>
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-slate-400">Transaction ID</span>
                <button
                  onClick={copyTransactionId}
                  className="font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
                >
                  {receipt.transactionId}
                  {copiedTx ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-slate-400">Amount Authorized</span>
                <span className="font-bold text-emerald-400">
                  ${receipt.amountPaidUSD} USD / {receipt.amountPaidPKR?.toLocaleString()} PKR
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-slate-400">Payment Method</span>
                <span className="font-bold text-slate-200 uppercase">{receipt.paymentMethod}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Next Renewal Date</span>
                <span className="font-bold text-slate-200">
                  {new Date(receipt.nextBillingDate).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-center gap-4 pt-2">
              <button
                onClick={() => window.print()}
                className="px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl border border-white/10 transition-all flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Print Tax Invoice</span>
              </button>
              <button
                onClick={onClose}
                className="px-6 py-2.5 bg-gradient-to-r from-cyan-500 to-indigo-600 text-white text-xs font-black rounded-xl shadow-lg transition-all"
              >
                Return to Dashboard
              </button>
            </div>
          </div>
        ) : (
          /* FORM VIEW */
          <div className="p-6 sm:p-8 overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Col: Payment Method Selector & Inputs (7 cols) */}
            <div className="lg:col-span-7 space-y-6">
              {/* Payment Tabs */}
              <div className="grid grid-cols-3 gap-2 bg-white/5 p-1 rounded-2xl border border-white/10">
                <button
                  onClick={() => setActiveTab('CARD')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    activeTab === 'CARD'
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Stripe & Visa</span>
                </button>
                <button
                  onClick={() => setActiveTab('PAYPAL')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    activeTab === 'PAYPAL'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="font-extrabold italic text-sm">P</span>
                  <span>PayPal Express</span>
                </button>
                <button
                  onClick={() => setActiveTab('MOBILE_WALLET')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    activeTab === 'MOBILE_WALLET'
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>JazzCash / Wallet</span>
                </button>
              </div>

              <form onSubmit={handleProcessCheckout} className="space-y-4">
                {activeTab === 'CARD' && (
                  <div className="space-y-4 animate-fadeIn">
                    <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-300 flex items-center gap-2">
                          <span>Card Information</span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${cardInfo.bg} ${cardInfo.color}`}>
                            {cardInfo.brand}
                          </span>
                        </label>
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] font-mono text-slate-400">Visa • Mastercard • Amex</span>
                        </div>
                      </div>

                      <div className="relative">
                        <input
                          type="text"
                          value={cardNumber}
                          onChange={handleFormatCardNumber}
                          placeholder="4242 4242 4242 4242"
                          maxLength={19}
                          required
                          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm font-mono text-white focus:outline-none focus:border-cyan-500 tracking-wider"
                        />
                        <Lock className="w-4 h-4 text-slate-500 absolute right-3.5 top-3" />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 uppercase">Expiry (MM/YY)</label>
                          <input
                            type="text"
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(e.target.value)}
                            placeholder="12/28"
                            maxLength={5}
                            required
                            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-cyan-500 mt-1"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 uppercase">Security Code (CVC)</label>
                          <input
                            type="password"
                            value={cardCvc}
                            onChange={(e) => setCardCvc(e.target.value)}
                            placeholder="888"
                            maxLength={4}
                            required
                            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-cyan-500 mt-1"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Cardholder Name</label>
                        <input
                          type="text"
                          value={cardName}
                          onChange={(e) => setCardName(e.target.value)}
                          placeholder="John Doe"
                          required
                          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500 mt-1"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Postal / ZIP Code</label>
                        <input
                          type="text"
                          value={zipCode}
                          onChange={(e) => setZipCode(e.target.value)}
                          placeholder="75500"
                          required
                          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500 mt-1"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'PAYPAL' && (
                  <div className="space-y-4 animate-fadeIn p-4 rounded-2xl bg-blue-950/30 border border-blue-500/30">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-black text-xl italic shadow-md">
                        P
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-white">PayPal One-Touch Express</h4>
                        <p className="text-xs text-slate-400">Instant authorization via PayPal REST API</p>
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase">PayPal Email Account</label>
                      <input
                        type="email"
                        value={paypalEmail}
                        onChange={(e) => setPaypalEmail(e.target.value)}
                        placeholder="billing@company.com"
                        required
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-blue-500 mt-1"
                      />
                    </div>
                  </div>
                )}

                {activeTab === 'MOBILE_WALLET' && (
                  <div className="space-y-4 animate-fadeIn p-4 rounded-2xl bg-emerald-950/30 border border-emerald-500/30">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shadow-md">
                        PKR
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-white">JazzCash / Easypaisa Mobile Direct</h4>
                        <p className="text-xs text-slate-400">Direct wallet debit in Pakistani Rupees (PKR)</p>
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase">Mobile Wallet Number</label>
                      <input
                        type="text"
                        value={walletPhone}
                        onChange={(e) => setWalletPhone(e.target.value)}
                        placeholder="+92 300 0000000"
                        required
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-emerald-500 mt-1"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isProcessing}
                  className="w-full py-4 bg-gradient-to-r from-cyan-500 via-indigo-600 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-white font-extrabold text-sm rounded-2xl shadow-xl transition-all flex items-center justify-center gap-2 mt-4"
                >
                  {isProcessing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Authorizing Gateway Session...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-5 h-5 text-emerald-300" />
                      <span>
                        Authorize & Pay ${plan.priceUSD} USD / {plan.pricePKR.toLocaleString()} PKR
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Right Col: Order Summary & Features (5 cols) */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <span className="text-xs font-mono font-bold text-slate-400 uppercase">Selected Tier</span>
                  <span className="text-xs font-black text-cyan-400 uppercase">{plan.name}</span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between text-slate-300">
                    <span>Base Tier Subscription ({plan.billingPeriod})</span>
                    <span className="font-mono text-white">${plan.priceUSD}.00</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Voice Minutes Allocation</span>
                    <span className="font-mono text-emerald-400">{plan.voiceMinutes}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Estimated PKR Equivalent</span>
                    <span className="font-mono text-amber-400">{plan.pricePKR.toLocaleString()} PKR</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Setup & Onboarding Fee</span>
                    <span className="font-mono text-emerald-400">$0.00 (WAIVED)</span>
                  </div>
                </div>

                <div className="border-t border-white/10 pt-3 flex items-center justify-between">
                  <span className="text-sm font-bold text-white">Total Due Today</span>
                  <div className="text-right">
                    <div className="text-xl font-black text-emerald-400">${plan.priceUSD}.00 USD</div>
                    <div className="text-[10px] text-slate-400">{plan.pricePKR.toLocaleString()} PKR</div>
                  </div>
                </div>
              </div>

              {/* Plan Features Included */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Plan Features Included</h4>
                <ul className="space-y-2 text-xs text-slate-300 font-medium">
                  {plan.features.map((feat, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Trust Badges */}
              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-[11px] text-slate-400 flex items-center gap-3">
                <ShieldCheck className="w-8 h-8 text-cyan-400 shrink-0" />
                <p>
                  14-day full refund guarantee. Cancel or switch plans anytime directly from your tenant billing panel.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
