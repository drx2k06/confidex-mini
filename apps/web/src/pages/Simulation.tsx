import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Play,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  ArrowRight,
  HardDrive,
  Clock,
  Layers,
  FileText,
  Shield,
  Activity,
  Radio,
} from 'lucide-react';
import { api, type Scenario, type SimulationResult } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { SeverityBadge } from '../components/Severity';

export function SimulationPage() {
  const navigate = useNavigate();
  const { hasRole, user } = useAuth();
  const canTriggerSimulation = hasRole(['ADMIN', 'SECURITY_ANALYST']);

  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [running, setRunning] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<SimulationResult | null>(null);

  useEffect(() => {
    async function loadScenarios() {
      try {
        const list = await api.scenarios();
        setScenarios(list);
      } catch (err) {
        console.error('Failed to load scenarios:', err);
      }
    }
    loadScenarios();
  }, []);

  async function handleRun(scenarioKey: string) {
    setRunning(scenarioKey);
    try {
      const res = await api.runSimulation(scenarioKey);
      setLastResult(res);
    } catch (err) {
      console.error('Simulation failed:', err);
    } finally {
      setRunning(null);
    }
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      {/* Header Banner */}
      <div className="p-5 rounded-xl border bg-gradient-to-r from-[#111C2E] to-[#16233B] border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-cyan-950/80 border border-cyan-800 text-cyan-400">
              <Sparkles className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-base font-bold text-white flex items-center gap-2">
                CONFIDEX Simulation Center
                <span className="text-[10px] px-2 py-0.5 rounded font-mono-data bg-cyan-950 text-cyan-300 border border-cyan-800">
                  DEMO HARNESS
                </span>
              </h1>
              <p className="text-xs text-slate-400">
                Execute controlled end-to-end security scenarios to evaluate context enrichment, risk calculations, and real-time alerting.
              </p>
            </div>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 text-xs font-mono-data text-slate-400">
          <span className="text-cyan-400 font-semibold">NOTICE: </span>
          Synthetic telemetry injected into live database and WebSocket bus.
        </div>
      </div>

      {!canTriggerSimulation && (
        <div className="flex items-center gap-2 p-3 rounded-lg border border-slate-800 bg-slate-900/60 text-slate-400 text-xs font-mono-data">
          <Shield className="w-4 h-4 text-cyan-400 shrink-0" />
          <span>
            Active Role: <strong>{user?.role || 'VIEWER'}</strong>. Telemetry injection is restricted to Security Analysts and Administrators.
          </span>
        </div>
      )}

      {/* Real-time Execution Banner when a simulation runs */}
      {lastResult && (
        <div className="p-5 rounded-xl border bg-slate-900/90 border-cyan-500/40 shadow-xl shadow-cyan-500/10 space-y-4 animate-in fade-in duration-300">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-cyan-300">
              <CheckCircle2 className="w-5 h-5" />
              <span className="text-sm font-bold font-mono-data">Simulation Pipeline Completed Successfully</span>
            </div>
            <SeverityBadge severity={lastResult.risk.severity} score={lastResult.risk.score} size="md" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono-data">
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
              <span className="text-slate-400 block mb-1">Telemetry Event Generated:</span>
              <span className="text-white font-bold">{lastResult.event.event_id}</span>
              <div className="text-[11px] text-slate-400 mt-1">
                Type: {lastResult.event.event_type} ({lastResult.event.file_count} files)
              </div>
            </div>

            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
              <span className="text-slate-400 block mb-1">Policy Engine Decision:</span>
              <span className="text-cyan-400 font-bold">{lastResult.policy_action}</span>
              <div className="text-[11px] text-slate-400 mt-1">
                Risk Score: {lastResult.risk.score}/100 [{lastResult.risk.severity}]
              </div>
            </div>

            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex flex-col justify-between">
              <div>
                <span className="text-slate-400 block mb-1">Incident Status:</span>
                {lastResult.incident ? (
                  <span className="text-red-400 font-bold">{lastResult.incident.incident_id} OPEN</span>
                ) : (
                  <span className="text-emerald-400 font-bold">ALLOWED · NO INCIDENT</span>
                )}
              </div>
              {lastResult.incident && (
                <button
                  onClick={() => navigate(`/incidents/${lastResult.incident?.id}`)}
                  className="mt-2 text-left text-[11px] text-cyan-400 hover:underline flex items-center gap-1 font-semibold"
                >
                  Investigate in Incident Center <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Explainable reasons */}
          <div className="text-xs text-slate-300">
            <span className="font-mono-data text-slate-400 font-semibold block mb-1">Explainable Factors:</span>
            <ul className="space-y-1">
              {lastResult.risk.reason.map((r, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="text-cyan-400">•</span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Grid of the 6 Scenarios */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {scenarios.map((scen, idx) => {
          const isExecuting = running === scen.key;
          const isCritical = scen.expected.includes('CRITICAL');
          const isHigh = scen.expected.includes('HIGH');

          return (
            <div
              key={scen.key}
              className="p-5 rounded-xl border bg-[#111C2E] border-slate-800 hover:border-slate-700 transition-all flex flex-col justify-between space-y-4 shadow-sm"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono-data px-2 py-0.5 rounded font-bold bg-slate-900 border border-slate-800 text-slate-400">
                    SCENARIO {idx + 1}
                  </span>
                  <span
                    className={`text-[10px] font-mono-data font-bold px-2 py-0.5 rounded border ${
                      isCritical
                        ? 'bg-red-950/40 text-red-400 border-red-800'
                        : isHigh
                        ? 'bg-orange-950/40 text-orange-400 border-orange-800'
                        : 'bg-emerald-950/40 text-emerald-400 border-emerald-800'
                    }`}
                  >
                    {scen.expected}
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-white">{scen.label}</h3>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">{scen.description}</p>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800/80 space-y-1 font-mono-data text-[11px] text-slate-300">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Target File:</span>
                    <span className="text-slate-200">{scen.file}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Destination:</span>
                    <span className="text-cyan-400">{scen.destination}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Volume:</span>
                    <span className="text-slate-200">{scen.count} file(s)</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={isExecuting || !canTriggerSimulation}
                onClick={() => handleRun(scen.key)}
                className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold font-mono-data flex items-center justify-center gap-2 transition-all ${
                  !canTriggerSimulation
                    ? 'opacity-50 cursor-not-allowed bg-slate-900 text-slate-500 border border-slate-800'
                    : isCritical
                    ? 'bg-gradient-to-r from-red-600 to-rose-700 text-white hover:brightness-110 shadow-lg shadow-red-900/30 cursor-pointer'
                    : isHigh
                    ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 hover:brightness-110 cursor-pointer'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white border border-slate-700 cursor-pointer'
                } disabled:opacity-50`}
              >
                {isExecuting ? (
                  <span>Injecting Telemetry Event...</span>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Run Scenario {idx + 1}</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
