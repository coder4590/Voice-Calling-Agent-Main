import React, { useState } from 'react';
import {
  X,
  Sparkles,
  CheckCircle,
  ShieldCheck,
  Bot,
  Play,
  Pause,
  ArrowRight,
  ArrowLeft,
  Wand2,
  UtensilsCrossed,
  Hotel,
  Headphones,
  Plus,
  Trash2,
  Edit2,
  Check,
  Zap,
  Sliders,
  Building2,
  Layers,
  FileText,
  MessageSquare,
  Key,
  Copy,
  Globe,
  ExternalLink,
  ShieldAlert,
  SlidersHorizontal
} from 'lucide-react';
import { RestaurantInfo, RestaurantId, MenuItem } from '../types';
import { MagneticButton } from './3d/MagneticButton';

export interface VoiceProfile {
  id: string;
  name: string;
  gender: 'Female' | 'Male';
  style: string;
  voiceModel: string;
  sampleText: string;
}

export const VOICE_PROFILES: VoiceProfile[] = [
  {
    id: 'fatima',
    name: 'Fatima (Kore)',
    gender: 'Female',
    style: 'Warm, Friendly & Hospitable',
    voiceModel: 'Kore',
    sampleText: 'Assalam-o-Alaikum! OmniConnect voice OS mein khush amdeed. Aap aaj kya order karna chahenge?',
  },
  {
    id: 'usman',
    name: 'Usman (Puck)',
    gender: 'Male',
    style: 'Professional & Executive',
    voiceModel: 'Puck',
    sampleText: 'Assalam-o-Alaikum sir! Main OmniConnect Support se baat kar raha hoon. Kaise madad karoon?',
  },
  {
    id: 'zainab',
    name: 'Zainab (Aoede)',
    gender: 'Female',
    style: 'Energetic, Upbeat & High-Speed',
    voiceModel: 'Aoede',
    sampleText: 'Ji bilkul! Chicken Reshmi Kebab aur Cold Drinks note ho gaya hai. Aur kuch add karna hai?',
  },
  {
    id: 'tariq',
    name: 'Tariq (Fenrir)',
    gender: 'Male',
    style: 'Calm, Authoritative & Polite',
    voiceModel: 'Fenrir',
    sampleText: 'Allah Hafiz sir! Aap ka order number 1045 register ho chuka hai. Bohat shukriya!',
  },
  {
    id: 'ayesha',
    name: 'Ayesha (Charon)',
    gender: 'Female',
    style: 'Crisp & Polished Receptionist',
    voiceModel: 'Charon',
    sampleText: 'Assalam-o-Alaikum! OmniConnect Assistant mein aap ka khair maqdam hai. Room service ya dining order?',
  },
];

export interface AgentWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAgentCreated: (
    newTenant: RestaurantInfo,
    metaConfig: {
      phoneId: string;
      token: string;
      voiceProfile: string;
      alias: string;
      classification: string;
      promptRules: string;
    },
    customMenuItems: MenuItem[]
  ) => void;
}

