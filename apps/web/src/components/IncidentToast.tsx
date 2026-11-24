import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowRight, X } from 'lucide-react';
import { SeverityBadge } from './Severity';

export function IncidentToast({
  incident,
  onClose,
}: {
  incident: any;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  if (!incident) return null;

  const isCritical = incident.severity === 'CRITICAL';

  function handleClick() {
    onClose();
    if (incident.id) {
      navigate(`/incidents/${incident.id}`);
    } else {
      navigate('/incidents');
    }
  }

  return (
    <div
      onClick={handleClick}
      className="fixed bottom-6 right-6 z-50 w-96 rounded-xl border p-4 shadow-2xl backdrop-blur-xl cursor-pointer hover:brightness-110 transition-all border-red-500/80 bg-red-950/90 shadow-red-500/20 animate-in slide-in-from-bottom-5 duration-300"
      role="alert"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="p-1.5 rounded-lg bg-red-900/60 border border-red-700 text-red-300 shrink-0 mt-0.5">
            <ShieldAlert className="w-4 h-4 animate-bounce" />
          </div>
          <div>
            <div className="text-[11px] font-bold font-mono-data tracking-wider text-red-400">
              {isCritical ? 'CRITICAL EXFILTRATION ALERT' : 'HIGH PRIORITY INCIDENT'}
            </div>
            <p className="mt-1 text-xs font-semibold text-white leading-snug line-clamp-2">
              {incident.title}
            </p>
          </div>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="text-slate-400 hover:text-white p-1 rounded"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-3 pt-2.5 border-t border-red-900/60 flex items-center justify-between">
        <SeverityBadge severity={incident.severity} score={incident.risk_score} size="sm" />
        <span className="text-[11px] font-mono-data text-cyan-300 hover:underline flex items-center gap-1 font-semibold">
          Investigate <ArrowRight className="w-3 h-3" />
        </span>
      </div>
    </div>
  );
}
