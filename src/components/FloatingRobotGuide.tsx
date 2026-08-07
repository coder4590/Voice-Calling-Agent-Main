import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bot, Mic, X, Send, Sparkles, Cpu, ChevronRight, Activity } from 'lucide-react';
import { MainTabType } from './Header';

interface FloatingRobotGuideProps {
  onNavigate: (tab: MainTabType) => void;
  activeTab: MainTabType;
}

export const FloatingRobotGuide: React.FC<FloatingRobotGuideProps> = ({ onNavigate, activeTab }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; text: string; action?: string }[]>([
    { 
      role: 'assistant', 
      text: 'Assalam-o-Alaikum! Main OmniConnect ka AI guide hoon. Aaj main aap ki kya madad kar sakta hoon?' 
    }
  ]);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  const handleSend = () => {
    if (!inputText.trim()) return;
    
    const userText = inputText.trim();
    setMessages(prev => [...prev, { role: 'user', text: userText }]);
    setInputText('');
    
    // Simulate AI understanding context and responding in Urdu
    setTimeout(() => {
      const lowerText = userText.toLowerCase();
      let response = "Zaroor, main aapki madad karta hoon. Yeh feature abhi active hai.";
      let tabToNavigate: MainTabType | null = null;
      let actionLabel = "";

      if (lowerText.includes('price') || lowerText.includes('billing') || lowerText.includes('paise')) {
        response = "Aap humari Enterprise Subscriptions yahan dekh saktay hain. Main aapko Billing page par le jata hoon.";
        tabToNavigate = 'billing';
        actionLabel = "Go to Billing";
      } else if (lowerText.includes('agent') || lowerText.includes('directory') || lowerText.includes('nay agent')) {
        response = "Aap marketplace mein naye AI agents explore kar saktay hain ya apna agent bana saktay hain.";
        tabToNavigate = 'marketplace';
        actionLabel = "View Marketplace";
      } else if (lowerText.includes('orders') || lowerText.includes('order')) {
        response = "Aapkay live orders dashboard mein show ho rahay hain. Chaliye dekhtay hain.";
        tabToNavigate = 'orders';
        actionLabel = "View Orders";
      } else if (lowerText.includes('voice') || lowerText.includes('terminal') || lowerText.includes('call')) {
        response = "Humara sub-300ms Live Voice Terminal aap yahan test kar saktay hain.";
        tabToNavigate = 'terminal';
        actionLabel = "Open Terminal";
      } else if (lowerText.includes('3d') || lowerText.includes('playground') || lowerText.includes('workflow')) {
         response = "Agents Playground mein aap 3D node-based workflows bana saktay hain.";
         tabToNavigate = 'playground';
         actionLabel = "Open Playground";
      } else if (lowerText.includes('hello') || lowerText.includes('salam') || lowerText.includes('hi')) {
         response = "Walaikum Assalam! Main OmniConnect ka guide hoon, kisi bhi page ke baaray mein poochiye.";
      }

      setMessages(prev => [
        ...prev, 
        { 
          role: 'assistant', 
          text: response,
          action: actionLabel
        }
      ]);

      if (tabToNavigate) {
        setTimeout(() => {
          onNavigate(tabToNavigate!);
        }, 1500);
      }
    }, 1000);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSend();
    }
  };

  const toggleListen = () => {
    setIsListening(!isListening);
    if (!isListening) {
       setMessages(prev => [...prev, { role: 'assistant', text: '(Listening... Aap apni awaaz mein sawal pooch saktay hain)' }]);
       setTimeout(() => {
          setIsListening(false);
          setMessages(prev => [...prev, { role: 'user', text: 'Mujhe AI agents ki directory dekhni hai.' }]);
          setTimeout(() => {
            setMessages(prev => [...prev, { role: 'assistant', text: 'Zaroor, main aapko Agent Directory ki taraf le jata hoon.', action: 'View Marketplace' }]);
            setTimeout(() => onNavigate('marketplace'), 1500);
          }, 1000);
       }, 3000);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col items-end pointer-events-none">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="mb-4 w-[350px] max-w-[calc(100vw-32px)] bg-[#090d16]/95 backdrop-blur-2xl border border-cyan-500/20 rounded-2xl shadow-2xl overflow-hidden pointer-events-auto shadow-cyan-900/20"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-3.5 border-b border-white/5 bg-gradient-to-r from-cyan-950/40 to-transparent">
              <div className="flex items-center gap-3">
                <div className="relative flex items-center justify-center w-8 h-8 rounded-full bg-cyan-950 border border-cyan-500/30">
                  <Bot className="w-4 h-4 text-cyan-400" />
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-green-500 rounded-full border border-[#090d16]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white leading-none mb-1">OmniConnect Guide</h3>
                  <p className="text-[10px] font-medium text-cyan-400 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> Pure Urdu AI Intelligence
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-full transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Chat Area */}
            <div className="h-[320px] overflow-y-auto p-4 flex flex-col gap-3 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
              {messages.map((msg, idx) => (
                <motion.div 
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={idx} 
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div 
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs font-medium leading-relaxed ${
                      msg.role === 'user' 
                        ? 'bg-cyan-600 text-white rounded-tr-none' 
                        : 'bg-white/5 text-slate-200 border border-white/10 rounded-tl-none'
                    }`}
                  >
                    {msg.text}
                    {msg.action && (
                      <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between group cursor-pointer">
                        <span className="text-[10px] text-cyan-400 font-bold uppercase tracking-wider">{msg.action}</span>
                        <ChevronRight className="w-3 h-3 text-cyan-500 group-hover:translate-x-0.5 transition-transform" />
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-3 border-t border-white/5 bg-slate-950/50">
              <div className="flex items-center gap-2">
                <button
                  onClick={toggleListen}
                  className={`p-2.5 rounded-full transition-all shrink-0 ${
                    isListening 
                      ? 'bg-red-500/20 text-red-400 border border-red-500/30' 
                      : 'bg-white/5 text-slate-400 border border-white/10 hover:bg-white/10 hover:text-cyan-400'
                  }`}
                >
                  {isListening ? <Activity className="w-4 h-4 animate-pulse" /> : <Mic className="w-4 h-4" />}
                </button>
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Urdu mein type karein..."
                    className="w-full bg-black/50 border border-white/10 rounded-full pl-4 pr-10 py-2.5 text-xs font-medium text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/50 transition-colors"
                  />
                  <button
                    onClick={handleSend}
                    disabled={!inputText.trim()}
                    className="absolute right-1.5 top-1.5 p-1 text-cyan-400 hover:text-cyan-300 disabled:opacity-50 disabled:hover:text-cyan-400 transition-colors"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Action Button */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(!isOpen)}
        className="pointer-events-auto relative flex items-center justify-center w-14 h-14 rounded-full bg-cyan-950 border-2 border-cyan-500 shadow-[0_0_20px_rgba(6,182,212,0.4)] group overflow-hidden"
      >
        <div className="absolute inset-0 bg-cyan-500/20 rounded-full animate-ping opacity-50" />
        <div className="absolute inset-0 bg-gradient-to-tr from-cyan-600/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        
        {isOpen ? (
          <X className="w-6 h-6 text-cyan-300 relative z-10" />
        ) : (
          <div className="relative z-10 flex items-center justify-center">
            <Bot className="w-6 h-6 text-cyan-300 group-hover:text-white transition-colors" />
            <Cpu className="w-3 h-3 text-cyan-400 absolute -top-1 -right-2 animate-pulse" />
          </div>
        )}
      </motion.button>
    </div>
  );
};
