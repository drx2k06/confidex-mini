import React, { useState } from 'react';
import {
  ShieldAlert,
  Sliders,
  Calculator,
  CheckCircle2,
  AlertTriangle,
  FileText,
  HardDrive,
  Users,
  Laptop,
  Clock,
  Activity,
  Layers,
} from 'lucide-react';
import { SeverityBadge } from '../components/Severity';

export function RiskAnalysisPage() {
  // Interactive Calculator State
  const [fileCls, setFileCls] = useState<'PUBLIC' | 'INTERNAL' | 'CONFIDENTIAL' | 'HIGHLY_CONFIDENTIAL'>('CONFIDENTIAL');
  const [destType, setDestType] = useState<'NETWORK' | 'USB' | 'CLOUD' | 'EXTERNAL'>('USB');
  const [destTrust, setDestTrust] = useState<'APPROVED' | 'UNKNOWN' | 'UNTRUSTED'>('UNKNOWN');
  const [deviceTrust, setDeviceTrust] = useState<'APPROVED' | 'UNKNOWN' | 'UNTRUSTED'>('APPROVED');
  const [userRisk, setUserRisk] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>('MEDIUM');
  const [fileCount, setFileCount] = useState<number>(10);
  const [isOffHours, setIsOffHours] = useState<boolean>(false);
  const [baselineDeviation, setBaselineDeviation] = useState<number>(5);

  // Compute live score based on engine formulas
  const fileScoreRaw = {
    PUBLIC: 5,
    INTERNAL: 25,
    CONFIDENTIAL: 70,
    HIGHLY_CONFIDENTIAL: 100,
  }[fileCls];

  let destScoreRaw = destTrust === 'APPROVED' ? 10 : destTrust === 'UNKNOWN' ? 75 : 90;
  if (destType === 'USB' || destType === 'EXTERNAL') destScoreRaw = Math.min(100, destScoreRaw + 20);
  else if (destType === 'CLOUD' && destTrust !== 'APPROVED') destScoreRaw = Math.min(100, destScoreRaw + 15);

  const deviceScoreRaw = deviceTrust === 'APPROVED' ? 10 : deviceTrust === 'UNKNOWN' ? 65 : 95;

  let userScoreRaw = { LOW: 10, MEDIUM: 35, HIGH: 65, CRITICAL: 90 }[userRisk];
  if (baselineDeviation > 5) userScoreRaw = Math.min(100, userScoreRaw + 15);

  let volumeScoreRaw = 5;
  if (fileCount >= 300) volumeScoreRaw = 100;
  else if (fileCount >= 100) volumeScoreRaw = 80;
  else if (fileCount >= 20) volumeScoreRaw = 55;
  else if (fileCount >= 5) volumeScoreRaw = 30;
  else if (fileCount > 1) volumeScoreRaw = 15;

  const timeScoreRaw = isOffHours ? 90 : 10;

  let behaviorScoreRaw = 10;
  if (baselineDeviation >= 30) behaviorScoreRaw = 100;
  else if (baselineDeviation >= 10) behaviorScoreRaw = 80;
  else if (baselineDeviation >= 5) behaviorScoreRaw = 55;
  else if (baselineDeviation >= 2) behaviorScoreRaw = 30;

  const weightedFile = +(fileScoreRaw * 0.28).toFixed(2);
  const weightedDest = +(destScoreRaw * 0.23).toFixed(2);
  const weightedVolume = +(volumeScoreRaw * 0.16).toFixed(2);
  const weightedUser = +(userScoreRaw * 0.15).toFixed(2);
  const weightedBehavior = +(behaviorScoreRaw * 0.08).toFixed(2);
  const weightedDevice = +(deviceScoreRaw * 0.05).toFixed(2);
  const weightedTime = +(timeScoreRaw * 0.05).toFixed(2);

  const totalCalculated = Math.min(
    100,
    Math.max(
      0,
      +(
        weightedFile +
        weightedDest +
        weightedVolume +
        weightedUser +
        weightedBehavior +
        weightedDevice +
        weightedTime
      ).toFixed(1)
    )
  );

  const getSeverity = (score: number) => {
    if (score < 25) return 'LOW';
    if (score < 50) return 'MEDIUM';
    if (score < 75) return 'HIGH';
    return 'CRITICAL';
  };

  const severity = getSeverity(totalCalculated);

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      {/* Page Title */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 rounded-xl border bg-[#111C2E] border-slate-800">
        <div>
          <h1 className="text-base font-bold text-white flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-cyan-400" />
            Explainable Risk Scoring Engine Architecture
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Deterministic, multi-context heuristic engine producing 0–100 risk metrics with full factor transparency.
          </p>
        </div>
        <div className="px-3 py-1.5 rounded-lg border bg-slate-900 border-slate-700 text-xs font-mono-data text-cyan-400">
          FORMULA: R = Σ (Factor_Score × Weight)
        </div>
      </div>

      {/* 7 Weights Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { name: 'File Sensitivity', weight: '28%', desc: 'Classification tier', icon: FileText },
          { name: 'Destination Trust', weight: '23%', desc: 'Vector & registration', icon: HardDrive },
          { name: 'Transfer Volume', weight: '16%', desc: 'Count & byte threshold', icon: Layers },
          { name: 'User Profile', weight: '15%', desc: 'Role & clearance', icon: Users },
          { name: 'Behavior Anomaly', weight: '8%', desc: 'Deviation vs baseline', icon: Activity },
          { name: 'Device Trust', weight: '5%', desc: 'MDM & compliance', icon: Laptop },
          { name: 'Off-Hours Time', weight: '5%', desc: 'Operational window', icon: Clock },
        ].map((f, i) => {
          const Icon = f.icon;
          return (
            <div key={i} className="p-3.5 rounded-xl border bg-[#111C2E] border-slate-800 text-center space-y-1">
              <Icon className="w-4 h-4 text-cyan-400 mx-auto mb-1" />
              <div className="text-base font-bold font-mono-data text-white">{f.weight}</div>
              <div className="text-[11px] font-semibold text-slate-300 leading-tight">{f.name}</div>
              <div className="text-[9px] text-slate-500 font-mono-data">{f.desc}</div>
            </div>
          );
        })}
      </div>

      {/* Interactive What-If Risk Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Controls Column (2 cols) */}
        <div className="lg:col-span-2 p-5 rounded-xl border bg-[#111C2E] border-slate-800 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <Calculator className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-white">Interactive "What-If" Scenario Simulator</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {/* File Sensitivity */}
            <div>
              <label className="block font-mono-data text-slate-400 mb-1">
                File Confidentiality Classification (28%)
              </label>
              <select
                value={fileCls}
                onChange={(e: any) => setFileCls(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border bg-slate-900 text-white border-slate-700 focus:border-cyan-400 outline-none font-mono-data"
              >
                <option value="PUBLIC">PUBLIC (Low sensitivity)</option>
                <option value="INTERNAL">INTERNAL (General business)</option>
                <option value="CONFIDENTIAL">CONFIDENTIAL (Protected)</option>
                <option value="HIGHLY_CONFIDENTIAL">HIGHLY CONFIDENTIAL (Critical IP)</option>
              </select>
            </div>

            {/* Destination Vector */}
            <div>
              <label className="block font-mono-data text-slate-400 mb-1">
                Egress Vector (23%)
              </label>
              <select
                value={destType}
                onChange={(e: any) => setDestType(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border bg-slate-900 text-white border-slate-700 focus:border-cyan-400 outline-none font-mono-data"
              >
                <option value="NETWORK">Corporate Local/Network</option>
                <option value="USB">USB Removable Drive</option>
                <option value="CLOUD">Cloud Storage Service</option>
                <option value="EXTERNAL">External Mass Storage</option>
              </select>
            </div>

            {/* Destination Trust */}
            <div>
              <label className="block font-mono-data text-slate-400 mb-1">
                Destination Trust Status
              </label>
              <select
                value={destTrust}
                onChange={(e: any) => setDestTrust(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border bg-slate-900 text-white border-slate-700 focus:border-cyan-400 outline-none font-mono-data"
              >
                <option value="APPROVED">Corporate Approved & Managed</option>
                <option value="UNKNOWN">Unknown / Unregistered</option>
                <option value="UNTRUSTED">Untrusted / Rogue</option>
              </select>
            </div>

            {/* Device Trust */}
            <div>
              <label className="block font-mono-data text-slate-400 mb-1">
                Endpoint Device Trust (5%)
              </label>
              <select
                value={deviceTrust}
                onChange={(e: any) => setDeviceTrust(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border bg-slate-900 text-white border-slate-700 focus:border-cyan-400 outline-none font-mono-data"
              >
                <option value="APPROVED">Approved MDM Corporate Laptop</option>
                <option value="UNKNOWN">Unmanaged Personal Workstation</option>
                <option value="UNTRUSTED">Non-compliant Device</option>
              </select>
            </div>

            {/* User Profile */}
            <div>
              <label className="block font-mono-data text-slate-400 mb-1">
                User Risk Profile Tier (15%)
              </label>
              <select
                value={userRisk}
                onChange={(e: any) => setUserRisk(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border bg-slate-900 text-white border-slate-700 focus:border-cyan-400 outline-none font-mono-data"
              >
                <option value="LOW">LOW Risk Profile</option>
                <option value="MEDIUM">MEDIUM Risk Profile</option>
                <option value="HIGH">HIGH Risk Tier</option>
                <option value="CRITICAL">CRITICAL Flagged User</option>
              </select>
            </div>

            {/* File Volume Slider */}
            <div>
              <div className="flex justify-between font-mono-data text-slate-400 mb-1">
                <span>Transfer Volume Count (16%)</span>
                <span className="text-cyan-400 font-bold">{fileCount} files</span>
              </div>
              <input
                type="range"
                min={1}
                max={500}
                value={fileCount}
                onChange={(e) => setFileCount(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            {/* Baseline Deviation */}
            <div>
              <div className="flex justify-between font-mono-data text-slate-400 mb-1">
                <span>Anomaly vs Historical (8%)</span>
                <span className="text-cyan-400 font-bold">{baselineDeviation}x baseline</span>
              </div>
              <input
                type="range"
                min={1}
                max={50}
                value={baselineDeviation}
                onChange={(e) => setBaselineDeviation(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            {/* Off-hours Checkbox */}
            <div className="flex items-center gap-3 pt-4">
              <input
                type="checkbox"
                id="offHours"
                checked={isOffHours}
                onChange={(e) => setIsOffHours(e.target.checked)}
                className="w-4 h-4 rounded accent-cyan-400 cursor-pointer"
              />
              <label htmlFor="offHours" className="text-xs text-slate-200 cursor-pointer font-mono-data">
                Off-Hours Activity (2:30 AM / Weekend - 5%)
              </label>
            </div>
          </div>
        </div>

        {/* Real-time Calculation Result Card */}
        <div className="p-5 rounded-xl border bg-[#111C2E] border-slate-800 flex flex-col justify-between space-y-4">
          <div>
            <span className="text-xs font-mono-data text-slate-400 uppercase tracking-wider block mb-2">
              Calculated Threat Severity
            </span>
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-3xl font-bold font-mono-data text-cyan-300">
                  {totalCalculated}
                  <span className="text-sm font-normal text-slate-500"> / 100</span>
                </div>
                <div className="text-[11px] font-mono-data text-slate-400 mt-1">
                  Deterministic Score
                </div>
              </div>
              <SeverityBadge severity={severity} size="lg" />
            </div>

            <div className="mt-4 space-y-2 text-xs font-mono-data">
              <div className="flex justify-between text-slate-300">
                <span>File Sensitivity:</span>
                <span className="text-cyan-400">{weightedFile} / 28.0</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Destination Egress:</span>
                <span className="text-cyan-400">{weightedDest} / 23.0</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Volume Contribution:</span>
                <span className="text-cyan-400">{weightedVolume} / 16.0</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>User Risk Context:</span>
                <span className="text-cyan-400">{weightedUser} / 15.0</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Behavioral Anomaly:</span>
                <span className="text-cyan-400">{weightedBehavior} / 8.0</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Endpoint Device Trust:</span>
                <span className="text-cyan-400">{weightedDevice} / 5.0</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Off-Hours Factor:</span>
                <span className="text-cyan-400">{weightedTime} / 5.0</span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-400">
            {severity === 'CRITICAL' && (
              <span className="text-red-400 font-semibold">
                Critical Incident Triggered: Immediate manager notification and incident escalation.
              </span>
            )}
            {severity === 'HIGH' && (
              <span className="text-orange-400 font-semibold">
                High Priority Alert: Incident queued for SOC tier 2 review.
              </span>
            )}
            {severity === 'MEDIUM' && (
              <span className="text-amber-400 font-semibold">
                Medium Alert: Logged to monitoring audit queue with warning indicators.
              </span>
            )}
            {severity === 'LOW' && (
              <span className="text-emerald-400 font-semibold">
                Routine Transfer: Within standard operational boundaries.
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Severity Classification Standards Table */}
      <div className="rounded-xl border border-slate-800 bg-[#111C2E] overflow-hidden shadow-lg p-5">
        <h3 className="text-sm font-semibold text-white mb-3">Enterprise SOC Severity Standard Classification</h3>
        <table className="w-full text-xs text-left">
          <thead>
            <tr className="border-b border-slate-800 font-mono-data text-slate-400">
              <th className="pb-2">Risk Range</th>
              <th className="pb-2">Severity Level</th>
              <th className="pb-2">Policy Action Trigger</th>
              <th className="pb-2">SOC Protocol & Playbook</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 font-mono-data">
            <tr>
              <td className="py-2.5 text-emerald-400 font-bold">0 – 24</td>
              <td className="py-2.5"><SeverityBadge severity="LOW" size="sm" /></td>
              <td className="py-2.5 text-slate-300">ALLOW / SILENT LOG</td>
              <td className="py-2.5 text-slate-400 font-sans">Recorded in regular telemetry audit; no alert generated.</td>
            </tr>
            <tr>
              <td className="py-2.5 text-amber-400 font-bold">25 – 49</td>
              <td className="py-2.5"><SeverityBadge severity="MEDIUM" size="sm" /></td>
              <td className="py-2.5 text-slate-300">LOG & ADVISORY ALERT</td>
              <td className="py-2.5 text-slate-400 font-sans">Elevated context; logged with warning notification.</td>
            </tr>
            <tr>
              <td className="py-2.5 text-orange-400 font-bold">50 – 74</td>
              <td className="py-2.5"><SeverityBadge severity="HIGH" size="sm" /></td>
              <td className="py-2.5 text-slate-300">ALERT & CREATE INCIDENT</td>
              <td className="py-2.5 text-slate-400 font-sans">Opens incident ticket; notifies manager and SOC operations.</td>
            </tr>
            <tr>
              <td className="py-2.5 text-red-400 font-bold">75 – 100</td>
              <td className="py-2.5"><SeverityBadge severity="CRITICAL" size="sm" /></td>
              <td className="py-2.5 text-slate-300">ESCALATE / BLOCK SIMULATION</td>
              <td className="py-2.5 text-slate-400 font-sans">Urgent exfiltration alert; real-time toast broadcast to all analysts.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
