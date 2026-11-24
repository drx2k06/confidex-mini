import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Search,
  Filter,
  ShieldAlert,
  Clock,
  ArrowRight,
  User,
  Laptop,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { api, type Incident } from '../lib/api';
import { SeverityBadge, StatusPill } from '../components/Severity';

export function IncidentsPage() {
  const navigate = useNavigate();
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  async function loadIncidents() {
    setLoading(true);
    try {
      const data = await api.incidents(statusFilter, severityFilter);
      setIncidents(data);
    } catch (err) {
      console.error('Failed to load incidents:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadIncidents();
    const timer = setInterval(loadIncidents, 6000);
    return () => clearInterval(timer);
  }, [statusFilter, severityFilter]);

  const filtered = incidents.filter((i) => {
    if (search) {
      const q = search.toLowerCase();
      const id = i.incident_id.toLowerCase();
      const title = i.title.toLowerCase();
      const user = i.user?.name?.toLowerCase() || '';
      if (!id.includes(q) && !title.includes(q) && !user.includes(q)) {
        return false;
      }
    }
    return true;
  });

  const openCount = incidents.filter((i) => ['OPEN', 'INVESTIGATING', 'ESCALATED'].includes(i.status)).length;
  const criticalCount = incidents.filter((i) => i.severity === 'CRITICAL').length;
  const resolvedCount = incidents.filter((i) => ['RESOLVED', 'CLOSED'].includes(i.status)).length;

  return (
    <div className="space-y-5">
      {/* Header and Summary Cards */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-white flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            Security Incident Queue
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Triage, investigate, and remediate unauthorized data movement and policy escalation alerts.
          </p>
        </div>

        {/* Quick summary counts */}
        <div className="flex items-center gap-2 font-mono-data text-xs">
          <div className="px-3 py-1.5 rounded-lg border bg-[#111C2E] border-slate-800">
            <span className="text-slate-400">Total: </span>
            <span className="text-white font-bold">{incidents.length}</span>
          </div>
          <div className="px-3 py-1.5 rounded-lg border bg-red-950/30 border-red-900/60">
            <span className="text-red-400">Critical: </span>
            <span className="text-red-300 font-bold">{criticalCount}</span>
          </div>
          <div className="px-3 py-1.5 rounded-lg border bg-amber-950/30 border-amber-900/60">
            <span className="text-amber-400">Active: </span>
            <span className="text-amber-300 font-bold">{openCount}</span>
          </div>
          <div className="px-3 py-1.5 rounded-lg border bg-emerald-950/30 border-emerald-900/60">
            <span className="text-emerald-400">Resolved: </span>
            <span className="text-emerald-300 font-bold">{resolvedCount}</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Controls */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 p-3.5 rounded-xl border bg-[#111C2E] border-slate-800">
        <div className="md:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Filter by Incident ID, Title, or User..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border bg-slate-900/80 text-white placeholder-slate-500 border-slate-800 focus:border-cyan-400 outline-none"
          />
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-1.5 text-xs rounded-lg border bg-slate-900/80 text-slate-200 border-slate-800 focus:border-cyan-400 outline-none font-mono-data"
          >
            <option value="ALL">All Statuses</option>
            <option value="OPEN">OPEN Only</option>
            <option value="INVESTIGATING">INVESTIGATING</option>
            <option value="ESCALATED">ESCALATED</option>
            <option value="RESOLVED">RESOLVED</option>
            <option value="CLOSED">CLOSED</option>
            <option value="FALSE_POSITIVE">FALSE POSITIVE</option>
          </select>
        </div>

        <div>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="w-full px-3 py-1.5 text-xs rounded-lg border bg-slate-900/80 text-slate-200 border-slate-800 focus:border-cyan-400 outline-none font-mono-data"
          >
            <option value="ALL">All Severities</option>
            <option value="CRITICAL">CRITICAL (75-100)</option>
            <option value="HIGH">HIGH (50-74)</option>
            <option value="MEDIUM">MEDIUM (25-49)</option>
            <option value="LOW">LOW (0-24)</option>
          </select>
        </div>
      </div>

      {/* Incidents Table */}
      <div className="rounded-xl border border-slate-800 bg-[#111C2E] overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/60 font-mono-data text-slate-400">
                <th className="py-3 px-4 font-normal">Incident ID</th>
                <th className="py-3 px-4 font-normal">Severity</th>
                <th className="py-3 px-4 font-normal">Title & Description</th>
                <th className="py-3 px-4 font-normal">Subject User</th>
                <th className="py-3 px-4 font-normal">Target Destination</th>
                <th className="py-3 px-4 font-normal">Assigned Analyst</th>
                <th className="py-3 px-4 font-normal">Status</th>
                <th className="py-3 px-4 font-normal">Timestamp</th>
                <th className="py-3 px-4 font-normal text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-xs text-slate-500 font-mono-data">
                    No security incidents match the current criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((inc) => (
                  <tr
                    key={inc.id}
                    onClick={() => navigate(`/incidents/${inc.id}`)}
                    className="hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-mono-data text-cyan-400 font-semibold whitespace-nowrap">
                      {inc.incident_id}
                    </td>
                    <td className="py-3 px-4">
                      <SeverityBadge severity={inc.severity} score={inc.risk_score} size="sm" />
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-semibold text-white truncate hover:text-cyan-400 transition-colors">
                        {inc.title}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">{inc.description}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-200 font-medium">{inc.user?.name || '—'}</div>
                      <div className="text-[10px] text-slate-500">{inc.user?.department || '—'}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-300">{inc.destination?.name || '—'}</div>
                      <div className="text-[10px] text-slate-500 font-mono-data">{inc.destination?.type || '—'}</div>
                    </td>
                    <td className="py-3 px-4 font-mono-data text-slate-300">
                      {inc.assigned_to || (
                        <span className="text-slate-500 italic">Unassigned</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <StatusPill status={inc.status} />
                    </td>
                    <td className="py-3 px-4 font-mono-data text-slate-400 whitespace-nowrap">
                      {new Date(inc.created_at).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/incidents/${inc.id}`);
                        }}
                        className="px-2.5 py-1 rounded text-[11px] font-mono-data text-cyan-300 bg-cyan-950/60 border border-cyan-800 hover:bg-cyan-900/60 transition-colors inline-flex items-center gap-1"
                      >
                        Investigate <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
