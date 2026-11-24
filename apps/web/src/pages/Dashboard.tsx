import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ShieldAlert,
  Users,
  FileCheck,
  TrendingUp,
  Clock,
  ArrowUpRight,
  Shield,
  Layers,
  Sparkles,
  ExternalLink,
  ChevronRight,
  AlertCircle,
  FileText,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  ResponsiveContainer,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { api, type Overview, type ChartsData, type Incident, type SecurityEvent } from '../lib/api';
import { SeverityBadge, StatusPill } from '../components/Severity';

export function DashboardPage() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [charts, setCharts] = useState<ChartsData | null>(null);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadDashboard() {
    try {
      const [ov, ch, inc, ev] = await Promise.all([
        api.overview(),
        api.charts(),
        api.incidents(),
        api.events(8),
      ]);
      setOverview(ov);
      setCharts(ch);
      setIncidents(inc.slice(0, 6));
      setEvents(ev);
    } catch (err) {
      console.error('Dashboard load failed:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
    const interval = setInterval(loadDashboard, 6000);
    return () => clearInterval(interval);
  }, []);

  const SEV_COLORS: Record<string, string> = {
    LOW: '#22C55E',
    MEDIUM: '#F59E0B',
    HIGH: '#F97316',
    CRITICAL: '#EF4444',
  };

  const DEST_COLORS = ['#22D3EE', '#38BDF8', '#818CF8', '#A78BFA', '#F472B6'];

  return (
    <div className="space-y-6">
      {/* Top Banner: Academic Prototype & Threat Posture Summary */}
      <div className="rounded-xl border p-4 bg-slate-900/40 border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-cyan-950/60 border border-cyan-800 text-cyan-400">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-white">Security Posture Intelligence</h2>
              <span className="text-[10px] px-2 py-0.5 rounded font-mono-data font-bold bg-cyan-950 text-cyan-400 border border-cyan-800">
                ACTIVE
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              CONFIDEX is actively analyzing data movement events with contextual heuristics, baseline anomaly detection, and explainable risk scores.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/simulation"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 hover:bg-cyan-500/30 transition-all font-mono-data"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Launch Simulation Scenarios</span>
          </Link>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {/* KPI 1 */}
        <div className="rounded-xl border p-4 bg-[#111C2E] border-slate-800/80 hover:border-slate-700 transition-all shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-medium uppercase font-mono-data">Total Events</span>
            <Activity className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold font-mono-data text-white">
            {overview?.total_events ?? '—'}
          </div>
          <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-500 font-mono-data">
            <span>Live monitored egress</span>
          </div>
        </div>

        {/* KPI 2 */}
        <div className="rounded-xl border p-4 bg-[#111C2E] border-slate-800/80 hover:border-slate-700 transition-all shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-medium uppercase font-mono-data">Active Incidents</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono-data text-amber-400">
            {overview?.active_incidents ?? '—'}
          </div>
          <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-500 font-mono-data">
            <span>Requiring analyst review</span>
          </div>
        </div>

        {/* KPI 3 */}
        <div className="rounded-xl border p-4 bg-[#111C2E] border-slate-800/80 hover:border-slate-700 transition-all shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-medium uppercase font-mono-data">Critical Threats</span>
            <ShieldAlert className="w-4 h-4 text-red-400" />
          </div>
          <div className="text-2xl font-bold font-mono-data text-red-400">
            {overview?.critical_incidents ?? '—'}
          </div>
          <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-500 font-mono-data">
            <span>Score ≥ 75 / Exfiltration</span>
          </div>
        </div>

        {/* KPI 4 */}
        <div className="rounded-xl border p-4 bg-[#111C2E] border-slate-800/80 hover:border-slate-700 transition-all shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-medium uppercase font-mono-data">High-Risk Users</span>
            <Users className="w-4 h-4 text-orange-400" />
          </div>
          <div className="text-2xl font-bold font-mono-data text-orange-400">
            {overview?.high_risk_users ?? '—'}
          </div>
          <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-500 font-mono-data">
            <span>Elevated risk profile</span>
          </div>
        </div>

        {/* KPI 5 */}
        <div className="rounded-xl border p-4 bg-[#111C2E] border-slate-800/80 hover:border-slate-700 transition-all shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-medium uppercase font-mono-data">Monitored Files</span>
            <FileCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono-data text-emerald-400">
            {overview?.protected_files ?? '—'}
          </div>
          <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-500 font-mono-data">
            <span>Classified data assets</span>
          </div>
        </div>

        {/* KPI 6 */}
        <div className="rounded-xl border p-4 bg-[#111C2E] border-slate-800/80 hover:border-slate-700 transition-all shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-medium uppercase font-mono-data">Avg Risk Score</span>
            <TrendingUp className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold font-mono-data text-cyan-300">
            {overview?.average_risk_score ?? '—'}
            <span className="text-xs text-slate-500 font-normal"> /100</span>
          </div>
          <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-500 font-mono-data">
            <span>Deterministic 0-100</span>
          </div>
        </div>
      </div>

      {/* Main Visualizations Row 1: Events Timeline & Threat Severity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Events Over Time (Area Chart) */}
        <div className="lg:col-span-2 rounded-xl border p-5 bg-[#111C2E] border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Security Events Trend (7-Day Distribution)</h3>
              <p className="text-xs text-slate-400">Chronological telemetry volume and correlation with incidents</p>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono-data">
              <span className="flex items-center gap-1.5 text-cyan-400">
                <span className="h-2 w-2 rounded-full bg-cyan-400" /> Transfers
              </span>
              <span className="flex items-center gap-1.5 text-red-400">
                <span className="h-2 w-2 rounded-full bg-red-400" /> Incidents
              </span>
            </div>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts?.events_over_time || []} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="eventGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22D3EE" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#22D3EE" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="incidentGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#EF4444" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#EF4444" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={{ stroke: '#1E293B' }} tickLine={false} />
                <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#16233B',
                    borderColor: '#1E293B',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                  }}
                />
                <Area type="monotone" dataKey="events" stroke="#22D3EE" strokeWidth={2} fillOpacity={1} fill="url(#eventGradient)" />
                <Area type="monotone" dataKey="incidents" stroke="#EF4444" strokeWidth={2} fillOpacity={1} fill="url(#incidentGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Threat Severity Distribution (Bar/Donut) */}
        <div className="rounded-xl border p-5 bg-[#111C2E] border-slate-800 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">Threat Severity Breakdown</h3>
            <p className="text-xs text-slate-400">Classified incidents according to normalized risk bands</p>
          </div>

          <div className="h-48 my-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts?.severity_distribution || []} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={{ stroke: '#1E293B' }} tickLine={false} />
                <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#16233B',
                    borderColor: '#1E293B',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {(charts?.severity_distribution || []).map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={SEV_COLORS[entry.name] || '#22D3EE'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-800 text-center font-mono-data text-xs">
            {(charts?.severity_distribution || []).map((s) => (
              <div key={s.name}>
                <div className="text-[10px] text-slate-500">{s.name}</div>
                <div className="font-bold" style={{ color: SEV_COLORS[s.name] }}>
                  {s.count}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Visualizations Row 2: Top Risky Users & Destinations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Top Risky Users */}
        <div className="rounded-xl border p-5 bg-[#111C2E] border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Top Risky Users Profile</h3>
              <p className="text-xs text-slate-400">Personnel associated with multiple security triggers</p>
            </div>
            <Link to="/users" className="text-xs text-cyan-400 hover:underline flex items-center gap-1 font-mono-data">
              View All <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="space-y-3">
            {(charts?.top_risky_users || []).map((u, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-3 rounded-lg border border-slate-800/80 bg-slate-900/40 hover:bg-slate-900/80 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-xs text-cyan-400 font-mono-data">
                    {u.name.charAt(0)}
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-white">{u.name}</div>
                    <div className="text-[11px] text-slate-400">{u.department}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3 font-mono-data text-xs">
                  <div className="text-right">
                    <span className="text-slate-400">Transfers: </span>
                    <span className="text-white font-semibold">{u.transfers}</span>
                  </div>
                  <SeverityBadge severity={u.risk_level || 'LOW'} size="sm" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Data Movement by Destination */}
        <div className="rounded-xl border p-5 bg-[#111C2E] border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Data Movement by Egress Vector</h3>
              <p className="text-xs text-slate-400">Destinations targeted during observed transfer attempts</p>
            </div>
            <Link to="/assets" className="text-xs text-cyan-400 hover:underline flex items-center gap-1 font-mono-data">
              Inventory <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="space-y-3">
            {(charts?.destination_distribution || []).map((d, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex justify-between text-xs font-mono-data">
                  <span className="text-slate-300 font-medium">{d.type} Vector</span>
                  <span className="text-cyan-400">{d.count} transfers</span>
                </div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, (d.count / (overview?.total_events || 1)) * 100)}%`,
                      backgroundColor: DEST_COLORS[idx % DEST_COLORS.length],
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: Live Incident & Recent Events Split Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent Critical & High Incidents */}
        <div className="rounded-xl border p-5 bg-[#111C2E] border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Active Security Incidents</h3>
              <p className="text-xs text-slate-400">High & critical policy breaches awaiting investigation</p>
            </div>
            <Link to="/incidents" className="text-xs text-cyan-400 hover:underline flex items-center gap-1 font-mono-data">
              SOC Queue ({incidents.length}) <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="space-y-2.5">
            {incidents.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-lg">
                No open incidents. Run a simulation attack to generate telemetry.
              </div>
            ) : (
              incidents.map((inc) => (
                <div
                  key={inc.id}
                  onClick={() => navigate(`/incidents/${inc.id}`)}
                  className="p-3 rounded-lg border border-slate-800/80 bg-slate-900/40 hover:bg-slate-800/60 hover:border-slate-700 cursor-pointer transition-all flex items-center justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-white hover:text-cyan-400 transition-colors">
                        {inc.title}
                      </span>
                      <StatusPill status={inc.status} />
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center gap-2 font-mono-data">
                      <span>{inc.incident_id}</span>
                      <span>•</span>
                      <span>{inc.assigned_to || 'Unassigned'}</span>
                      <span>•</span>
                      <span>{new Date(inc.created_at).toLocaleTimeString()}</span>
                    </div>
                  </div>
                  <SeverityBadge severity={inc.severity} score={inc.risk_score} size="sm" />
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Security Telemetry Events */}
        <div className="rounded-xl border p-5 bg-[#111C2E] border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Live Event Stream (Latest 8)</h3>
              <p className="text-xs text-slate-400">Incoming data movement audit log</p>
            </div>
            <Link to="/live-monitoring" className="text-xs text-cyan-400 hover:underline flex items-center gap-1 font-mono-data">
              Live Feed <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-500 font-mono-data text-left">
                  <th className="pb-2 font-normal">Timestamp</th>
                  <th className="pb-2 font-normal">Event Type</th>
                  <th className="pb-2 font-normal">User</th>
                  <th className="pb-2 font-normal">Files</th>
                  <th className="pb-2 font-normal text-right">Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {events.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-2.5 font-mono-data text-slate-400">
                      {new Date(e.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2.5 font-medium text-white">{e.event_type}</td>
                    <td className="py-2.5 text-slate-300">{e.user?.name || 'Agent'}</td>
                    <td className="py-2.5 font-mono-data text-slate-400">{e.file_count}</td>
                    <td className="py-2.5 text-right">
                      <SeverityBadge severity={e.severity || 'LOW'} size="sm" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
