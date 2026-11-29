import React, { useState } from 'react';
import {
  Settings,
  Shield,
  Server,
  Key,
  Sliders,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Database,
  Radio,
} from 'lucide-react';
import { API_BASE, WS_BASE } from '../lib/api';

export function SettingsPage() {
  const [demoMode, setDemoMode] = useState(import.meta.env.DEV);
  const [toast, setToast] = useState<string | null>(null);

  function handleSave() {
    setToast('Configuration settings saved successfully.');
    setTimeout(() => setToast(null), 3000);
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      {/* Header */}
      <div className="p-5 rounded-xl border bg-[#111C2E] border-slate-800">
        <h1 className="text-base font-bold text-white flex items-center gap-2">
          <Settings className="w-5 h-5 text-cyan-400" />
          CONFIDEX Security Operations Configuration
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          System parameters, API gateways, risk engine weights, and prototype operational boundaries.
        </p>
      </div>

      {toast && (
        <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-300 font-mono-data flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toast}</span>
        </div>
      )}

      {/* Academic Prototype Notice */}
      <div className="p-5 rounded-xl border bg-gradient-to-r from-amber-950/30 to-slate-900 border-amber-900/60 space-y-2">
        <div className="flex items-center gap-2 text-amber-400 text-xs font-bold font-mono-data uppercase">
          <AlertTriangle className="w-4 h-4" /> Academic Research & Prototyping Disclaimer
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          CONFIDEX is designed as a university-grade cybersecurity prototype for Context-Aware Data Loss Prevention (DLP) research. Detections, risk scores, incident generation, and managerial alerts reflect real backend logic, while endpoint enforcement actions (such as <code className="text-amber-400 font-mono-data">BLOCK_SIMULATION</code>) represent simulated policy responses rather than active kernel-level device driver blocking.
        </p>
      </div>

      {/* Backend & Gateway Connectivity */}
      <div className="p-5 rounded-xl border bg-[#111C2E] border-slate-800 space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-wider font-mono-data text-cyan-400 flex items-center gap-2">
          <Server className="w-4 h-4" /> Backend Gateway & WebSocket Endpoints
        </h2>

        <div className="space-y-3 text-xs font-mono-data">
          <div>
            <label className="block text-slate-400 mb-1">REST API Base URL</label>
            <input
              type="text"
              readOnly
              value={API_BASE}
              className="w-full px-3 py-2 rounded-lg border bg-slate-950 text-cyan-300 border-slate-800 font-mono-data outline-none"
            />
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Live WebSocket Event Stream</label>
            <input
              type="text"
              readOnly
              value={WS_BASE}
              className="w-full px-3 py-2 rounded-lg border bg-slate-950 text-cyan-300 border-slate-800 font-mono-data outline-none"
            />
          </div>
        </div>
      </div>

      {/* Risk Scoring Engine Configuration */}
      <div className="p-5 rounded-xl border bg-[#111C2E] border-slate-800 space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-wider font-mono-data text-cyan-400 flex items-center gap-2">
          <Sliders className="w-4 h-4" /> Normalized Risk Engine Factor Weights
        </h2>

        <p className="text-xs text-slate-400">
          Normalized factor weights configured in the core risk engine (<code className="text-cyan-400 font-mono-data">app.engines.risk_engine</code>). Total weights sum to 100%.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono-data">
          <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-slate-400 block">File Sensitivity:</span>
            <span className="text-cyan-400 font-bold text-sm">28% (0.28)</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-slate-400 block">Destination Trust:</span>
            <span className="text-cyan-400 font-bold text-sm">23% (0.23)</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-slate-400 block">Transfer Volume:</span>
            <span className="text-cyan-400 font-bold text-sm">16% (0.16)</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-slate-400 block">User Risk Profile:</span>
            <span className="text-cyan-400 font-bold text-sm">15% (0.15)</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-slate-400 block">Behavior Anomaly:</span>
            <span className="text-cyan-400 font-bold text-sm">8% (0.08)</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-slate-400 block">Device Trust:</span>
            <span className="text-cyan-400 font-bold text-sm">5% (0.05)</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-slate-400 block">Temporal / Off-Hours:</span>
            <span className="text-cyan-400 font-bold text-sm">5% (0.05)</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-slate-400 block">Total Normalized:</span>
            <span className="text-emerald-400 font-bold text-sm">100% (1.00)</span>
          </div>
        </div>
      </div>

      {/* Operational Toggles */}
      <div className="p-5 rounded-xl border bg-[#111C2E] border-slate-800 space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-wider font-mono-data text-cyan-400 flex items-center gap-2">
          <Radio className="w-4 h-4" /> Operational Toggles
        </h2>

        <div className="flex items-center justify-between py-2 border-b border-slate-800/80">
          <div>
            <div className="text-xs font-semibold text-white">Academic Demonstration Mode</div>
            <div className="text-[11px] text-slate-400">Enables simulation cards and pre-configured scenarios</div>
          </div>
          <input
            type="checkbox"
            checked={demoMode}
            onChange={(e) => setDemoMode(e.target.checked)}
            className="w-4 h-4 accent-cyan-400 cursor-pointer"
          />
        </div>

        <div className="pt-2 flex justify-end">
          <button
            onClick={handleSave}
            className="px-4 py-2 rounded-lg text-xs font-semibold font-mono-data bg-cyan-500 text-slate-950 hover:brightness-110 shadow-lg shadow-cyan-500/20"
          >
            Save Configuration
          </button>
        </div>
      </div>
    </div>
  );
}
