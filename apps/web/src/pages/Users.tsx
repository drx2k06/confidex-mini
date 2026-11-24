import React, { useState, useEffect } from 'react';
import {
  Users,
  Search,
  Shield,
  Activity,
  AlertTriangle,
  Clock,
  ArrowRight,
  X,
  FileText,
  Laptop,
} from 'lucide-react';
import { api, type UserRow, type UserDetail } from '../lib/api';
import { SeverityBadge } from '../components/Severity';

export function UsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserDetail | null>(null);

  async function loadUsers() {
    setLoading(true);
    try {
      const data = await api.users();
      setUsers(data);
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function handleInspectUser(userId: string) {
    try {
      const detail = await api.user(userId);
      setSelectedUser(detail);
    } catch (err) {
      console.error('Failed to inspect user:', err);
    }
  }

  const filtered = users.filter((u) => {
    if (search) {
      const q = search.toLowerCase();
      return (
        u.name.toLowerCase().includes(q) ||
        u.department.toLowerCase().includes(q) ||
        u.employee_id.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-xl border bg-[#111C2E] border-slate-800">
        <div>
          <h1 className="text-base font-bold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-cyan-400" />
            User Risk Profiling & Behavioral Baseline
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Historical activity levels, risk tiers, and transfer telemetry across enterprise personnel.
          </p>
        </div>

        <div className="w-full sm:w-64 relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search employee, dept, ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border bg-slate-900 text-white placeholder-slate-500 border-slate-800 focus:border-cyan-400 outline-none"
          />
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-xl border border-slate-800 bg-[#111C2E] overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/60 font-mono-data text-slate-400">
                <th className="py-3 px-4 font-normal">Employee ID</th>
                <th className="py-3 px-4 font-normal">Full Name</th>
                <th className="py-3 px-4 font-normal">Department & Role</th>
                <th className="py-3 px-4 font-normal">Email Address</th>
                <th className="py-3 px-4 font-normal text-center">Incidents</th>
                <th className="py-3 px-4 font-normal text-center">Transfers</th>
                <th className="py-3 px-4 font-normal">Risk Tier</th>
                <th className="py-3 px-4 font-normal text-right">Activity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filtered.map((u) => (
                <tr
                  key={u.id}
                  onClick={() => handleInspectUser(u.id)}
                  className="hover:bg-slate-800/30 cursor-pointer transition-colors"
                >
                  <td className="py-3 px-4 font-mono-data text-cyan-400 font-semibold">{u.employee_id}</td>
                  <td className="py-3 px-4 font-semibold text-white">{u.name}</td>
                  <td className="py-3 px-4">
                    <div className="text-slate-300 font-medium">{u.department}</div>
                    <div className="text-[10px] text-slate-500">{u.job_title || u.role}</div>
                  </td>
                  <td className="py-3 px-4 font-mono-data text-slate-400">{u.email}</td>
                  <td className="py-3 px-4 text-center font-mono-data">
                    <span
                      className={`font-bold ${
                        (u.incidents ?? 0) > 0 ? 'text-red-400' : 'text-slate-500'
                      }`}
                    >
                      {u.incidents ?? 0}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center font-mono-data text-slate-300 font-semibold">
                    {u.transfers ?? 0}
                  </td>
                  <td className="py-3 px-4">
                    <SeverityBadge severity={u.risk_level || 'LOW'} size="sm" />
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleInspectUser(u.id);
                      }}
                      className="px-2.5 py-1 rounded text-[11px] font-mono-data text-cyan-400 bg-cyan-950/40 border border-cyan-800 hover:bg-cyan-900/60 transition-colors"
                    >
                      Inspect Profile
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Detail Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="max-w-2xl w-full rounded-xl border p-6 bg-[#0C1422] border-slate-800 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-cyan-950 border border-cyan-800 flex items-center justify-center font-bold text-sm text-cyan-400 font-mono-data">
                  {selectedUser.name.charAt(0)}
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">{selectedUser.name}</h2>
                  <p className="text-xs text-slate-400 font-mono-data">
                    {selectedUser.employee_id} · {selectedUser.department} · {selectedUser.job_title}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedUser(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 font-mono-data text-xs text-center">
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-slate-500 block">Total Transfers</span>
                <span className="text-lg font-bold text-white">{selectedUser.total_transfers}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-slate-500 block">Recorded Incidents</span>
                <span className="text-lg font-bold text-red-400">{selectedUser.total_incidents}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-slate-500 block">Baseline Risk</span>
                <span className="text-lg font-bold text-cyan-400">{selectedUser.risk_level}</span>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase font-mono-data text-slate-400 mb-2">
                Recent Telemetry History
              </h3>
              <div className="max-h-56 overflow-y-auto divide-y divide-slate-800 border border-slate-800 rounded-lg">
                {selectedUser.recent_events.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500 text-center font-mono-data">
                    No recent data transfers captured for this user.
                  </p>
                ) : (
                  selectedUser.recent_events.map((e) => (
                    <div key={e.id} className="p-3 flex items-center justify-between text-xs hover:bg-slate-900/50">
                      <div>
                        <div className="font-semibold text-white font-mono-data">{e.event_id}</div>
                        <div className="text-[11px] text-slate-400">
                          {e.event_type} · {e.file_count} file(s)
                        </div>
                      </div>
                      <div className="text-right font-mono-data">
                        <div className="text-slate-400 text-[11px]">
                          {new Date(e.timestamp).toLocaleTimeString()}
                        </div>
                        <SeverityBadge severity={e.severity || 'LOW'} size="sm" />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedUser(null)}
                className="px-4 py-1.5 rounded-lg text-xs font-mono-data bg-slate-800 text-slate-300 hover:text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
