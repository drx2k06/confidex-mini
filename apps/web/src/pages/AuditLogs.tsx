import React, { useState, useEffect } from 'react';
import {
  ClipboardList,
  Search,
  RefreshCw,
  Shield,
  User,
  Clock,
  Code,
  X,
} from 'lucide-react';
import { api, type AuditLog } from '../lib/api';

export function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  async function loadLogs() {
    setLoading(true);
    try {
      const data = await api.auditLogs(150);
      setLogs(data);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLogs();
  }, []);

  const filtered = logs.filter((l) => {
    if (actionFilter !== 'ALL' && l.action !== actionFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      const a = l.action.toLowerCase();
      const act = l.actor_name?.toLowerCase() || '';
      const rId = l.resource_id?.toLowerCase() || '';
      return a.includes(q) || act.includes(q) || rId.includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-xl border bg-[#111C2E] border-slate-800">
        <div>
          <h1 className="text-base font-bold text-white flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-cyan-400" />
            Immutable SOC Security Audit Trail
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Tamper-evident system log tracking authentication, policy mutations, and incident investigations.
          </p>
        </div>

        <button
          onClick={loadLogs}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono-data bg-slate-900 text-slate-300 border border-slate-700 hover:border-slate-500 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Audit</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search action, actor, resource ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border bg-[#111C2E] text-white placeholder-slate-500 border-slate-800 focus:border-cyan-400 outline-none"
          />
        </div>

        <div>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg border bg-[#111C2E] text-slate-200 border-slate-800 focus:border-cyan-400 outline-none font-mono-data"
          >
            <option value="ALL">All Recorded Actions</option>
            <option value="USER_LOGIN">USER LOGIN</option>
            <option value="USER_LOGOUT">USER LOGOUT</option>
            <option value="POLICY_CREATED">POLICY CREATED</option>
            <option value="POLICY_UPDATED">POLICY UPDATED</option>
            <option value="POLICY_DELETED">POLICY DELETED</option>
            <option value="INCIDENT_CREATED">INCIDENT CREATED</option>
            <option value="INCIDENT_UPDATED">INCIDENT UPDATED</option>
            <option value="INCIDENT_NOTE_ADDED">INCIDENT NOTE ADDED</option>
            <option value="SIMULATION_RUN">SIMULATION RUN</option>
          </select>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="rounded-xl border border-slate-800 bg-[#111C2E] overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/60 font-mono-data text-slate-400">
                <th className="py-3 px-4 font-normal">Timestamp (UTC)</th>
                <th className="py-3 px-4 font-normal">Actor</th>
                <th className="py-3 px-4 font-normal">Security Action</th>
                <th className="py-3 px-4 font-normal">Target Resource</th>
                <th className="py-3 px-4 font-normal">Resource ID</th>
                <th className="py-3 px-4 font-normal text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono-data">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    No matching audit records found.
                  </td>
                </tr>
              ) : (
                filtered.map((log) => (
                  <tr
                    key={log.id}
                    onClick={() => setSelectedLog(log)}
                    className="hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-sans font-semibold text-white">
                      {log.actor_name || log.actor_id || 'System'}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-900 text-cyan-400 border border-slate-800">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-300">{log.resource_type || '—'}</td>
                    <td className="py-3 px-4 text-slate-400 truncate max-w-[120px]">
                      {log.resource_id || '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedLog(log);
                        }}
                        className="px-2 py-1 rounded text-[10px] text-cyan-400 bg-cyan-950/40 border border-cyan-800/80 hover:bg-cyan-900/60 transition-colors"
                      >
                        Inspect Payload
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slide-out Payload Drawer */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm p-4">
          <div className="max-w-md w-full h-full rounded-xl border p-6 bg-[#0C1422] border-slate-800 space-y-4 shadow-2xl overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Code className="w-5 h-5 text-cyan-400" />
                <h2 className="text-sm font-bold text-white font-mono-data">Audit Payload Inspection</h2>
              </div>
              <button onClick={() => setSelectedLog(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-xs font-mono-data">
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
                <div className="text-slate-400">Action: <span className="text-cyan-400 font-bold">{selectedLog.action}</span></div>
                <div className="text-slate-400">Actor: <span className="text-white">{selectedLog.actor_name || selectedLog.actor_id || 'System'}</span></div>
                <div className="text-slate-400">Resource: <span className="text-white">{selectedLog.resource_type} / {selectedLog.resource_id}</span></div>
                <div className="text-slate-400">Timestamp: <span className="text-slate-300">{new Date(selectedLog.timestamp).toISOString()}</span></div>
              </div>

              <div>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 block mb-1">
                  Metadata State Diff
                </span>
                <pre className="p-3 rounded-lg bg-slate-950 text-cyan-300 border border-slate-800 overflow-x-auto text-[11px]">
                  {JSON.stringify(selectedLog.metadata, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
