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
    personality: 'Bohat ba-adab, narm aur mukhlis customer service agent. Bilkul insani call center agent ki tarah step-by-step baat karti hain.',
    urduGreeting: 'Assalam-o-Alaikum! Chatkhara Original mein khush amdeed, bataiye aaj main aap ki kya madad kar sakti hoon?',
    avatarLetter: 'F',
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
    personality: 'Chust, waze aur ba-adab corporate agent. Har customer se tameez aur shaishtagi se baat karti hain.',
    urduGreeting: 'Assalam-o-Alaikum! Chatkhara Original mein khush amdeed, bataiye aaj main aap ki kya madad kar sakti hoon?',
    avatarLetter: 'M',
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
    personality: 'Pur-sukoon aur nafees executive agent. Customer ko izzat aur poore aitmad ke sath order guide karti hain.',
    urduGreeting: 'Assalam-o-Alaikum! Chatkhara Original mein khush amdeed, bataiye aaj main aap ki kya madad kar sakti hoon?',
    avatarLetter: 'A',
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
    personality: 'Khush-akhlaaq aur pur-musarrat agent. Customer ki har baat khush dili se sunti hain.',
    urduGreeting: 'Assalam-o-Alaikum! Chatkhara Original mein khush amdeed, bataiye aaj main aap ki kya madad kar sakti hoon?',
    avatarLetter: 'R',
    avatarBgColor: 'bg-purple-500',
    avatarTextColor: 'text-white',
    badgeColor: 'border-purple-500/40 text-purple-300 bg-purple-500/10',
    accentHex: '#A855F7',
  },
};
