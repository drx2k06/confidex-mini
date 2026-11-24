import React from 'react';

const SEVERITY_CONFIG: Record<string, { color: string; bg: string; border: string }> = {
  LOW: {
    color: '#22C55E',
    bg: 'rgba(34, 197, 94, 0.12)',
    border: 'rgba(34, 197, 94, 0.3)',
  },
  MEDIUM: {
    color: '#F59E0B',
    bg: 'rgba(245, 158, 11, 0.12)',
    border: 'rgba(245, 158, 11, 0.3)',
  },
  HIGH: {
    color: '#F97316',
    bg: 'rgba(249, 115, 22, 0.12)',
    border: 'rgba(249, 115, 22, 0.3)',
  },
  CRITICAL: {
    color: '#EF4444',
    bg: 'rgba(239, 68, 68, 0.15)',
    border: 'rgba(239, 68, 68, 0.35)',
  },
};

export function SeverityBadge({
  severity,
  score,
  size = 'md',
}: {
  severity: string;
  score?: number;
  size?: 'sm' | 'md' | 'lg';
}) {
  const sevKey = severity?.toUpperCase() || 'LOW';
  const cfg = SEVERITY_CONFIG[sevKey] || SEVERITY_CONFIG.LOW;

  const sizeClasses = {
    sm: 'px-1.5 py-0.5 text-[10px]',
    md: 'px-2.5 py-1 text-xs',
    lg: 'px-3 py-1.5 text-sm font-semibold',
  }[size];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md font-mono-data border font-medium transition-all ${sizeClasses}`}
      style={{
        color: cfg.color,
        borderColor: cfg.border,
        backgroundColor: cfg.bg,
      }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: cfg.color }} />
      {sevKey}
      {score !== undefined && (
        <span className="opacity-80 font-normal"> · {score}/100</span>
      )}
    </span>
  );
}

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; color: string; bg: string }> = {
    OPEN: { label: 'OPEN', color: '#EF4444', bg: 'rgba(239, 68, 68, 0.12)' },
    INVESTIGATING: { label: 'INVESTIGATING', color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.12)' },
    ESCALATED: { label: 'ESCALATED', color: '#F97316', bg: 'rgba(249, 115, 22, 0.12)' },
    RESOLVED: { label: 'RESOLVED', color: '#22C55E', bg: 'rgba(34, 197, 94, 0.12)' },
    CLOSED: { label: 'CLOSED', color: '#64748B', bg: 'rgba(100, 116, 139, 0.12)' },
    FALSE_POSITIVE: { label: 'FALSE POSITIVE', color: '#94A3B8', bg: 'rgba(148, 163, 184, 0.1)' },
  };

  const key = status?.toUpperCase() || 'OPEN';
  const cfg = map[key] || { label: status, color: '#94A3B8', bg: 'rgba(148, 163, 184, 0.1)' };

  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono-data font-medium border"
      style={{
        color: cfg.color,
        backgroundColor: cfg.bg,
        borderColor: `${cfg.color}33`,
      }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: cfg.color }} />
      {cfg.label}
    </span>
  );
}
