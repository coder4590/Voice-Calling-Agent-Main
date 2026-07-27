export interface AgentInfo {
  id: 'fatima' | 'mariam' | 'ariba' | 'rabia';
  name: string;
  nameUrdu: string;
  role: string;
  roleUrdu: string;
  voiceName: string; // Gemini Live API prebuilt voice (Kore, Aoede, Fenrir, Puck)
  tagline: string;
  personality: string;
  urduGreeting: string;
  avatarLetter: string;
  avatarBgColor: string;
  avatarTextColor: string;
  badgeColor: string;
  accentHex: string;
}

export const AGENTS: Record<string, AgentInfo> = {
  fatima: {
    id: 'fatima',
    name: 'Fatima',
    nameUrdu: 'فاطمہ',
    role: 'Traditional Hospitality Lead',
    roleUrdu: 'باادب اور روایتی میزبان',
    voiceName: 'Kore',
    tagline: 'Warm, ultra-polite & traditional hospitality',
    personality: 'انتہائی باادب، نرم اور روایتی میزبانی۔ تمام کسٹمرز کے ساتھ خلوص اور انتہائی احترام کے ساتھ بات کرتی ہیں۔',
    urduGreeting: 'السلام علیکم، نوم نوش کال کرنے کا شکریہ، میں فاطمہ ہوں، آپ کیا منگوانا چاہیں گے؟',
    avatarLetter: 'ف',
    avatarBgColor: 'bg-[#FF6321]',
    avatarTextColor: 'text-black',
    badgeColor: 'border-[#FF6321]/40 text-[#FF6321] bg-[#FF6321]/10',
    accentHex: '#FF6321',
  },
  mariam: {
    id: 'mariam',
    name: 'Mariam',
    nameUrdu: 'مریم',
    role: 'Corporate Receptionist',
    roleUrdu: 'چست اور پیشہ ورانہ طعام ایجنٹ',
    voiceName: 'Zephyr',
    tagline: 'Crisp, efficient & corporate hospitality',
    personality: 'چست، واضح اور انتہائی موثر کارپوریٹ انداز گفتگو۔ تیز رفتار، باادب اور پیشہ ورانہ سروس پیش کرتی ہیں۔',
    urduGreeting: 'السلام علیکم، نوم نوش کال کرنے کا شکریہ، میں مریم ہوں، آپ کیا منگوانا چاہیں گے؟',
    avatarLetter: 'م',
    avatarBgColor: 'bg-emerald-500',
    avatarTextColor: 'text-black',
    badgeColor: 'border-emerald-500/40 text-emerald-400 bg-emerald-500/10',
    accentHex: '#10B981',
  },
  ariba: {
    id: 'ariba',
    name: 'Ariba',
    nameUrdu: 'اریبا',
    role: 'Executive Concierge',
    roleUrdu: 'پریمیم اور اطمینان بخش ایگزیکٹو',
    voiceName: 'Fenrir',
    tagline: 'Warm, reassuring & premium executive service',
    personality: 'پرسکون، اطمینان بخش اور نفاست پسند پریمیم ایگزیکٹو انداز۔ کسٹمرز کو مکمل سکون اور احترام کا احساس دلاتی ہیں۔',
    urduGreeting: 'السلام علیکم، نوم نوش کال کرنے کا شکریہ، میں اریبا ہوں، آپ کیا منگوانا چاہیں گے؟',
    avatarLetter: 'ا',
    avatarBgColor: 'bg-amber-500',
    avatarTextColor: 'text-black',
    badgeColor: 'border-amber-500/40 text-amber-400 bg-amber-500/10',
    accentHex: '#F59E0B',
  },
  rabia: {
    id: 'rabia',
    name: 'Rabia',
    nameUrdu: 'رابعہ',
    role: 'Accommodating Receptionist',
    roleUrdu: 'خوش اخلاق اور پُر مسرت میزبان',
    voiceName: 'Puck',
    tagline: 'Cheerful, pleasant & deeply accommodating',
    personality: 'خوش اخلاق، پُرمسرت اور انتہائی تعاون کرنے والی شخصیت۔ ہر کسٹمر کی بات کو خوش دلی سے سنتی اور پورا کرتی ہیں۔',
    urduGreeting: 'السلام علیکم، نوم نوش کال کرنے کا شکریہ، میں رابعہ ہوں، آپ کیا منگوانا چاہیں گے؟',
    avatarLetter: 'ر',
    avatarBgColor: 'bg-purple-500',
    avatarTextColor: 'text-white',
    badgeColor: 'border-purple-500/40 text-purple-300 bg-purple-500/10',
    accentHex: '#A855F7',
  },
};

