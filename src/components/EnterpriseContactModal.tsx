import React, { useState } from 'react';
import {
  X,
  Calendar,
  Clock,
  Building2,
  PhoneCall,
  Mail,
  User,
  Sliders,
  Check,
  CheckCircle2,
  Globe,
  Sparkles,
  Download,
  ExternalLink,
  MessageSquare,
  Zap,
} from 'lucide-react';

interface EnterpriseContactModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const EnterpriseContactModal: React.FC<EnterpriseContactModalProps> = ({ isOpen, onClose }) => {
  const [concurrentLines, setConcurrentLines] = useState<number>(250);
  const [selectedChannels, setSelectedChannels] = useState<string[]>([
    'WhatsApp Voice Webhooks',
    'PSTN / SIP Trunking',
  ]);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(['Roman Urdu', 'English']);
  const [preferredDate, setPreferredDate] = useState<string>('Tomorrow, 10:00 AM PST');
  const [preferredTimeSlot, setPreferredTimeSlot] = useState<string>('2:00 PM PST');

  const [name, setName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [company, setCompany] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [bookingDetails, setBookingDetails] = useState<any | null>(null);

  if (!isOpen) return null;

  const toggleChannel = (ch: string) => {
    if (selectedChannels.includes(ch)) {
      setSelectedChannels(selectedChannels.filter((c) => c !== ch));
    } else {
      setSelectedChannels([...selectedChannels, ch]);
    }
  };

  const toggleLanguage = (lang: string) => {
    if (selectedLanguages.includes(lang)) {
      setSelectedLanguages(selectedLanguages.filter((l) => l !== lang));
    } else {
      setSelectedLanguages([...selectedLanguages, lang]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/v1/contact-sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name || 'Enterprise Lead',
          email: email || 'lead@enterprise.com',
          company: company || 'Enterprise Solutions',
          phone: phone || '+92 300 1234567',
          concurrentLines,
          channels: selectedChannels,
          languages: selectedLanguages,
          preferredDate,
          preferredTime: preferredTimeSlot,
          notes,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setBookingDetails(data.bookingDetails);
      } else {
        alert(data.message || 'Consultation booking failed');
      }
    } catch (err: any) {
      alert('Network error: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const downloadCalendarIcs = () => {
    if (!bookingDetails?.calendarInviteIcs) return;
    const blob = new Blob([bookingDetails.calendarInviteIcs], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `OmniConnect_Demo_${bookingDetails.ticketId}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-3xl bg-[#090d16] border border-white/15 rounded-3xl shadow-[0_25px_70px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-6 border-b border-white/10 flex items-center justify-between bg-white/5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-indigo-600 text-white flex items-center justify-center font-black shadow-lg">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white">Enterprise Consultation & Scheduling Portal</h3>
              <p className="text-xs text-slate-400 font-medium">
                Book a live sub-300ms voice architecture walkthrough with our lead engineers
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

        {/* Body */}
        {bookingDetails ? (
          /* CONFIRMATION VIEW */
          <div className="p-8 overflow-y-auto space-y-6 text-center animate-fadeIn">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-500 text-emerald-400 flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(16,185,129,0.3)]">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div>
              <span className="text-xs font-mono font-bold text-emerald-400 uppercase tracking-widest">
                Consultation Request Confirmed
              </span>
              <h2 className="text-2xl font-black text-white mt-1">
                Demo Session Reserved for {bookingDetails.company}!
              </h2>
              <p className="text-xs text-slate-400 max-w-md mx-auto mt-1">
                Reference Ticket: <strong className="text-cyan-400 font-mono">{bookingDetails.ticketId}</strong>. A confirmation dispatch has been sent to <strong>{bookingDetails.email}</strong>.
              </p>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-2xl p-6 text-left max-w-xl mx-auto space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <span className="text-slate-400">Assigned Solutions Architect</span>
                <span className="font-bold text-emerald-400">{bookingDetails.assignedArchitect}</span>
              </div>
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <span className="text-slate-400">Scheduled Time</span>
                <span className="font-bold text-white">
                  {bookingDetails.scheduledDate} ({bookingDetails.scheduledTime})
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <span className="text-slate-400">Target Concurrent Capacity</span>
                <span className="font-bold text-cyan-400">{bookingDetails.concurrentLines} Active Lines</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Virtual Room Link</span>
                <a
                  href={bookingDetails.meetingLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 underline"
                >
                  Join Meeting <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            <div className="flex items-center justify-center gap-4 pt-2">
              <button
                onClick={downloadCalendarIcs}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-2 shadow-lg"
              >
                <Download className="w-4 h-4" />
                <span>Download Calendar Invite (.ics)</span>
              </button>
              <button
                onClick={onClose}
                className="px-6 py-2.5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl border border-white/10 transition-all"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          /* FORM VIEW */
          <form onSubmit={handleSubmit} className="p-6 sm:p-8 overflow-y-auto space-y-6 flex-1">
            {/* Step 1: Voice Architecture Specs */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Sliders className="w-4 h-4" />
                  Expected Concurrent Voice Lines
                </label>
                <span className="text-sm font-mono font-extrabold text-white bg-cyan-500/10 border border-cyan-500/30 px-3 py-1 rounded-xl">
                  {concurrentLines} Simultaneous Lines
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={5000}
                step={10}
                value={concurrentLines}
                onChange={(e) => setConcurrentLines(Number(e.target.value))}
                className="w-full accent-cyan-500 bg-slate-800 h-2 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>10 Lines (Boutique)</span>
                <span>500 Lines (Regional Call Center)</span>
                <span>5,000+ Lines (National Telecom / BPO)</span>
              </div>
            </div>

            {/* Channels & Dialects */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-2">
                  Target Integration Channels
                </label>
                <div className="space-y-2">
                  {[
                    'WhatsApp Voice Webhooks',
                    'PSTN / SIP Trunking',
                    'Thermal Kitchen POS Printer Queue',
                    'Web Audio Stream SDK',
                  ].map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => toggleChannel(ch)}
                      className={`w-full text-left px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center justify-between ${
                        selectedChannels.includes(ch)
                          ? 'bg-indigo-600/30 border-indigo-500 text-white'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span>{ch}</span>
                      {selectedChannels.includes(ch) && <Check className="w-3.5 h-3.5 text-cyan-400" />}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-2">
                  Required Languages & Dialects
                </label>
                <div className="space-y-2">
                  {['Roman Urdu (Native)', 'English (Usman / Puck)', 'Arabic', 'Punjabi'].map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => toggleLanguage(lang)}
                      className={`w-full text-left px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center justify-between ${
                        selectedLanguages.includes(lang)
                          ? 'bg-emerald-600/30 border-emerald-500 text-white'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span>{lang}</span>
                      {selectedLanguages.includes(lang) && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Date / Time Slot Picker */}
            <div className="space-y-3 pt-2">
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
                Preferred Walkthrough Time Slot
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  '10:00 AM PST',
                  '11:30 AM PST',
                  '2:00 PM PST',
                  '4:30 PM PST',
                ].map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setPreferredTimeSlot(slot)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                      preferredTimeSlot === slot
                        ? 'bg-cyan-600 text-white border-cyan-500 shadow-md'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            {/* Contact Details Form */}
            <div className="space-y-3 pt-2 border-t border-white/10">
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
                Contact & Enterprise Details
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Your Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Asad Raza"
                    required
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500 mt-1"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Work Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. asad@company.com"
                    required
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500 mt-1"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Company / BPO Name</label>
                  <input
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="e.g. TeleNet BPO Services"
                    required
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500 mt-1"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Phone / WhatsApp</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. +92 300 1234567"
                    required
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500 mt-1"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase">Custom Voice Requirements or SLA Notes</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Tell us about your active call volume, POS hardware, or phone gateway details..."
                  rows={2}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500 mt-1 resize-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-4 bg-gradient-to-r from-emerald-500 via-indigo-600 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-white font-extrabold text-sm rounded-2xl shadow-xl transition-all flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <span>Generating Consultation Session...</span>
              ) : (
                <>
                  <Calendar className="w-5 h-5 text-emerald-300" />
                  <span>Confirm & Schedule Architecture Demo</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
