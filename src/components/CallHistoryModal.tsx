import React, { useState, useMemo } from 'react';
import {
  PhoneCall,
  Clock,
  MessageSquare,
  Download,
  Search,
  Filter,
  FileSpreadsheet,
  X,
  ChevronDown,
  BarChart2,
  CheckCircle2,
} from 'lucide-react';
import { CallLog } from '../types';

interface CallHistoryProps {
  calls: CallLog[];
}

export const CallHistoryModal: React.FC<CallHistoryProps> = ({ calls }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'COMPLETED' | 'ACTIVE' | 'DISCONNECTED'>('ALL');
  const [exportMode, setExportMode] = useState<'summary' | 'detailed'>('summary');
  const [showExportMenu, setShowExportMenu] = useState(false);

  // Filtered call logs
  const filteredCalls = useMemo(() => {
    return calls.filter((call) => {
      const matchesStatus = statusFilter === 'ALL' || call.status === statusFilter;

      if (!matchesStatus) return false;

      if (!searchTerm.trim()) return true;

      const term = searchTerm.toLowerCase();
      const matchesCaller = call.callerId?.toLowerCase().includes(term);
      const matchesId = call.id?.toLowerCase().includes(term);
      const matchesAgent = call.agentName?.toLowerCase().includes(term) || call.agentId?.toLowerCase().includes(term);
      const matchesOrder = call.orderId?.toLowerCase().includes(term);
      const matchesTranscript = call.transcript?.some((t) =>
        t.text?.toLowerCase().includes(term) || t.speaker?.toLowerCase().includes(term)
      );

      return matchesCaller || matchesId || matchesAgent || matchesOrder || matchesTranscript;
    });
  }, [calls, searchTerm, statusFilter]);

  // Analytics summary statistics
  const analytics = useMemo(() => {
    const total = filteredCalls.length;
    const completed = filteredCalls.filter((c) => c.status === 'COMPLETED').length;
    const totalDurationSec = filteredCalls.reduce((acc, c) => acc + (c.durationSeconds || 0), 0);
    const totalTokens = filteredCalls.reduce((acc, c) => acc + (c.tokenMetrics?.totalTokens || 0), 0);

    return {
      total,
      completed,
      completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
      totalDurationMins: (totalDurationSec / 60).toFixed(1),
      avgDurationSec: total > 0 ? Math.round(totalDurationSec / total) : 0,
      totalTokens,
      avgTokens: total > 0 ? Math.round(totalTokens / total) : 0,
    };
  }, [filteredCalls]);

  // CSV Export Handler
  const handleExportCSV = (mode: 'summary' | 'detailed') => {
    if (filteredCalls.length === 0) return;

    const escapeCSV = (val: any) => {
      if (val === undefined || val === null) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    let csvContent = '';

    if (mode === 'summary') {
      const headers = [
        'Call ID',
        'Caller Phone',
        'Agent Name / ID',
        'Voice Profile',
        'Start Time',
        'End Time',
        'Duration (Seconds)',
        'Status',
        'Associated Order ID',
        'Input Tokens',
        'Output Tokens',
        'Total Tokens',
        'Transcript Turn Count',
        'Full Transcript Text',
      ];
      csvContent += headers.map(escapeCSV).join(',') + '\n';

      filteredCalls.forEach((call) => {
        const fullTranscript = (call.transcript || [])
          .map((t) => `[${t.speaker || 'UNKNOWN'}]: ${t.text}`)
          .join('\n');

        const row = [
          call.id,
          call.callerId,
          call.agentName || call.agentId || 'AI Receptionist',
          call.voiceName || 'fatima',
          call.startTime ? new Date(call.startTime).toISOString() : '',
          call.endTime ? new Date(call.endTime).toISOString() : '',
          call.durationSeconds ?? '',
          call.status,
          call.orderId || '',
          call.tokenMetrics?.inputTokens ?? 0,
          call.tokenMetrics?.outputTokens ?? 0,
          call.tokenMetrics?.totalTokens ?? 0,
          call.transcript?.length || 0,
          fullTranscript,
        ];
        csvContent += row.map(escapeCSV).join(',') + '\n';
      });
    } else {
      // Detailed turn-by-turn export
      const headers = [
        'Call ID',
        'Caller Phone',
        'Agent Name',
        'Call Start Time',
        'Call Status',
        'Turn Number',
        'Speaker',
        'Turn Timestamp',
        'Dialogue Text',
      ];
      csvContent += headers.map(escapeCSV).join(',') + '\n';

      filteredCalls.forEach((call) => {
        if (!call.transcript || call.transcript.length === 0) {
          const row = [
            call.id,
            call.callerId,
            call.agentName || call.agentId || 'AI Receptionist',
            call.startTime ? new Date(call.startTime).toISOString() : '',
            call.status,
            0,
            'N/A',
            '',
            '(No transcript turns recorded)',
          ];
          csvContent += row.map(escapeCSV).join(',') + '\n';
        } else {
          call.transcript.forEach((turn, idx) => {
            const row = [
              call.id,
              call.callerId,
              call.agentName || call.agentId || 'AI Receptionist',
              call.startTime ? new Date(call.startTime).toISOString() : '',
              call.status,
              idx + 1,
              turn.speaker,
              turn.timestamp ? new Date(turn.timestamp).toISOString() : '',
              turn.text,
            ];
            csvContent += row.map(escapeCSV).join(',') + '\n';
          });
        }
      });
    }

    // Include UTF-8 BOM so Excel renders Urdu script properly
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `call_audit_${mode}_${timestamp}.csv`;
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setShowExportMenu(false);
  };

  return (
    <div className="space-y-6 text-slate-900 animate-fadeIn">
      {/* Header & Export Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 border border-slate-200 rounded-3xl shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wider">
            Call Logs & Historical Transcripts
          </h2>
          <p className="text-xs text-slate-500 font-mono mt-0.5">
            Voice conversations handled by multi-tenant AI receptionists
          </p>
        </div>

        {/* CSV Export Dropdown Button */}
        <div className="relative">
          <div className="flex items-center gap-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold font-mono rounded-2xl p-1 shadow-xs transition-colors">
            <button
              onClick={() => handleExportCSV(exportMode)}
              disabled={filteredCalls.length === 0}
              className="flex items-center gap-2 px-3.5 py-2 hover:bg-indigo-500/30 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title="Export currently filtered call logs as CSV"
            >
              <FileSpreadsheet className="w-4 h-4 text-white" />
              <span>EXPORT CSV ({filteredCalls.length})</span>
            </button>

            <button
              onClick={() => setShowExportMenu(!showExportMenu)}
              disabled={filteredCalls.length === 0}
              className="p-2 hover:bg-indigo-500/40 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed border-l border-indigo-500/40"
              title="Export Options"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Export Mode Dropdown Menu */}
          {showExportMenu && (
            <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-xl p-2 z-50 text-xs font-mono space-y-1">
              <div className="px-3 py-1.5 text-[10px] uppercase tracking-wider text-slate-400 font-bold border-b border-slate-100">
                Select CSV Export Format
              </div>
              <button
                onClick={() => {
                  setExportMode('summary');
                  handleExportCSV('summary');
                }}
                className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors flex items-center justify-between ${
                  exportMode === 'summary' ? 'bg-indigo-50 text-indigo-700 font-bold' : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div>
                  <p className="font-bold">Summary Log CSV</p>
                  <p className="text-[10px] text-slate-500 font-normal">1 row per call log with metadata & full transcript</p>
                </div>
                <Download className="w-3.5 h-3.5 text-indigo-600 shrink-0 ml-2" />
              </button>

              <button
                onClick={() => {
                  setExportMode('detailed');
                  handleExportCSV('detailed');
                }}
                className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors flex items-center justify-between ${
                  exportMode === 'detailed' ? 'bg-indigo-50 text-indigo-700 font-bold' : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div>
                  <p className="font-bold">Turn-by-Turn CSV</p>
                  <p className="text-[10px] text-slate-500 font-normal">1 row per transcript turn for dialogue auditing</p>
                </div>
                <Download className="w-3.5 h-3.5 text-indigo-600 shrink-0 ml-2" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Analytics Metric Quick Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex items-center gap-3 shadow-xs">
          <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600">
            <PhoneCall className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[10px] font-mono text-slate-400 uppercase font-bold tracking-wider">Calls Loaded</p>
            <p className="text-base font-bold text-slate-900 font-mono">
              {filteredCalls.length} <span className="text-xs font-normal text-slate-400">/ {calls.length}</span>
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex items-center gap-3 shadow-xs">
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[10px] font-mono text-slate-400 uppercase font-bold tracking-wider">Completion Rate</p>
            <p className="text-base font-bold text-slate-900 font-mono">{analytics.completionRate}%</p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex items-center gap-3 shadow-xs">
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-100 text-amber-600">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[10px] font-mono text-slate-400 uppercase font-bold tracking-wider">Total Duration</p>
            <p className="text-base font-bold text-slate-900 font-mono">{analytics.totalDurationMins}m</p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex items-center gap-3 shadow-xs">
          <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-100 text-purple-600">
            <BarChart2 className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[10px] font-mono text-slate-400 uppercase font-bold tracking-wider">Total Tokens</p>
            <p className="text-base font-bold text-slate-900 font-mono">{analytics.totalTokens.toLocaleString()}</p>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 border border-slate-200 rounded-2xl shadow-xs">
        {/* Search Input */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search phone, transcript, call ID..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-8 py-2 text-xs font-mono text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Status Filters */}
        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0 font-mono">
          <span className="text-[10px] text-slate-400 uppercase font-bold mr-1 flex items-center gap-1 shrink-0">
            <Filter className="w-3 h-3" /> Status:
          </span>
          {(['ALL', 'COMPLETED', 'ACTIVE', 'DISCONNECTED'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Call Log Cards */}
      {filteredCalls.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center text-slate-500 flex flex-col items-center justify-center shadow-xs">
          <PhoneCall className="w-10 h-10 text-indigo-600 mb-2" />
          <p className="text-sm font-bold text-slate-900 uppercase tracking-wider">No Call Logs Found</p>
          <p className="text-xs text-slate-500 mt-1 max-w-md">
            {searchTerm || statusFilter !== 'ALL'
              ? 'No call logs matched your current search criteria or status filter. Try resetting your search filter.'
              : 'Calls made with the voice receptionist will automatically record full transcripts here.'}
          </p>
          {(searchTerm || statusFilter !== 'ALL') && (
            <button
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('ALL');
              }}
              className="mt-4 px-4 py-2 bg-indigo-50 border border-indigo-200 text-indigo-600 text-xs font-bold font-mono rounded-xl hover:bg-indigo-100 transition-colors"
            >
              Clear Search Filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredCalls.map((call) => (
            <div
              key={call.id}
              className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-4 hover:border-slate-300 transition-all"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 font-mono text-sm font-bold shrink-0">
                    <PhoneCall className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 font-mono">{call.callerId}</h4>
                    <p className="text-xs text-slate-500 font-mono flex items-center gap-2 mt-0.5 flex-wrap">
                      <span>ID: {call.id}</span>
                      <span>•</span>
                      <span>{new Date(call.startTime).toLocaleString()}</span>
                      {call.agentName && (
                        <>
                          <span>•</span>
                          <span className="text-indigo-600 font-semibold">{call.agentName}</span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {call.tokenMetrics && call.tokenMetrics.totalTokens > 0 && (
                    <span className="text-xs font-mono bg-purple-50 border border-purple-200 text-purple-700 px-2.5 py-1 rounded-xl">
                      {call.tokenMetrics.totalTokens} tokens
                    </span>
                  )}
                  {call.durationSeconds !== undefined && call.durationSeconds !== null && (
                    <span className="text-xs font-mono bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-200 text-slate-600 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-indigo-600" />
                      {call.durationSeconds}s
                    </span>
                  )}
                  <span
                    className={`text-[10px] font-mono px-2.5 py-1 rounded-full uppercase font-bold ${
                      call.status === 'COMPLETED'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : call.status === 'ACTIVE'
                        ? 'bg-blue-50 text-blue-700 border border-blue-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    {call.status}
                  </span>
                </div>
              </div>

              {/* Transcript Section */}
              {call.transcript && call.transcript.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
                    Conversation Transcript ({call.transcript.length} turns):
                  </p>
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 max-h-48 overflow-y-auto space-y-2.5 custom-scrollbar">
                    {call.transcript.map((t, idx) => (
                      <div key={idx} className="text-xs flex flex-col gap-1">
                        <span className="font-mono text-slate-500 text-[10px] uppercase font-bold">
                          {t.speaker}:
                        </span>
                        <span className="text-slate-900 dir-rtl font-serif bg-white p-2.5 rounded-xl border border-slate-200 shadow-xs">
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