export const AgentWizardModal: React.FC<AgentWizardModalProps> = ({
  isOpen,
  onClose,
  onAgentCreated,
}) => {
  const [step, setStep] = useState<number>(1);

  // Step 1: Agent Identification & Branding
  const [agentName, setAgentName] = useState<string>('Bar-B-Q Tonight Support');
  const [alias, setAlias] = useState<string>('Fatima');
  const [businessName, setBusinessName] = useState<string>('Bar-B-Q Tonight');
  const [nameUrdu, setNameUrdu] = useState<string>('بار بی کیو ٹونائٹ');
  const [locationBranch, setLocationBranch] = useState<string>('Karachi - Do Darya');
  const [accentHex, setAccentHex] = useState<string>('#FF6321');

  // Step 2: Agent Classification
  const [classification, setClassification] = useState<'restaurant' | 'hotel' | 'support'>('restaurant');

  // Step 3: Dynamic Menu & Services Builder
  const [menuItems, setMenuItems] = useState<MenuItem[]>([
    {
      id: 'item_1',
      restaurantId: 'temp',
      name: 'Bar-B-Q Tonight Special Platter',
      nameUrdu: 'بار بی کیو اسپیشل پلیٹر',
      pricePKR: 3450,
      category: 'Bar-B-Q Specials',
      description: 'Assorted Malai Boti, Seekh Kebab, Mutton Ribs, Fish Tikka and Garlic Naan',
      descriptionUrdu: 'ملائی بوٹی، سیخ کباب، مٹن ربز اور نان',
      available: true,
    },
    {
      id: 'item_2',
      restaurantId: 'temp',
      name: 'Chicken Reshmi Kebab (6 Pcs)',
      nameUrdu: 'چکن ریشمی کباب',
      pricePKR: 1250,
      category: 'Bar-B-Q Specials',
      description: 'Melt-in-mouth tender minced chicken skewers grilled over charcoal',
      descriptionUrdu: 'کوئلے پر پکے نرم چکن ریشمی کباب',
      available: true,
    },
    {
      id: 'item_3',
      restaurantId: 'temp',
      name: 'Mutton Shinwari Karahi Full',
      nameUrdu: 'مٹن شنواڑی کڑاہی فل',
      pricePKR: 4200,
      category: 'Karahi & Curry',
      description: 'Fresh mutton cooked in organic butter, black pepper, and green chillies',
      descriptionUrdu: 'دیسی مکھن اور کالی مرچ میں تیار شدہ مٹن',
      available: true,
    },
    {
      id: 'item_4',
      restaurantId: 'temp',
      name: 'Fresh Mint Margarita Pitcher',
      nameUrdu: 'منٹ مارگریٹا',
      pricePKR: 850,
      category: 'Beverages',
      description: 'Chilled blended mint, lime, sea salt, and sparkling soda',
      descriptionUrdu: 'ٹھنڈا منٹ مارگریٹا مشروب',
      available: true,
    },
  ]);

  // New Item Form State
  const [newItemName, setNewItemName] = useState<string>('');
  const [newItemUrdu, setNewItemUrdu] = useState<string>('');
  const [newItemPrice, setNewItemPrice] = useState<number>(950);
  const [newItemCategory, setNewItemCategory] = useState<string>('Bar-B-Q Specials');
  const [newItemDesc, setNewItemDesc] = useState<string>('');

  // Step 4 & 5: Persona, Rules & WhatsApp Business API Meta Config
  const [selectedVoice, setSelectedVoice] = useState<string>('fatima');
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [toneStyle, setToneStyle] = useState<string>('Warm, Polite & High-Accuracy Hospitable');
  const [languageMode, setLanguageMode] = useState<string>('Roman Urdu & English Switchable');
  const [customPromptRules, setCustomPromptRules] = useState<string>(
    '1. Greet callers warmly with "Assalam-o-Alaikum! Welcome to Bar-B-Q Tonight."\n2. Politely record delivery order items, quantities, and customer address.\n3. Always suggest adding a beverage or dessert before finalizing.\n4. Repeat the total PKR amount and confirm order number in sub-300ms.'
  );

  // Per-Agent Isolated WhatsApp Business API Credentials
  const [metaPhoneId, setMetaPhoneId] = useState<string>('109847261524381');
  const [metaWabaId, setMetaWabaId] = useState<string>('102938475610293');
  const [metaToken, setMetaToken] = useState<string>('EAABz9x8y7w6v5u4t3s2r1q0...');
  const [metaVerifyToken, setMetaVerifyToken] = useState<string>('omni_verify_secret_key');
  const [copiedWebhook, setCopiedWebhook] = useState<boolean>(false);

  if (!isOpen) return null;

  const handlePlayVoiceSample = (voiceId: string, sampleText: string) => {
    if (playingVoiceId === voiceId) {
      setPlayingVoiceId(null);
      window.speechSynthesis.cancel();
      return;
    }

    setPlayingVoiceId(voiceId);
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(sampleText);
    utterance.lang = 'ur-PK';
    utterance.rate = 0.95;
    utterance.onend = () => setPlayingVoiceId(null);
    utterance.onerror = () => setPlayingVoiceId(null);
    window.speechSynthesis.speak(utterance);
  };

  const handleAddMenuItem = () => {
    if (!newItemName.trim()) return;
    const newItem: MenuItem = {
      id: `item_${Date.now()}`,
      restaurantId: 'temp',
      name: newItemName.trim(),
      nameUrdu: newItemUrdu.trim() || newItemName.trim(),
      pricePKR: Number(newItemPrice) || 500,
      category: newItemCategory || 'General',
      description: newItemDesc.trim() || 'Custom item added via wizard',
      descriptionUrdu: newItemUrdu.trim() || newItemName.trim(),
      available: true,
    };

    setMenuItems((prev) => [...prev, newItem]);
    setNewItemName('');
    setNewItemUrdu('');
    setNewItemPrice(950);
    setNewItemDesc('');
  };

  const handleRemoveMenuItem = (id: string) => {
    setMenuItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleFinish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentName.trim() || !businessName.trim()) return;

    const customId = `agent_${businessName.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now()}` as RestaurantId;

    // Build unique categories list
    const categoriesSet = new Set<string>();
    menuItems.forEach((m) => categoriesSet.add(m.category));
    if (categoriesSet.size === 0) {
      categoriesSet.add('Main Menu');
      categoriesSet.add('Beverages');
    }

    const newTenant: RestaurantInfo = {
      id: customId,
      name: businessName,
      nameUrdu: nameUrdu || businessName,
      tagline: `${agentName} • ${locationBranch}`,
      cuisine: classification === 'restaurant' ? 'Pakistani Bar-B-Q & Karahi' : classification === 'hotel' ? 'Luxury Hospitality & Concierge' : 'Enterprise Customer Support',
      accentHex: accentHex || '#FF6321',
      badgeBg: 'bg-cyan-950/80',
      badgeText: 'text-cyan-300',
      badgeBorder: 'border-cyan-500/40',
      badgeColor: 'bg-cyan-900/40 text-cyan-300 border-cyan-500/30',
      categories: Array.from(categoriesSet),
      whatsappPhoneNumberId: metaPhoneId,
      whatsappBusinessAccountId: metaWabaId,
      whatsappAccessToken: metaToken,
      whatsappVerifyToken: metaVerifyToken,
      promptRules: customPromptRules,
      alias,
    };

    // Standardize menuItem restaurantId
    const finalMenuItems = menuItems.map((m) => ({
      ...m,
      restaurantId: customId,
    }));

    // Register dynamic agent on server.ts backend store
    fetch('/api/v1/agents/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantInfo: newTenant,
        metaConfig: {
          promptRules: customPromptRules,
          alias,
          whatsappPhoneNumberId: metaPhoneId,
          whatsappBusinessAccountId: metaWabaId,
          whatsappAccessToken: metaToken,
          whatsappVerifyToken: metaVerifyToken,
          selectedVoice,
        },
        customMenuItems: finalMenuItems,
      }),
    }).catch((err) => console.warn('Could not register agent to backend API:', err));

    onAgentCreated(
      newTenant,
      {
        phoneId: metaPhoneId,
        token: metaToken,
        voiceProfile: selectedVoice,
        alias: alias || 'Fatima',
        classification,
        promptRules: customPromptRules,
      },
      finalMenuItems
    );

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#030712] text-white flex flex-col font-sans overflow-hidden">
      {/* FULLSCREEN HEADER */}
      <header className="bg-[#090d16]/90 border-b border-white/10 px-8 py-4 flex items-center justify-between gap-4 sticky top-0 z-30 backdrop-blur-xl shrink-0">
        <div className="flex items-center gap-4">
          <button
            onClick={onClose}
            className="p-2.5 rounded-2xl bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 transition-all flex items-center gap-2 text-xs font-bold"
          >
            <ArrowLeft className="w-4 h-4 text-cyan-400" />
            <span>Cancel & Exit</span>
          </button>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-600 via-indigo-600 to-violet-500 text-white flex items-center justify-center font-black shadow-[0_0_20px_rgba(6,182,212,0.5)] border border-white/20">
              <Wand2 className="w-5 h-5 text-white animate-spin" />
            </div>
            <div>
              <h2 className="text-base font-black text-white flex items-center gap-2">
                OmniConnect Multi-Step Agent Studio
                <span className="text-[10px] font-mono bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 px-2.5 py-0.5 rounded-full font-bold">
                  STEP {step} OF 5
                </span>
              </h2>
              <p className="text-xs text-slate-400 font-mono">
                No-Code Sub-300ms Roman Urdu Voice & Multi-Tenant WhatsApp Binding
              </p>
            </div>
          </div>
        </div>

        {/* Multi-Step Wizard Progress Bar */}
        <div className="hidden md:flex items-center gap-2 font-mono text-xs font-bold">
          <button
            onClick={() => setStep(1)}
            className={`px-3 py-1.5 rounded-xl border transition-all ${
              step === 1 ? 'bg-cyan-600 border-cyan-400 text-white shadow-lg' : 'bg-white/5 border-white/10 text-slate-400'
            }`}
          >
            1. Identification
          </button>
          <button
            onClick={() => setStep(2)}
            className={`px-3 py-1.5 rounded-xl border transition-all ${
              step === 2 ? 'bg-indigo-600 border-indigo-400 text-white shadow-lg' : 'bg-white/5 border-white/10 text-slate-400'
            }`}
          >
            2. Classification
          </button>
          <button
            onClick={() => step >= 2 && setStep(3)}
            className={`px-3 py-1.5 rounded-xl border transition-all ${
              step === 3 ? 'bg-violet-600 border-violet-400 text-white shadow-lg' : 'bg-white/5 border-white/10 text-slate-400'
            }`}
          >
            3. Menu & KB
          </button>
          <button
            onClick={() => step >= 3 && setStep(4)}
            className={`px-3 py-1.5 rounded-xl border transition-all ${
              step === 4 ? 'bg-emerald-600 border-emerald-400 text-white shadow-lg' : 'bg-white/5 border-white/10 text-slate-400'
            }`}
          >
            4. WhatsApp API
          </button>
          <button
            onClick={() => step >= 4 && setStep(5)}
            className={`px-3 py-1.5 rounded-xl border transition-all ${
              step === 5 ? 'bg-amber-600 border-amber-400 text-white shadow-lg' : 'bg-white/5 border-white/10 text-slate-400'
            }`}
          >
            5. Rules & Deploy
          </button>
        </div>
      </header>

      {/* BODY CONTENT */}
      <div className="flex-1 overflow-y-auto p-6 md:p-10 max-w-5xl mx-auto w-full space-y-8 my-auto">
        {/* STEP 1: Agent Identification & Branding */}
        {step === 1 && (
          <div className="p-8 rounded-3xl bg-[#090d16] border border-white/10 space-y-6 shadow-2xl animate-fadeIn">
            <div className="border-b border-white/10 pb-4 flex items-center justify-between">
              <div>
                <h3 className="text-2xl font-black text-white flex items-center gap-2">
                  <Building2 className="w-6 h-6 text-cyan-400" />
                  Step 1: Agent Identification & Target Business
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Define agent name, persona nickname (e.g., Fatima), and target enterprise business.
                </p>
              </div>
              <span className="px-3 py-1 bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 text-xs font-mono font-bold rounded-xl">
                Identity Profile
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 font-mono text-xs">
              <div className="space-y-1.5">
                <label className="text-slate-300 uppercase font-bold flex items-center gap-1.5">
                  <Bot className="w-4 h-4 text-cyan-400" />
                  Agent Full Title:
                </label>
                <input
                  type="text"
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value)}
                  placeholder="e.g. Bar-B-Q Tonight Order Assistant"
                  className="w-full bg-slate-950 border border-white/15 rounded-2xl p-4 text-white text-sm focus:outline-none focus:border-cyan-400"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300 uppercase font-bold flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  Voice Persona Nickname / Alias:
                </label>
                <input
                  type="text"
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                  placeholder="e.g. Fatima / Usman / Zainab"
                  className="w-full bg-slate-950 border border-white/15 rounded-2xl p-4 text-white text-sm focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300 uppercase font-bold flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-indigo-400" />
                  Target Business / Organization Name:
                </label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g. Bar-B-Q Tonight / Hotel Lahore"
                  className="w-full bg-slate-950 border border-white/15 rounded-2xl p-4 text-white text-sm focus:outline-none focus:border-cyan-400"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300 uppercase font-bold">Business Name in Urdu:</label>
                <input
                  type="text"
                  value={nameUrdu}
                  onChange={(e) => setNameUrdu(e.target.value)}
                  placeholder="e.g. بار بی کیو ٹونائٹ"
                  className="w-full bg-slate-950 border border-white/15 rounded-2xl p-4 text-white text-sm font-serif dir-rtl focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300 uppercase font-bold">Branch / City Location:</label>
                <input
                  type="text"
                  value={locationBranch}
                  onChange={(e) => setLocationBranch(e.target.value)}
                  placeholder="e.g. Karachi - Do Darya / Lahore - Gulberg"
                  className="w-full bg-slate-950 border border-white/15 rounded-2xl p-4 text-white text-sm focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300 uppercase font-bold">Accent Color Theme:</label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={accentHex}
                    onChange={(e) => setAccentHex(e.target.value)}
                    className="w-12 h-12 bg-slate-950 border border-white/15 rounded-xl cursor-pointer"
                  />
                  <input
                    type="text"
                    value={accentHex}
                    onChange={(e) => setAccentHex(e.target.value)}
                    className="flex-1 bg-slate-950 border border-white/15 rounded-2xl p-3 text-white text-sm focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-white/10">
              <MagneticButton
                variant="cyan"
                onClick={() => agentName.trim() && businessName.trim() && setStep(2)}
                className="py-3.5 px-8"
              >
                <span>Proceed to Classification Matrix</span>
                <ArrowRight className="w-4 h-4" />
              </MagneticButton>
            </div>
          </div>
        )}

        {/* STEP 2: Agent Classification & Type */}
        {step === 2 && (
          <div className="p-8 rounded-3xl bg-[#090d16] border border-white/10 space-y-6 shadow-2xl animate-fadeIn">
            <div className="border-b border-white/10 pb-4">
              <h3 className="text-2xl font-black text-white flex items-center gap-2">
                <Layers className="w-6 h-6 text-indigo-400" />
                Step 2: Agent Classification & Industry Type
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Select the industry template matrix that best matches your target workflow.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Option 1: Restaurant Order Taking */}
              <div
                onClick={() => {
                  setClassification('restaurant');
                  setToneStyle('Warm, Hospitable & High-Speed Order Taker');
                }}
                className={`p-6 rounded-3xl border-2 transition-all cursor-pointer space-y-4 relative overflow-hidden ${
                  classification === 'restaurant'
                    ? 'bg-gradient-to-b from-orange-950/40 to-slate-950 border-orange-500 shadow-[0_0_30px_rgba(249,115,22,0.3)]'
                    : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}
              >
                <div className="w-12 h-12 rounded-2xl bg-orange-600/30 border border-orange-500/50 flex items-center justify-center text-orange-400 font-bold">
                  <UtensilsCrossed className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-base font-extrabold text-white">Restaurant Order Taking</h4>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Designed for BBQ, Fast Food, Karahi, and fine dining. Automates Roman Urdu order taking, delivery address capture, and POS item sync.
                  </p>
                </div>
                {classification === 'restaurant' && (
                  <div className="flex items-center gap-1 text-[11px] font-bold text-orange-400">
                    <Check className="w-4 h-4" /> Selected Matrix
                  </div>
                )}
              </div>

              {/* Option 2: Hotel Concierge & Room Service */}
              <div
                onClick={() => {
                  setClassification('hotel');
                  setToneStyle('Polished Executive Hotel Concierge');
                  setMenuItems([
                    {
                      id: 'h_1',
                      restaurantId: 'temp',
                      name: 'In-Room Executive Club Sandwich',
                      nameUrdu: 'ایکزییکٹو کلب سینڈوچ',
                      pricePKR: 1650,
                      category: 'In-Room Dining',
                      description: 'Grilled chicken breast, egg, turkey bacon, cheddar, fries',
                      descriptionUrdu: 'گریلڈ چکن اور فرائز کے ساتھ کلب سینڈوچ',
                      available: true,
                    },
                    {
                      id: 'h_2',
                      restaurantId: 'temp',
                      name: 'Deluxe Room Reservation (1 Night)',
                      nameUrdu: 'ڈیلکس روم بکنگ',
                      pricePKR: 28500,
                      category: 'Room Reservations',
                      description: 'King bed, city view, complimentary breakfast & airport shuttle',
                      descriptionUrdu: 'ڈیلکس روم، مفت ناشتہ اور ایئرپورٹ پک اپ',
                      available: true,
                    },
                  ]);
                }}
                className={`p-6 rounded-3xl border-2 transition-all cursor-pointer space-y-4 relative overflow-hidden ${
                  classification === 'hotel'
                    ? 'bg-gradient-to-b from-indigo-950/40 to-slate-950 border-indigo-500 shadow-[0_0_30px_rgba(99,102,241,0.3)]'
                    : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}
              >
                <div className="w-12 h-12 rounded-2xl bg-indigo-600/30 border border-indigo-500/50 flex items-center justify-center text-indigo-400 font-bold">
                  <Hotel className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-base font-extrabold text-white">Hotel Concierge & Service</h4>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Ideal for luxury hotels & resorts. Handles room reservations, housekeeping requests, in-room dining, and amenity inquiries.
                  </p>
                </div>
                {classification === 'hotel' && (
                  <div className="flex items-center gap-1 text-[11px] font-bold text-indigo-400">
                    <Check className="w-4 h-4" /> Selected Matrix
                  </div>
                )}
              </div>

              {/* Option 3: BPO & Customer Support */}
              <div
                onClick={() => {
                  setClassification('support');
                  setToneStyle('Calm, Technical & Solution-Oriented');
                  setMenuItems([
                    {
                      id: 's_1',
                      restaurantId: 'temp',
                      name: 'Express Order Status Inquiry',
                      nameUrdu: 'آرڈر کی معلومات',
                      pricePKR: 0,
                      category: 'Support Services',
                      description: 'Automated status lookup for active WhatsApp or voice orders',
                      descriptionUrdu: 'آرڈر ٹریکنگ سروس',
                      available: true,
                    },
                  ]);
                }}
                className={`p-6 rounded-3xl border-2 transition-all cursor-pointer space-y-4 relative overflow-hidden ${
                  classification === 'support'
                    ? 'bg-gradient-to-b from-emerald-950/40 to-slate-950 border-emerald-500 shadow-[0_0_30px_rgba(16,185,129,0.3)]'
                    : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}
              >
                <div className="w-12 h-12 rounded-2xl bg-emerald-600/30 border border-emerald-500/50 flex items-center justify-center text-emerald-400 font-bold">
                  <Headphones className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-base font-extrabold text-white">BPO & Customer Care</h4>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Designed for enterprise call centers. Handles order status lookups, complaint intake, escalation routing, and FAQs.
                  </p>
                </div>
                {classification === 'support' && (
                  <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                    <Check className="w-4 h-4" /> Selected Matrix
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-white/10">
              <button
                onClick={() => setStep(1)}
                className="px-6 py-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300"
              >
                Back to Identification
              </button>

              <MagneticButton variant="primary" onClick={() => setStep(3)} className="py-3.5 px-8">
                <span>Proceed to Menu & Inventory Builder</span>
                <ArrowRight className="w-4 h-4" />
              </MagneticButton>
            </div>
          </div>
        )}

        {/* STEP 3: Dynamic Menu & Inventory Builder */}
        {step === 3 && (
          <div className="p-8 rounded-3xl bg-[#090d16] border border-white/10 space-y-6 shadow-2xl animate-fadeIn">
            <div className="border-b border-white/10 pb-4 flex items-center justify-between">
              <div>
                <h3 className="text-2xl font-black text-white flex items-center gap-2">
                  <UtensilsCrossed className="w-6 h-6 text-violet-400" />
                  Step 3: Dynamic Menu & Inventory Builder
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Configure items, signature dishes, prices (PKR), and categories that your AI agent will recognize.
                </p>
              </div>
              <span className="px-3 py-1 bg-violet-500/10 text-violet-300 border border-violet-500/30 text-xs font-mono font-bold rounded-xl">
                {menuItems.length} Registered Items
              </span>
            </div>

            {/* Existing Menu Items List */}
            <div className="space-y-3 max-h-64 overflow-y-auto pr-2">
              {menuItems.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl bg-slate-950 border border-white/10 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-violet-600/20 text-violet-400 border border-violet-500/30 flex items-center justify-center font-bold text-xs shrink-0">
                      PKR
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-white">{item.name}</span>
                        <span className="text-xs font-serif text-indigo-400 dir-rtl">({item.nameUrdu})</span>
                        <span className="text-[10px] bg-white/10 px-2 py-0.5 rounded-full text-slate-300 font-mono">
                          {item.category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">{item.description}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 font-mono text-xs">
                    <span className="font-black text-emerald-400 text-sm">{item.pricePKR} PKR</span>
                    <button
                      onClick={() => handleRemoveMenuItem(item.id)}
                      className="p-2 rounded-xl bg-rose-500/20 text-rose-400 hover:bg-rose-500/40 transition-all"
                      title="Remove Item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Quick Add New Item Panel */}
            <div className="p-5 rounded-2xl bg-slate-950/80 border border-cyan-500/30 space-y-4">
              <h4 className="text-xs font-extrabold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                <Plus className="w-4 h-4" /> Add New Custom Item / Service
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
                <input
                  type="text"
                  placeholder="Item Name (e.g. Malai Boti)"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  className="bg-slate-900 border border-white/15 rounded-xl p-3 text-white focus:outline-none focus:border-cyan-400"
                />
                <input
                  type="text"
                  placeholder="Urdu Name (e.g. ملائی بوٹی)"
                  value={newItemUrdu}
                  onChange={(e) => setNewItemUrdu(e.target.value)}
                  className="bg-slate-900 border border-white/15 rounded-xl p-3 text-white font-serif dir-rtl focus:outline-none focus:border-cyan-400"
                />
                <input
                  type="number"
                  placeholder="Price in PKR"
                  value={newItemPrice}
                  onChange={(e) => setNewItemPrice(Number(e.target.value))}
                  className="bg-slate-900 border border-white/15 rounded-xl p-3 text-white focus:outline-none focus:border-cyan-400"
                />
                <input
                  type="text"
                  placeholder="Category (e.g. Bar-B-Q Specials)"
                  value={newItemCategory}
                  onChange={(e) => setNewItemCategory(e.target.value)}
                  className="bg-slate-900 border border-white/15 rounded-xl p-3 text-white focus:outline-none focus:border-cyan-400 md:col-span-1"
                />
                <input
                  type="text"
                  placeholder="Item Description"
                  value={newItemDesc}
                  onChange={(e) => setNewItemDesc(e.target.value)}
                  className="bg-slate-900 border border-white/15 rounded-xl p-3 text-white focus:outline-none focus:border-cyan-400 md:col-span-2"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleAddMenuItem}
                  className="py-2.5 px-6 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-2 transition-all shadow-md"
                >
                  <Plus className="w-4 h-4" /> Add Item to Agent KB
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-6 py-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300"
              >
                Back
              </button>

              <button
                type="button"
                onClick={() => setStep(4)}
                className="py-3.5 px-8 rounded-2xl bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-bold text-xs shadow-lg transition-all flex items-center gap-2"
              >
                <span>Proceed to WhatsApp Binding</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: Dedicated WhatsApp Business API Credentials & Binding */}
        {step === 4 && (
          <div className="p-8 rounded-3xl bg-[#090d16] border border-white/10 space-y-6 shadow-2xl animate-fadeIn">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h3 className="text-2xl font-black text-white flex items-center gap-2">
                  <MessageSquare className="w-6 h-6 text-emerald-400" />
                  Step 4: Per-Agent WhatsApp Business API Binding
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Bind isolated Meta WhatsApp Phone Number ID, Business Account ID, and Permanent Access Tokens for this specific agent.
                </p>
              </div>
              <span className="px-3 py-1 bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 text-xs font-mono font-bold rounded-xl flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" /> Isolated Line Binding
              </span>
            </div>

            {/* Input fields grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 font-mono text-xs">
              {/* WhatsApp 15-Digit Phone Number ID */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-slate-300 uppercase font-bold flex items-center gap-1.5">
                    <Key className="w-4 h-4 text-emerald-400" />
                    Meta Phone Number ID (15 Digits):
                  </label>
                  {metaPhoneId.trim().length === 15 && /^\d+$/.test(metaPhoneId.trim()) ? (
                    <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
                      ✓ 15-Digit Valid Format
                    </span>
                  ) : (
                    <span className="text-[10px] text-amber-400 font-bold bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30">
                      ⚠️ Requires 15 Digits
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  value={metaPhoneId}
                  onChange={(e) => setMetaPhoneId(e.target.value)}
                  placeholder="e.g. 109847261524381"
                  className="w-full bg-slate-950 border border-white/15 rounded-2xl p-3.5 text-white text-xs font-mono focus:outline-none focus:border-emerald-400"
                />
                <p className="text-[10px] text-slate-400 font-sans">
                  Inbound WhatsApp messages to this phone number ID will trigger this agent instance.
                </p>
              </div>

              {/* Meta Business Account ID (WABA ID) */}
              <div className="space-y-2">
                <label className="text-slate-300 uppercase font-bold flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-cyan-400" />
                  Meta Business Account ID (WABA ID):
                </label>
                <input
                  type="text"
                  value={metaWabaId}
                  onChange={(e) => setMetaWabaId(e.target.value)}
                  placeholder="e.g. 102938475610293"
                  className="w-full bg-slate-950 border border-white/15 rounded-2xl p-3.5 text-white text-xs font-mono focus:outline-none focus:border-cyan-400"
                />
                <p className="text-[10px] text-slate-400 font-sans">
                  Your Meta WhatsApp Business Account ID for billing and quota management.
                </p>
              </div>

              {/* Permanent System Access Token */}
              <div className="space-y-2 md:col-span-2">
                <label className="text-slate-300 uppercase font-bold flex items-center gap-1.5">
                  <Key className="w-4 h-4 text-violet-400" />
                  Permanent System Access Token / Meta API Key:
                </label>
                <input
                  type="password"
                  value={metaToken}
                  onChange={(e) => setMetaToken(e.target.value)}
                  placeholder="EAABz..."
                  className="w-full bg-slate-950 border border-white/15 rounded-2xl p-3.5 text-white text-xs font-mono focus:outline-none focus:border-violet-400"
                />
                <p className="text-[10px] text-slate-400 font-sans">
                  Meta Permanent Access Token with <code className="text-amber-300">whatsapp_business_messaging</code> permission.
                </p>
              </div>

              {/* Webhook Verification Token */}
              <div className="space-y-2">
                <label className="text-slate-300 uppercase font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                  Custom Webhook Verify Token:
                </label>
                <input
                  type="text"
                  value={metaVerifyToken}
                  onChange={(e) => setMetaVerifyToken(e.target.value)}
                  placeholder="e.g. omni_verify_secret"
                  className="w-full bg-slate-950 border border-white/15 rounded-2xl p-3.5 text-white text-xs font-mono focus:outline-none focus:border-amber-400"
                />
              </div>

              {/* Generated Webhook Callback URL */}
              <div className="space-y-2">
                <label className="text-slate-300 uppercase font-bold flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-indigo-400" />
                  Dedicated Agent Webhook Callback URL:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={`https://${window.location.host}/api/v1/whatsapp/webhook/agent_${businessName.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'custom'}`}
                    className="flex-1 bg-slate-900 border border-white/15 rounded-xl p-3.5 text-cyan-300 text-[11px] font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(`https://${window.location.host}/api/v1/whatsapp/webhook/agent_${businessName.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'custom'}`);
                      setCopiedWebhook(true);
                      setTimeout(() => setCopiedWebhook(false), 2000);
                    }}
                    className="p-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-all font-bold flex items-center gap-1.5 shrink-0"
                  >
                    {copiedWebhook ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedWebhook ? 'Copied' : 'Copy URL'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Meta Cloud API Setup Guide Callout */}
            <div className="p-5 bg-gradient-to-r from-emerald-950/40 via-slate-900 to-indigo-950/40 border border-emerald-500/30 rounded-2xl space-y-3 font-sans">
              <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs">
                <Zap className="w-4 h-4 text-amber-300" />
                <span>Meta Webhook Integration Setup Guide</span>
              </div>
              <ol className="text-xs text-slate-300 space-y-1.5 list-decimal list-inside leading-relaxed">
                <li>Log in to <strong>Meta Developer Console</strong> (<code className="text-cyan-300">developers.facebook.com</code>) and open your WhatsApp App.</li>
                <li>Navigate to <strong>WhatsApp &gt; Configuration</strong> and paste the <strong>Dedicated Agent Webhook URL</strong> and <strong>Verify Token</strong> above.</li>
                <li>Subscribe to the <code className="text-amber-300">messages</code> webhook field. Messages to this phone line will answer via this agent!</li>
              </ol>
            </div>

            {/* Navigation Buttons */}
            <div className="flex items-center justify-between pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-6 py-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300 flex items-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Menu KB
              </button>

              <button
                type="button"
                onClick={() => setStep(5)}
                className="px-8 py-3.5 bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-bold text-xs rounded-2xl shadow-lg transition-all flex items-center gap-2"
              >
                <span>Proceed to Rules & Deploy</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: Persona, Conversational Rules & Final Deploy */}
        {step === 5 && (
          <form onSubmit={handleFinish} className="p-8 rounded-3xl bg-[#090d16] border border-white/10 space-y-6 shadow-2xl animate-fadeIn">
            <div className="border-b border-white/10 pb-4 flex items-center justify-between">
              <div>
                <h3 className="text-2xl font-black text-white flex items-center gap-2">
                  <Sliders className="w-6 h-6 text-emerald-400" />
                  Step 5: Persona, Voice Model & Final Deploy
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Select voice profile, adjust system prompts, and deploy your live agent instance.
                </p>
              </div>
              <span className="px-3 py-1 bg-amber-500/10 text-amber-300 border border-amber-500/30 text-xs font-mono font-bold rounded-xl">
                Ready for Provisioning
              </span>
            </div>

            {/* Voice Profile Selector */}
            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-300 uppercase font-mono">
                Select Gemini Voice Model ({VOICE_PROFILES.length} Profiles Available):
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {VOICE_PROFILES.map((vp) => (
                  <div
                    key={vp.id}
                    onClick={() => setSelectedVoice(vp.id)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                      selectedVoice === vp.id
                        ? 'bg-emerald-950/40 border-emerald-400 shadow-md'
                        : 'bg-slate-950 border-white/10 hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-white">{vp.name}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePlayVoiceSample(vp.id, vp.sampleText);
                        }}
                        className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/40 transition-all"
                      >
                        {playingVoiceId === vp.id ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-400">{vp.style}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Prompt Instructions & Rules */}
            <div className="space-y-2 font-mono text-xs">
              <label className="text-slate-300 uppercase font-bold flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-cyan-400" />
                Conversational Rules & System Instructions:
              </label>
              <textarea
                rows={4}
                value={customPromptRules}
                onChange={(e) => setCustomPromptRules(e.target.value)}
                className="w-full bg-slate-950 border border-white/15 rounded-2xl p-4 text-white text-xs leading-relaxed focus:outline-none focus:border-emerald-400"
              />
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => setStep(4)}
                className="px-6 py-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300 flex items-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to WhatsApp API
              </button>

              <MagneticButton variant="emerald" triggerConfetti={true} className="py-4 px-10">
                <Sparkles className="w-5 h-5 text-amber-300 animate-spin" />
                <span>Deploy Agent & Open Console</span>
              </MagneticButton>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
