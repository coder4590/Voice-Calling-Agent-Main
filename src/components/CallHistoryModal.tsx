import React from 'react';
import { PhoneCall, Clock, MessageSquare, CheckCircle2 } from 'lucide-react';
import { CallLog } from '../types';

interface CallHistoryProps {
  calls: CallLog[];
}

export const CallHistoryModal: React.FC<CallHistoryProps> = ({ calls }) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2 uppercase tracking-wider">
            Call Logs & Transcripts
          </h2>
          <p className="text-xs text-[#8E9299] font-mono mt-0.5">
            Recorded voice conversations handled by AI Receptionist Fatima
          </p>
        </div>
      </div>

      {calls.length === 0 ? (
        <div className="bg-[#151619] border border-[#2A2B2F] rounded-2xl p-12 text-center text-[#8E9299] flex flex-col items-center justify-center">
          <PhoneCall className="w-10 h-10 text-[#FF6321] mb-2" />
          <p className="text-sm font-bold text-white uppercase tracking-wider">No Call Logs Found</p>
          <p className="text-xs text-[#8E9299] font-mono mt-1">
            Calls made with Fatima will automatically record full transcripts here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {calls.map((call) => (
            <div
              key={call.id}
              className="bg-[#151619] border border-[#2A2B2F] rounded-2xl p-6 shadow-lg space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2A2B2F] pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#0C0D0E] border border-[#2A2B2F] flex items-center justify-center text-[#FF6321] font-mono text-sm font-bold">
                    <PhoneCall className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white font-mono">{call.callerId}</h4>
                    <p className="text-xs text-[#8E9299] font-mono flex items-center gap-2 mt-0.5">
                      <span>ID: {call.id}</span>
                      <span>•</span>
                      <span>{new Date(call.startTime).toLocaleString()}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {call.durationSeconds && (
                    <span className="text-xs font-mono bg-[#0C0D0E] px-2.5 py-1 rounded-lg border border-[#2A2B2F] text-[#8E9299] flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#FF6321]" />
                      {call.durationSeconds}s
                    </span>
                  )}
                  <span
                    className={`text-[10px] font-mono px-2.5 py-1 rounded uppercase font-bold ${
                      call.status === 'COMPLETED'
                        ? 'bg-green-500/10 text-green-400 border border-green-500/20'
                        : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                    }`}
                  >
                    {call.status}
                  </span>
                </div>
              </div>

              {/* Transcript */}
              {call.transcript && call.transcript.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[10px] font-mono font-bold text-[#8E9299] uppercase tracking-wider flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-[#FF6321]" />
                    Conversation Transcript ({call.transcript.length} turns):
                  </p>
                  <div className="bg-[#000000] border border-[#2A2B2F] rounded-xl p-4 max-h-48 overflow-y-auto space-y-2.5 custom-scrollbar">
                    {call.transcript.map((t, idx) => (
                      <div key={idx} className="text-xs flex flex-col gap-1">
                        <span className="font-mono text-[#8E9299] text-[10px]">
                          {t.speaker === 'FATIMA' ? 'فاطمہ (FATIMA):' : 'CUSTOMER:'}
                        </span>
                        <span className="text-white dir-rtl font-serif bg-[#151619] p-2.5 rounded-lg border border-[#2A2B2F]">
                          {t.text}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
