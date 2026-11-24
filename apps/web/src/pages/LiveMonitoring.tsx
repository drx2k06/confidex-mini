import React, { useState, useEffect } from 'react';
import {
  Radio,
  Search,
  Filter,
  RefreshCw,
  Play,
  Pause,
  X,
  FileText,
  User,
  Laptop,
  HardDrive,
  Clock,
  Layers,
  Shield,
  Activity,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import { api, type SecurityEvent } from '../lib/api';
import { useSecurityFeed, type FeedMessage } from '../hooks/useSecurityFeed';
import { SeverityBadge } from '../components/Severity';

export function LiveMonitoringPage() {
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<SecurityEvent | null>(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [destinationFilter, setDestinationFilter] = useState('ALL');

  // WebSocket real-time incoming events
  const { connected } = useSecurityFeed((msg: FeedMessage) => {
    if (!isPaused && msg.type === 'security_event' && msg.event) {
      setEvents((prev) => [
        {
          ...msg.event,
          risk: msg.risk,
          risk_score: msg.risk?.score,
          severity: msg.risk?.severity,
          isNew: true,
        },
        ...prev.slice(0, 99),
      ]);
    }
  });

  async function fetchEvents() {
    setLoading(true);
    try {
      const data = await api.events(100);
      setEvents(data);
    } catch (err) {
      console.error('Failed to fetch events:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchEvents();
  }, []);

  // Filter logic
  const filteredEvents = events.filter((e) => {
    if (severityFilter !== 'ALL' && e.severity !== severityFilter) {
      return false;
    }
    if (destinationFilter !== 'ALL' && e.destination?.type !== destinationFilter) {
      return false;
    }
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const u = e.user?.name?.toLowerCase() || '';
      const f = e.file?.name?.toLowerCase() || '';
      const d = e.destination?.name?.toLowerCase() || '';
      const id = e.event_id?.toLowerCase() || '';
      if (!u.includes(q) && !f.includes(q) && !d.includes(q) && !id.includes(q)) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Header controls & filters */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-4 rounded-xl border bg-[#111C2E] border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-bold text-white">Real-Time Data Movement Feed</h1>
            <span
              className={`h-2 w-2 rounded-full ${
                connected ? 'bg-emerald-400 shadow-[0_0_8px_#22c55e]' : 'bg-red-400 animate-pulse'
              }`}
            />
            <span className="text-[11px] font-mono-data text-slate-400">
              {connected ? 'CONNECTED TO OS TELEMETRY BUS' : 'WS OFFLINE'}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Streaming endpoint data transfer events enriched with user baseline, file confidentiality, and egress destination context.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setIsPaused(!isPaused)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono-data font-semibold border transition-all ${
              isPaused
                ? 'bg-amber-950/40 text-amber-300 border-amber-800'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
            }`}
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{isPaused ? 'Resume Stream' : 'Pause Stream'}</span>
          </button>

          <button
            onClick={fetchEvents}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono-data bg-slate-900 text-slate-300 border border-slate-700 hover:border-slate-500 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by event, file, user, destination..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border bg-[#111C2E] text-white placeholder-slate-500 border-slate-800 focus:border-cyan-400 outline-none"
          />
        </div>

        {/* Severity Filter */}
        <div>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg border bg-[#111C2E] text-slate-200 border-slate-800 focus:border-cyan-400 outline-none font-mono-data"
          >
            <option value="ALL">All Threat Severities</option>
            <option value="LOW">LOW Severity</option>
            <option value="MEDIUM">MEDIUM Severity</option>
            <option value="HIGH">HIGH Severity</option>
            <option value="CRITICAL">CRITICAL Severity</option>
          </select>
        </div>

        {/* Destination Vector Filter */}
        <div>
          <select
            value={destinationFilter}
            onChange={(e) => setDestinationFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg border bg-[#111C2E] text-slate-200 border-slate-800 focus:border-cyan-400 outline-none font-mono-data"
          >
            <option value="ALL">All Egress Destinations</option>
            <option value="USB">USB Removable Media</option>
            <option value="CLOUD">Cloud Storage</option>
            <option value="NETWORK">Corporate Network</option>
            <option value="EXTERNAL">External Devices</option>
          </select>
        </div>

        <div className="text-right text-xs font-mono-data text-slate-400 self-center hidden md:block">
          Displaying <span className="text-cyan-400 font-bold">{filteredEvents.length}</span> events
        </div>
      </div>

      {/* Main Table Container */}
      <div className="rounded-xl border border-slate-800 bg-[#111C2E] overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/60 font-mono-data text-slate-400">
                <th className="py-3 px-4 font-normal">Timestamp</th>
                <th className="py-3 px-4 font-normal">Event ID</th>
                <th className="py-3 px-4 font-normal">User & Dept</th>
                <th className="py-3 px-4 font-normal">File / Asset</th>
                <th className="py-3 px-4 font-normal">Classification</th>
                <th className="py-3 px-4 font-normal">Destination</th>
                <th className="py-3 px-4 font-normal">Process</th>
                <th className="py-3 px-4 font-normal text-right">Risk Score</th>
                <th className="py-3 px-4 font-normal text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-xs text-slate-500 font-mono-data">
                    No matching security events found. Try resetting filters or triggering a simulation scenario.
                  </td>
                </tr>
              ) : (
                filteredEvents.map((evt) => {
                  const isNew = (evt as any).isNew;
                  return (
                    <tr
                      key={evt.id}
                      onClick={() => setSelectedEvent(evt)}
                      className={`hover:bg-slate-800/40 cursor-pointer transition-colors ${
                        isNew ? 'bg-cyan-950/30' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-mono-data text-slate-400 whitespace-nowrap">
                        {new Date(evt.timestamp).toLocaleTimeString()}
                      </td>
                      <td className="py-3 px-4 font-mono-data text-cyan-400 font-medium">
                        {evt.event_id}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-white">{evt.user?.name || 'Agent User'}</div>
                        <div className="text-[10px] text-slate-400">{evt.user?.department || 'Operations'}</div>
                      </td>
                      <td className="py-3 px-4 max-w-[180px] truncate">
                        <span className="font-mono-data text-slate-200">
                          {evt.file?.name || `${evt.file_count} files transferred`}
                        </span>
                        <div className="text-[10px] text-slate-500">
                          {(evt.bytes_transferred / (1024 * 1024)).toFixed(2)} MB · {evt.file_count} file(s)
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono-data font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                          {evt.file?.classification || 'INTERNAL'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-300 font-medium">{evt.destination?.name || 'Local'}</div>
                        <div className="text-[10px] text-slate-500 font-mono-data">{evt.destination?.type || 'LOCAL'}</div>
                      </td>
                      <td className="py-3 px-4 font-mono-data text-slate-400">
                        {evt.process_name || 'explorer.exe'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <SeverityBadge severity={evt.severity || 'LOW'} score={evt.risk_score} size="sm" />
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedEvent(evt);
                          }}
                          className="px-2 py-1 rounded text-[10px] font-mono-data text-cyan-400 bg-cyan-950/40 border border-cyan-800/80 hover:bg-cyan-900/60 transition-colors"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slide-out Event Detail Drawer */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
          <div
            className="w-full max-w-xl h-full border-l p-6 overflow-y-auto space-y-5 shadow-2xl"
            style={{ background: '#0C1422', borderColor: '#1E293B' }}
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Radio className="w-5 h-5 text-cyan-400" />
                <div>
                  <h2 className="text-sm font-bold text-white font-mono-data">Event Telemetry Details</h2>
                  <p className="text-xs text-slate-400">{selectedEvent.event_id}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedEvent(null)}
                className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Risk Assessment Score Banner */}
            <div className="p-4 rounded-xl border bg-slate-900/80 border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-[11px] uppercase tracking-wider font-mono-data text-slate-400">
                  Calculated Risk Score
                </span>
                <div className="text-2xl font-bold font-mono-data text-cyan-300 mt-0.5">
                  {selectedEvent.risk_score ?? 10}
                  <span className="text-sm text-slate-500 font-normal"> / 100</span>
                </div>
              </div>
              <SeverityBadge severity={selectedEvent.severity || 'LOW'} size="md" />
            </div>

            {/* 4 Context Quadrants */}
            <div className="grid grid-cols-2 gap-3">
              {/* User Context */}
              <div className="p-3.5 rounded-lg border border-slate-800 bg-[#111C2E] space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-cyan-400 font-semibold mb-2">
                  <User className="w-3.5 h-3.5" /> User Context
                </div>
                <div className="text-xs font-semibold text-white">{selectedEvent.user?.name || 'Agent User'}</div>
                <div className="text-[11px] text-slate-400">{selectedEvent.user?.department || 'Operations'}</div>
                <div className="text-[11px] font-mono-data text-slate-500">
                  Role: {selectedEvent.user?.role || 'EMPLOYEE'}
                </div>
              </div>

              {/* Endpoint Device Context */}
              <div className="p-3.5 rounded-lg border border-slate-800 bg-[#111C2E] space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-cyan-400 font-semibold mb-2">
                  <Laptop className="w-3.5 h-3.5" /> Device Context
                </div>
                <div className="text-xs font-semibold text-white">{selectedEvent.device?.hostname || 'CORP-HOST'}</div>
                <div className="text-[11px] text-slate-400 font-mono-data">{selectedEvent.device?.ip_address || '10.0.0.1'}</div>
                <div className="text-[11px] font-mono-data text-emerald-400">
                  Status: {selectedEvent.device?.trust_status || 'APPROVED'}
                </div>
              </div>

              {/* File Context */}
              <div className="p-3.5 rounded-lg border border-slate-800 bg-[#111C2E] space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-cyan-400 font-semibold mb-2">
                  <FileText className="w-3.5 h-3.5" /> File Context
                </div>
                <div className="text-xs font-semibold text-white truncate">{selectedEvent.file?.name || 'Batch Transfer'}</div>
                <div className="text-[11px] font-mono-data text-amber-400">
                  {selectedEvent.file?.classification || 'INTERNAL'}
                </div>
                <div className="text-[11px] text-slate-400">
                  {selectedEvent.file_count} files ({(selectedEvent.bytes_transferred / 1024).toFixed(1)} KB)
                </div>
              </div>

              {/* Destination Context */}
              <div className="p-3.5 rounded-lg border border-slate-800 bg-[#111C2E] space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-cyan-400 font-semibold mb-2">
                  <HardDrive className="w-3.5 h-3.5" /> Destination Egress
                </div>
                <div className="text-xs font-semibold text-white">{selectedEvent.destination?.name || 'Local'}</div>
                <div className="text-[11px] font-mono-data text-slate-400">
                  Vector: {selectedEvent.destination?.type || 'NETWORK'}
                </div>
                <div className="text-[11px] font-mono-data text-orange-400">
                  Trust: {selectedEvent.destination?.trust_level || 'UNKNOWN'}
                </div>
              </div>
            </div>

            {/* Explainable Contributing Factors */}
            <div className="p-4 rounded-xl border border-slate-800 bg-[#111C2E] space-y-2.5">
              <h3 className="text-xs font-semibold text-white uppercase tracking-wider font-mono-data">
                Explainable Risk Reasons
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-300">
                {selectedEvent.risk?.reason?.length ? (
                  selectedEvent.risk.reason.map((r, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-cyan-400 mt-1">•</span>
                      <span>{r}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-slate-500">Standard telemetry within low-risk policy threshold.</li>
                )}
              </ul>
            </div>

            {/* Raw JSON Meta */}
            <div className="p-4 rounded-xl border border-slate-800 bg-[#111C2E] space-y-2">
              <h3 className="text-xs font-semibold text-white uppercase tracking-wider font-mono-data">
                Raw Event Telemetry
              </h3>
              <pre className="p-3 rounded bg-slate-950 text-[11px] font-mono-data text-cyan-400 overflow-x-auto max-h-48 border border-slate-800">
                {JSON.stringify(selectedEvent, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
