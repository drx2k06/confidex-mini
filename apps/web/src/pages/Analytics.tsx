import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  TrendingUp,
  Activity,
  AlertTriangle,
  HardDrive,
  Users,
  Shield,
  Layers,
  Calendar,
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
import { api, type ChartsData, type Overview } from '../lib/api';

export function AnalyticsPage() {
  const [charts, setCharts] = useState<ChartsData | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadData() {
    setLoading(true);
    try {
      const [ch, ov] = await Promise.all([api.charts(), api.overview()]);
      setCharts(ch);
      setOverview(ov);
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const SEV_COLORS: Record<string, string> = {
    LOW: '#22C55E',
    MEDIUM: '#F59E0B',
    HIGH: '#F97316',
    CRITICAL: '#EF4444',
  };

  const DEST_COLORS = ['#22D3EE', '#38BDF8', '#818CF8', '#A78BFA', '#F472B6'];

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      {/* Header */}
      <div className="p-5 rounded-xl border bg-[#111C2E] border-slate-800 flex items-center justify-between">
        <div>
          <h1 className="text-base font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-cyan-400" />
            Security Intelligence & Threat Analytics
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Aggregated metrics on data egress patterns, incident severities, and baseline deviations.
          </p>
        </div>
        <div className="text-xs font-mono-data text-cyan-400 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800">
          <Calendar className="w-3.5 h-3.5" /> 7-Day Window Analysis
        </div>
      </div>

      {/* Row 1: Area Chart & Severity Pie */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-5 rounded-xl border bg-[#111C2E] border-slate-800">
          <h3 className="text-sm font-semibold text-white mb-1">Data Egress Volume vs Incident Generation</h3>
          <p className="text-xs text-slate-400 mb-4">Correlation between total file movements and triggered policy alerts</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts?.events_over_time || []}>
                <defs>
                  <linearGradient id="anaEventGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22D3EE" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#22D3EE" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={{ stroke: '#1E293B' }} tickLine={false} />
                <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#16233B', borderColor: '#1E293B', fontSize: 12, borderRadius: 8 }} />
                <Area type="monotone" dataKey="events" stroke="#22D3EE" strokeWidth={2} fill="url(#anaEventGrad)" name="Events" />
                <Area type="monotone" dataKey="incidents" stroke="#EF4444" strokeWidth={2} fill="#EF4444" fillOpacity={0.1} name="Incidents" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Donut Chart: Threat Distribution */}
        <div className="p-5 rounded-xl border bg-[#111C2E] border-slate-800 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white mb-1">Threat Severity Distribution</h3>
            <p className="text-xs text-slate-400 mb-4">Classified severity proportion</p>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts?.severity_distribution || []}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={4}
                    dataKey="count"
                  >
                    {(charts?.severity_distribution || []).map((entry, index) => (
                      <Cell key={`pie-cell-${index}`} fill={SEV_COLORS[entry.name] || '#22D3EE'} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#16233B', borderColor: '#1E293B', fontSize: 12, borderRadius: 8 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs font-mono-data pt-3 border-t border-slate-800">
            {(charts?.severity_distribution || []).map((s) => (
              <div key={s.name} className="flex items-center justify-between p-1.5 rounded bg-slate-900">
                <span className="text-slate-400">{s.name}:</span>
                <span className="font-bold" style={{ color: SEV_COLORS[s.name] }}>{s.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Vector Bar Chart & Incident Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl border bg-[#111C2E] border-slate-800">
          <h3 className="text-sm font-semibold text-white mb-1">Egress Media Distribution</h3>
          <p className="text-xs text-slate-400 mb-4">Transfer frequency per destination channel</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts?.destination_distribution || []} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                <XAxis dataKey="type" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={{ stroke: '#1E293B' }} tickLine={false} />
                <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#16233B', borderColor: '#1E293B', fontSize: 12, borderRadius: 8 }} />
                <Bar dataKey="count" fill="#22D3EE" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-xl border bg-[#111C2E] border-slate-800">
          <h3 className="text-sm font-semibold text-white mb-1">Incident Lifecycle Triage Status</h3>
          <p className="text-xs text-slate-400 mb-4">Resolution and investigation progress</p>
          <div className="space-y-3 font-mono-data text-xs">
            {(charts?.status_distribution || []).map((st) => (
              <div key={st.status} className="p-2.5 rounded-lg border border-slate-800 bg-slate-900/60 flex items-center justify-between">
                <span className="text-slate-300 font-medium">{st.status}</span>
                <span className="text-cyan-400 font-bold">{st.count} incidents</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
