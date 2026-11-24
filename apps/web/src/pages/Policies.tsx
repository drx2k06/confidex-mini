import React, { useState, useEffect } from 'react';
import {
  Sliders,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Shield,
  Layers,
  X,
} from 'lucide-react';
import { api, type Policy } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { SeverityBadge } from '../components/Severity';

export function PoliciesPage() {
  const { hasRole, user } = useAuth();
  const isAdmin = hasRole(['ADMIN']);

  const [policies, setPolicies] = useState<Policy[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Form state for creating policy
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [fileCls, setFileCls] = useState<string>('');
  const [destType, setDestType] = useState<string>('');
  const [destTrust, setDestTrust] = useState<string>('');
  const [deviceTrust, setDeviceTrust] = useState<string>('');
  const [maxVolume, setMaxVolume] = useState<number | ''>('');
  const [action, setAction] = useState<'ALLOW' | 'LOG' | 'ALERT' | 'ESCALATE' | 'BLOCK_SIMULATION'>('ALERT');
  const [severity, setSeverity] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>('HIGH');

  async function loadPolicies() {
    setLoading(true);
    try {
      const data = await api.policies();
      setPolicies(data);
    } catch (err) {
      console.error('Failed to load policies:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPolicies();
  }, []);

  async function togglePolicy(policy: Policy) {
    try {
      await api.updatePolicy(policy.id, { enabled: !policy.enabled });
      setPolicies((prev) =>
        prev.map((p) => (p.id === policy.id ? { ...p, enabled: !p.enabled } : p))
      );
    } catch (err) {
      console.error('Failed to toggle policy:', err);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Are you sure you want to delete this DLP policy?')) return;
    try {
      await api.deletePolicy(id);
      setPolicies((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      console.error('Failed to delete policy:', err);
    }
  }

  async function handleCreatePolicy(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.createPolicy({
        name,
        description,
        file_classification: fileCls || null,
        destination_type: destType || null,
        destination_trust: destTrust || null,
        device_trust_required: deviceTrust || null,
        max_volume_files: maxVolume ? Number(maxVolume) : null,
        action,
        severity,
        enabled: true,
      });
      setShowCreateModal(false);
      // Reset form
      setName('');
      setDescription('');
      setFileCls('');
      setDestType('');
      setDestTrust('');
      setDeviceTrust('');
      setMaxVolume('');
      await loadPolicies();
    } catch (err) {
      console.error('Failed to create policy:', err);
    }
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-xl border bg-[#111C2E] border-slate-800">
        <div>
          <h1 className="text-base font-bold text-white flex items-center gap-2">
            <Sliders className="w-5 h-5 text-cyan-400" />
            Data Loss Prevention (DLP) Policy Rules
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Configure matching rules, egress boundaries, volume triggers, and enforcement actions.
          </p>
        </div>

        {isAdmin ? (
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-cyan-500 text-slate-950 hover:brightness-110 shadow-lg shadow-cyan-500/20 transition-all cursor-pointer font-mono-data"
          >
            <Plus className="w-4 h-4" />
            <span>New Policy Rule</span>
          </button>
        ) : (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono-data bg-slate-800 text-slate-400 border border-slate-700">
            <Shield className="w-3.5 h-3.5 text-cyan-400" />
            <span>Read-Only Policy Mode</span>
          </div>
        )}
      </div>

      {!isAdmin && (
        <div className="flex items-center gap-2 p-3 rounded-lg border border-amber-900/40 bg-amber-950/20 text-amber-300 text-xs font-mono-data">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            Active Role: <strong>{user?.role || 'VIEWER'}</strong>. Policy rule creation, toggling, and deletion require Administrator privileges.
          </span>
        </div>
      )}

      {/* Policies Table */}
      <div className="rounded-xl border border-slate-800 bg-[#111C2E] overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/60 font-mono-data text-slate-400">
                <th className="py-3 px-4 font-normal">Status</th>
                <th className="py-3 px-4 font-normal">Policy Name</th>
                <th className="py-3 px-4 font-normal">Classification</th>
                <th className="py-3 px-4 font-normal">Destination Target</th>
                <th className="py-3 px-4 font-normal">Enforcement Action</th>
                <th className="py-3 px-4 font-normal">Severity</th>
                <th className="py-3 px-4 font-normal text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {policies.map((p) => (
                <tr key={p.id} className="hover:bg-slate-800/30 transition-colors">
                  <td className="py-3 px-4">
                    <button
                      onClick={() => isAdmin && togglePolicy(p)}
                      disabled={!isAdmin}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono-data font-bold border transition-colors ${
                        !isAdmin ? 'opacity-70 cursor-not-allowed ' : 'cursor-pointer '
                      }${
                        p.enabled
                          ? 'bg-emerald-950/40 text-emerald-400 border-emerald-800'
                          : 'bg-slate-900 text-slate-500 border-slate-800'
                      }`}
                    >
                      {p.enabled ? 'ENABLED' : 'DISABLED'}
                    </button>
                  </td>
                  <td className="py-3 px-4 max-w-xs">
                    <div className="font-semibold text-white">{p.name}</div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">{p.description}</div>
                  </td>
                  <td className="py-3 px-4 font-mono-data">
                    <span className="text-slate-300">
                      {p.file_classification || <span className="text-slate-500 italic">ANY</span>}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono-data">
                    <div className="text-slate-300">
                      {p.destination_type || 'ANY'}{' '}
                      {p.destination_trust && `(${p.destination_trust})`}
                    </div>
                    {p.max_volume_files && (
                      <div className="text-[10px] text-cyan-400">Limit: {p.max_volume_files} files</div>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono-data font-semibold text-cyan-400">
                    {p.action}
                  </td>
                  <td className="py-3 px-4">
                    <SeverityBadge severity={p.severity} size="sm" />
                  </td>
                  <td className="py-3 px-4 text-right">
                    {isAdmin ? (
                      <button
                        onClick={() => handleDelete(p.id)}
                        className="p-1 rounded text-slate-500 hover:text-red-400 hover:bg-slate-800 transition-colors cursor-pointer"
                        title="Delete Policy"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <span className="text-[10px] text-slate-500 font-mono-data">Locked</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Create Policy */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="max-w-xl w-full rounded-xl border p-6 bg-[#0C1422] border-slate-800 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-sm font-bold text-white font-mono-data">Create New DLP Policy Rule</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePolicy} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Policy Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Block USB Egress for Source Code"
                  className="w-full px-3 py-2 rounded-lg border bg-slate-900 text-white border-slate-700 focus:border-cyan-400 outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Description / Intent</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Escalates whenever source code archives are copied to unapproved storage."
                  className="w-full px-3 py-2 rounded-lg border bg-slate-900 text-white border-slate-700 focus:border-cyan-400 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">File Classification</label>
                  <select
                    value={fileCls}
                    onChange={(e) => setFileCls(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border bg-slate-900 text-white border-slate-700 focus:border-cyan-400 outline-none font-mono-data"
                  >
                    <option value="">ANY Classification</option>
                    <option value="PUBLIC">PUBLIC</option>
                    <option value="INTERNAL">INTERNAL</option>
                    <option value="CONFIDENTIAL">CONFIDENTIAL</option>
                    <option value="HIGHLY_CONFIDENTIAL">HIGHLY CONFIDENTIAL</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">Destination Vector</label>
                  <select
                    value={destType}
                    onChange={(e) => setDestType(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border bg-slate-900 text-white border-slate-700 focus:border-cyan-400 outline-none font-mono-data"
                  >
                    <option value="">ANY Vector</option>
                    <option value="NETWORK">NETWORK</option>
                    <option value="USB">USB</option>
                    <option value="CLOUD">CLOUD</option>
                    <option value="EXTERNAL">EXTERNAL</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">Destination Trust Status</label>
                  <select
                    value={destTrust}
                    onChange={(e) => setDestTrust(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border bg-slate-900 text-white border-slate-700 focus:border-cyan-400 outline-none font-mono-data"
                  >
                    <option value="">ANY Trust Level</option>
                    <option value="APPROVED">APPROVED Only</option>
                    <option value="UNKNOWN">UNKNOWN Only</option>
                    <option value="UNTRUSTED">UNTRUSTED Only</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">Max Volume Threshold (Files)</label>
                  <input
                    type="number"
                    value={maxVolume}
                    onChange={(e) => setMaxVolume(e.target.value ? Number(e.target.value) : '')}
                    placeholder="e.g. 20"
                    className="w-full px-3 py-2 rounded-lg border bg-slate-900 text-white border-slate-700 focus:border-cyan-400 outline-none font-mono-data"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">Enforcement Action</label>
                  <select
                    value={action}
                    onChange={(e: any) => setAction(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border bg-slate-900 text-white border-slate-700 focus:border-cyan-400 outline-none font-mono-data"
                  >
                    <option value="ALLOW">ALLOW</option>
                    <option value="LOG">LOG</option>
                    <option value="ALERT">ALERT</option>
                    <option value="ESCALATE">ESCALATE</option>
                    <option value="BLOCK_SIMULATION">BLOCK SIMULATION</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">Severity Tier</label>
                  <select
                    value={severity}
                    onChange={(e: any) => setSeverity(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border bg-slate-900 text-white border-slate-700 focus:border-cyan-400 outline-none font-mono-data"
                  >
                    <option value="LOW">LOW (0-24)</option>
                    <option value="MEDIUM">MEDIUM (25-49)</option>
                    <option value="HIGH">HIGH (50-74)</option>
                    <option value="CRITICAL">CRITICAL (75-100)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3.5 py-1.5 rounded-lg font-mono-data text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg font-semibold bg-cyan-500 text-slate-950 hover:brightness-110 font-mono-data"
                >
                  Save Policy Rule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
