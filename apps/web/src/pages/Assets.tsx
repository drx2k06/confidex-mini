import React, { useState, useEffect } from 'react';
import {
  Laptop,
  FileText,
  HardDrive,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  Search,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { api, type DeviceRow, type FileRow, type DestinationRow } from '../lib/api';

export function AssetsPage() {
  const [activeTab, setActiveTab] = useState<'devices' | 'files' | 'destinations'>('devices');
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [files, setFiles] = useState<FileRow[]>([]);
  const [destinations, setDestinations] = useState<DestinationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  async function loadData() {
    setLoading(true);
    try {
      const [d, f, dst] = await Promise.all([
        api.devices(),
        api.files(),
        api.destinations(),
      ]);
      setDevices(d);
      setFiles(f);
      setDestinations(dst);
    } catch (err) {
      console.error('Failed to load asset inventory:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleDeviceTrustChange(deviceId: string, newTrust: string) {
    try {
      await api.updateDeviceTrust(deviceId, newTrust);
      setDevices((prev) =>
        prev.map((d) => (d.id === deviceId ? { ...d, trust_status: newTrust as any } : d))
      );
    } catch (err) {
      console.error('Failed to update device trust:', err);
    }
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      {/* Header and Tabs */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-xl border bg-[#111C2E] border-slate-800">
        <div>
          <h1 className="text-base font-bold text-white flex items-center gap-2">
            <Laptop className="w-5 h-5 text-cyan-400" />
            Asset & Monitored Inventory Management
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Registered endpoints, classified confidential files, and approved egress destinations.
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-lg bg-slate-900 border border-slate-800 font-mono-data text-xs">
          <button
            onClick={() => setActiveTab('devices')}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              activeTab === 'devices'
                ? 'bg-cyan-500 text-slate-950 font-bold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Endpoints ({devices.length})
          </button>
          <button
            onClick={() => setActiveTab('files')}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              activeTab === 'files'
                ? 'bg-cyan-500 text-slate-950 font-bold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Data Files ({files.length})
          </button>
          <button
            onClick={() => setActiveTab('destinations')}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              activeTab === 'destinations'
                ? 'bg-cyan-500 text-slate-950 font-bold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Destinations ({destinations.length})
          </button>
        </div>
      </div>

      {/* TAB 1: DEVICES */}
      {activeTab === 'devices' && (
        <div className="rounded-xl border border-slate-800 bg-[#111C2E] overflow-hidden shadow-lg">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/60 font-mono-data text-slate-400">
                  <th className="py-3 px-4 font-normal">Device ID</th>
                  <th className="py-3 px-4 font-normal">Hostname</th>
                  <th className="py-3 px-4 font-normal">OS Platform</th>
                  <th className="py-3 px-4 font-normal">IP Address</th>
                  <th className="py-3 px-4 font-normal">Assigned User</th>
                  <th className="py-3 px-4 font-normal">Agent Status</th>
                  <th className="py-3 px-4 font-normal">Trust Level</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {devices.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 px-4 font-mono-data text-cyan-400 font-semibold">{d.device_id}</td>
                    <td className="py-3 px-4 font-semibold text-white">{d.hostname}</td>
                    <td className="py-3 px-4 text-slate-300">{d.operating_system}</td>
                    <td className="py-3 px-4 font-mono-data text-slate-400">{d.ip_address}</td>
                    <td className="py-3 px-4 text-slate-200">{d.assigned_user?.name || '—'}</td>
                    <td className="py-3 px-4 font-mono-data">
                      <span className="flex items-center gap-1.5 text-emerald-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> {d.agent_status}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={d.trust_status}
                        onChange={(e) => handleDeviceTrustChange(d.id, e.target.value)}
                        className={`px-2 py-1 rounded text-xs font-mono-data font-bold border bg-slate-900 outline-none ${
                          d.trust_status === 'APPROVED'
                            ? 'text-emerald-400 border-emerald-800'
                            : 'text-amber-400 border-amber-800'
                        }`}
                      >
                        <option value="APPROVED">APPROVED</option>
                        <option value="UNKNOWN">UNKNOWN</option>
                        <option value="UNTRUSTED">UNTRUSTED</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: MONITORED FILES */}
      {activeTab === 'files' && (
        <div className="rounded-xl border border-slate-800 bg-[#111C2E] overflow-hidden shadow-lg">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/60 font-mono-data text-slate-400">
                  <th className="py-3 px-4 font-normal">File ID</th>
                  <th className="py-3 px-4 font-normal">File Asset Name</th>
                  <th className="py-3 px-4 font-normal">Classification</th>
                  <th className="py-3 px-4 font-normal">Owner Identity</th>
                  <th className="py-3 px-4 font-normal">Size (MB)</th>
                  <th className="py-3 px-4 font-normal">SHA256 Checksum</th>
                  <th className="py-3 px-4 font-normal">DLP Protection</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono-data">
                {files.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 px-4 text-cyan-400 font-semibold">{f.file_id}</td>
                    <td className="py-3 px-4 font-sans font-semibold text-white">{f.name}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          f.classification === 'HIGHLY_CONFIDENTIAL'
                            ? 'bg-red-950/40 text-red-400 border-red-800'
                            : f.classification === 'CONFIDENTIAL'
                            ? 'bg-orange-950/40 text-orange-400 border-orange-800'
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        {f.classification}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-sans text-slate-300">{f.owner_name || 'System'}</td>
                    <td className="py-3 px-4 text-slate-400">{(f.size / 1_000_000).toFixed(2)} MB</td>
                    <td className="py-3 px-4 text-slate-500 truncate max-w-[120px]">{f.checksum}</td>
                    <td className="py-3 px-4 text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Enforced
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: DESTINATIONS */}
      {activeTab === 'destinations' && (
        <div className="rounded-xl border border-slate-800 bg-[#111C2E] overflow-hidden shadow-lg">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/60 font-mono-data text-slate-400">
                  <th className="py-3 px-4 font-normal">Destination ID</th>
                  <th className="py-3 px-4 font-normal">Name & Description</th>
                  <th className="py-3 px-4 font-normal">Egress Vector</th>
                  <th className="py-3 px-4 font-normal">Trust Level</th>
                  <th className="py-3 px-4 font-normal">Approval Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono-data">
                {destinations.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 px-4 text-cyan-400 font-semibold">{d.destination_id}</td>
                    <td className="py-3 px-4 font-sans font-semibold text-white">{d.name}</td>
                    <td className="py-3 px-4 text-slate-300">{d.type}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          d.trust_level === 'APPROVED'
                            ? 'bg-emerald-950/40 text-emerald-400 border-emerald-800'
                            : 'bg-amber-950/40 text-amber-400 border-amber-800'
                        }`}
                      >
                        {d.trust_level}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {d.approved ? (
                        <span className="text-emerald-400 flex items-center gap-1 font-sans">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Authorized
                        </span>
                      ) : (
                        <span className="text-red-400 flex items-center gap-1 font-sans">
                          <XCircle className="w-3.5 h-3.5" /> Unauthorized
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
