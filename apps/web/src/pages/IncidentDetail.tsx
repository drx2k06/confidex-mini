import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ShieldAlert,
  AlertTriangle,
  User,
  Laptop,
  FileText,
  HardDrive,
  Clock,
  CheckCircle2,
  Send,
  MessageSquare,
  Bot,
  Activity,
  Layers,
  Sparkles,
  Share2,
} from 'lucide-react';
import { api, type IncidentDetail as IncidentDetailType } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { SeverityBadge, StatusPill } from '../components/Severity';

export function IncidentDetailPage() {
  const { hasRole, user } = useAuth();
  const canMutate = hasRole(['ADMIN', 'SECURITY_ANALYST']);

  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [detail, setDetail] = useState<IncidentDetailType | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newNote, setNewNote] = useState('');
  const [assignee, setAssignee] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<string | null>(null);

  async function loadIncident() {
    if (!id) return;
    setLoading(true);
    try {
      const data = await api.incident(id);
      setDetail(data);
      setAssignee(data.assigned_to || '');
    } catch (err) {
      console.error('Failed to load incident:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadIncident();
  }, [id]);

  async function handleStatusChange(status: string) {
    if (!id) return;
    if (status === 'RESOLVED' || status === 'CLOSED') {
      setPendingStatus(status);
      setShowResolveModal(true);
      return;
    }

    setSaving(true);
    try {
      await api.updateIncident(id, { status });
      await loadIncident();
    } catch (err) {
      console.error('Failed to update status:', err);
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmResolution() {
    if (!id || !pendingStatus) return;
    setSaving(true);
    try {
      await api.updateIncident(id, {
        status: pendingStatus,
        resolution_notes: resolutionNotes,
      });
      setShowResolveModal(false);
      setResolutionNotes('');
      setPendingStatus(null);
      await loadIncident();
    } catch (err) {
      console.error('Failed to resolve incident:', err);
    } finally {
      setSaving(false);
    }
  }

  async function handleAssigneeChange(newAssignee: string) {
    if (!id) return;
    setAssignee(newAssignee);
    setSaving(true);
    try {
      await api.updateIncident(id, { assigned_to: newAssignee });
      await loadIncident();
    } catch (err) {
      console.error('Failed to update assignee:', err);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!id || !newNote.trim()) return;
    setSaving(true);
    try {
      await api.addIncidentNote(id, newNote.trim());
      setNewNote('');
      await loadIncident();
    } catch (err) {
      console.error('Failed to add note:', err);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="py-20 text-center text-xs font-mono-data text-slate-400">
        Loading forensic incident intelligence...
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="py-20 text-center space-y-3">
        <p className="text-sm text-red-400">Incident could not be located in SOC records.</p>
        <Link to="/incidents" className="text-xs text-cyan-400 underline font-mono-data">
          Return to Incident Queue
        </Link>
      </div>
    );
  }

  const r = detail.risk_breakdown;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Breadcrumb & Navigation */}
      <div className="flex items-center justify-between">
        <Link
          to="/incidents"
          className="inline-flex items-center gap-2 text-xs font-mono-data text-slate-400 hover:text-cyan-400 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Incident Queue
        </Link>
        <div className="text-xs font-mono-data text-slate-500">
          Created: {new Date(detail.created_at).toLocaleString()}
        </div>
      </div>

      {/* Incident Header Card */}
      <div className="p-6 rounded-xl border bg-[#111C2E] border-slate-800 space-y-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono-data font-bold text-cyan-400">
                {detail.incident_id}
              </span>
              <SeverityBadge severity={detail.severity} score={detail.risk_score} size="md" />
              <StatusPill status={detail.status} />
            </div>
            <h1 className="text-xl font-bold text-white tracking-tight">{detail.title}</h1>
            <p className="text-xs text-slate-300 max-w-3xl leading-relaxed">{detail.description}</p>
          </div>

          {/* Quick Assign & Action buttons */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 shrink-0">
            <div>
              <label className="block text-[10px] uppercase font-mono-data text-slate-400 mb-1">
                Assigned Analyst
              </label>
              <select
                value={assignee}
                disabled={!canMutate || saving}
                onChange={(e) => handleAssigneeChange(e.target.value)}
                className={`px-3 py-1.5 text-xs rounded-lg border bg-slate-900 text-white border-slate-700 focus:border-cyan-400 outline-none font-mono-data ${
                  !canMutate ? 'opacity-60 cursor-not-allowed' : ''
                }`}
              >
                <option value="">Unassigned</option>
                <option value="Marcus Vance">Marcus Vance (Lead Analyst)</option>
                <option value="Sarah Chen">Sarah Chen (CISO / Admin)</option>
                <option value="Alex Rivera">Alex Rivera (Forensics)</option>
              </select>
            </div>
          </div>
        </div>

        {!canMutate && (
          <div className="flex items-center gap-2 p-3 rounded-lg border border-slate-800 bg-slate-900/60 text-slate-400 text-xs font-mono-data">
            <span>
              Role: <strong>{user?.role || 'VIEWER'}</strong> (Read-Only). Incident updates and journal entries require Security Analyst or Admin privileges.
            </span>
          </div>
        )}

        {/* Status transition action bar */}
        <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono-data text-slate-400 mr-2">Transition Lifecycle:</span>
          {(['OPEN', 'INVESTIGATING', 'ESCALATED', 'RESOLVED', 'FALSE_POSITIVE'] as const).map((s) => (
            <button
              key={s}
              disabled={!canMutate || saving || detail.status === s}
              onClick={() => handleStatusChange(s)}
              className={`px-3 py-1 rounded text-xs font-mono-data font-medium border transition-all ${
                !canMutate
                  ? 'opacity-50 cursor-not-allowed bg-slate-900 text-slate-500 border-slate-800'
                  : detail.status === s
                  ? 'bg-cyan-950 text-cyan-300 border-cyan-700'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700 cursor-pointer'
              }`}
            >
              Mark {s.replace('_', ' ')}
            </button>
          ))}
        </div>

        {detail.resolution_notes && (
          <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-900/60 text-xs text-emerald-300 font-mono-data">
            <span className="font-bold">Resolution Notes: </span>
            {detail.resolution_notes}
          </div>
        )}
      </div>

      {/* 4 Context Quadrants */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* User Context */}
        <div className="p-4 rounded-xl border bg-[#111C2E] border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase font-mono-data text-cyan-400 border-b border-slate-800 pb-2">
            <User className="w-4 h-4" /> User Context
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Identity:</span>
              <span className="text-white font-medium">{detail.user?.name || 'Unknown'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Department:</span>
              <span className="text-slate-300">{detail.user?.department || 'Operations'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Job Role:</span>
              <span className="text-slate-300">{detail.user?.role || 'Staff'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Risk Profile:</span>
              <span className="text-orange-400 font-mono-data">{detail.user?.risk_level || 'LOW'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Manager:</span>
              <span className="text-slate-300">{detail.user?.manager_name || 'Sarah Chen'}</span>
            </div>
          </div>
        </div>

        {/* Endpoint Device Context */}
        <div className="p-4 rounded-xl border bg-[#111C2E] border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase font-mono-data text-cyan-400 border-b border-slate-800 pb-2">
            <Laptop className="w-4 h-4" /> Endpoint Context
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Hostname:</span>
              <span className="text-white font-medium font-mono-data">{detail.device?.hostname || 'Unknown'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">OS Platform:</span>
              <span className="text-slate-300">{detail.device?.operating_system || 'Enterprise'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">IP Address:</span>
              <span className="text-slate-300 font-mono-data">{detail.device?.ip_address || '10.0.0.1'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Device Trust:</span>
              <span className="text-emerald-400 font-mono-data">{detail.device?.trust_status || 'APPROVED'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Management:</span>
              <span className="text-slate-300 font-mono-data">
                {detail.device?.is_managed ? 'MDM Enrolled' : 'Unmanaged'}
              </span>
            </div>
          </div>
        </div>

        {/* File & Asset Context */}
        <div className="p-4 rounded-xl border bg-[#111C2E] border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase font-mono-data text-cyan-400 border-b border-slate-800 pb-2">
            <FileText className="w-4 h-4" /> Data Context
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">File Name:</span>
              <span className="text-white font-medium truncate max-w-[140px]">{detail.file?.name || 'Batch'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Classification:</span>
              <span className="text-red-400 font-mono-data font-bold">
                {detail.file?.classification || 'CONFIDENTIAL'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Payload Size:</span>
              <span className="text-slate-300 font-mono-data">
                {detail.file ? `${(detail.file.size / 1_000_000).toFixed(2)} MB` : '1.2 MB'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">File Type:</span>
              <span className="text-slate-300 font-mono-data">{detail.file?.file_type || 'DATA'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Protection:</span>
              <span className="text-cyan-400 font-mono-data">DLP Monitored</span>
            </div>
          </div>
        </div>

        {/* Egress Destination Context */}
        <div className="p-4 rounded-xl border bg-[#111C2E] border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase font-mono-data text-cyan-400 border-b border-slate-800 pb-2">
            <HardDrive className="w-4 h-4" /> Egress Vector
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Target Name:</span>
              <span className="text-white font-medium truncate max-w-[140px]">{detail.destination?.name || 'Local'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Egress Type:</span>
              <span className="text-slate-300 font-mono-data">{detail.destination?.type || 'USB'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Trust Level:</span>
              <span className="text-orange-400 font-mono-data">{detail.destination?.trust_level || 'UNKNOWN'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Approved:</span>
              <span className="text-slate-300 font-mono-data">
                {detail.destination?.approved ? 'Corporate Approved' : 'Unauthorized'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Physical Vector:</span>
              <span className="text-cyan-400 font-mono-data">Removable Storage</span>
            </div>
          </div>
        </div>
      </div>

      {/* Explainable Risk Scoring Engine & AI Analyst Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Risk Breakdown Section */}
        <div className="p-5 rounded-xl border bg-[#111C2E] border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-white">Explainable Risk Engine Breakdown</h3>
              <p className="text-xs text-slate-400">Deterministic normalized weighted risk calculation</p>
            </div>
            <span className="text-sm font-bold font-mono-data text-cyan-300">
              {r?.score ?? detail.risk_score} / 100
            </span>
          </div>

          {/* Progress Bars for all 7 Factors */}
          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs font-mono-data mb-1">
                <span className="text-slate-300">File Sensitivity (Weight: 28%)</span>
                <span className="text-cyan-400">{r?.file_score ?? 0} / 28.0</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-cyan-400 rounded-full"
                  style={{ width: `${Math.min(100, ((r?.file_score ?? 0) / 28) * 100)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-mono-data mb-1">
                <span className="text-slate-300">Destination Trust (Weight: 23%)</span>
                <span className="text-cyan-400">{r?.destination_score ?? 0} / 23.0</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-cyan-400 rounded-full"
                  style={{ width: `${Math.min(100, ((r?.destination_score ?? 0) / 23) * 100)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-mono-data mb-1">
                <span className="text-slate-300">Transfer Volume (Weight: 16%)</span>
                <span className="text-cyan-400">{r?.volume_score ?? 0} / 16.0</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-cyan-400 rounded-full"
                  style={{ width: `${Math.min(100, ((r?.volume_score ?? 0) / 16) * 100)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-mono-data mb-1">
                <span className="text-slate-300">User Risk Profile (Weight: 15%)</span>
                <span className="text-cyan-400">{r?.user_score ?? 0} / 15.0</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-cyan-400 rounded-full"
                  style={{ width: `${Math.min(100, ((r?.user_score ?? 0) / 15) * 100)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-mono-data mb-1">
                <span className="text-slate-300">Behavioral Anomaly (Weight: 8%)</span>
                <span className="text-cyan-400">{r?.behavior_score ?? 0} / 8.0</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-cyan-400 rounded-full"
                  style={{ width: `${Math.min(100, ((r?.behavior_score ?? 0) / 8) * 100)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-mono-data mb-1">
                <span className="text-slate-300">Device Trust Status (Weight: 5%)</span>
                <span className="text-cyan-400">{r?.device_score ?? 0} / 5.0</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-cyan-400 rounded-full"
                  style={{ width: `${Math.min(100, ((r?.device_score ?? 0) / 5) * 100)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-mono-data mb-1">
                <span className="text-slate-300">Temporal / Off-Hours (Weight: 5%)</span>
                <span className="text-cyan-400">{r?.time_score ?? 0} / 5.0</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-cyan-400 rounded-full"
                  style={{ width: `${Math.min(100, ((r?.time_score ?? 0) / 5) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Explainable Reasons */}
          <div className="pt-3 border-t border-slate-800/80">
            <span className="text-xs uppercase font-mono-data text-slate-400 block mb-2 font-semibold">
              Contributing Risk Factors:
            </span>
            <ul className="space-y-1.5 text-xs text-slate-300">
              {(r?.reason || []).map((reason, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-cyan-400">•</span>
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* AI Security Analyst Assessment */}
        <div className="p-5 rounded-xl border bg-[#111C2E] border-slate-800 space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Bot className="w-5 h-5 text-cyan-400" />
                <div>
                  <h3 className="text-sm font-semibold text-white">AI Security Analyst Assessment</h3>
                  <p className="text-xs text-slate-400">Contextual intelligence & recommended containment</p>
                </div>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded font-mono-data font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
                Confidence: {detail.ai_assessment?.confidence || 'HIGH'}
              </span>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 text-slate-200 leading-relaxed">
                {detail.ai_assessment?.summary}
              </div>

              <div>
                <span className="text-[11px] font-bold uppercase font-mono-data text-slate-400 block mb-1">
                  Threat Indicators:
                </span>
                <ul className="space-y-1 text-slate-300">
                  {(detail.ai_assessment?.why_risky || []).map((w, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-amber-400">⚠</span>
                      <span>{w}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <span className="text-[11px] font-bold uppercase font-mono-data text-slate-400 block mb-1">
                  Forensic Evidence Observed:
                </span>
                <ul className="space-y-1 text-slate-300">
                  {(detail.ai_assessment?.evidence || []).map((e, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-cyan-400">▸</span>
                      <span>{e}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-cyan-950/20 border border-cyan-900/60 mt-3">
            <span className="text-[11px] font-bold uppercase font-mono-data text-cyan-300 block mb-1">
              Recommended Containment Playbook:
            </span>
            <p className="text-xs text-slate-200">{detail.ai_assessment?.recommended_action}</p>
          </div>
        </div>
      </div>

      {/* Chronological Timeline & Analyst Notes Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Chronological Forensic Timeline */}
        <div className="p-5 rounded-xl border bg-[#111C2E] border-slate-800 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <Clock className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-white">Forensic Investigation Timeline</h3>
          </div>
          <div className="space-y-3 font-mono-data text-xs">
            {detail.timeline.map((entry, idx) => (
              <div key={idx} className="flex items-start gap-3 relative pl-4 border-l-2 border-cyan-800">
                <span className="absolute -left-[5px] top-1 h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_6px_#22d3ee]" />
                <div className="text-slate-500 text-[11px] whitespace-nowrap">
                  {new Date(entry.time).toLocaleTimeString()}
                </div>
                <div className="text-slate-200 font-sans">{entry.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Analyst Investigation Notes */}
        <div className="p-5 rounded-xl border bg-[#111C2E] border-slate-800 space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3 mb-3">
              <MessageSquare className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-semibold text-white">Analyst Investigation Journal</h3>
            </div>

            {/* Existing notes list */}
            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
              {detail.notes?.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-4 text-center">
                  No notes recorded yet. Add initial assessment findings below.
                </p>
              ) : (
                detail.notes.map((n) => (
                  <div key={n.id} className="p-3 rounded-lg border border-slate-800 bg-slate-900/60 text-xs">
                    <div className="flex items-center justify-between text-slate-400 mb-1 font-mono-data text-[10px]">
                      <span className="font-semibold text-cyan-400">{n.author_name}</span>
                      <span>{new Date(n.created_at).toLocaleString()}</span>
                    </div>
                    <p className="text-slate-200 leading-relaxed font-sans">{n.note}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* New note input form */}
          <form onSubmit={handleAddNote} className="pt-3 border-t border-slate-800">
            <div className="relative">
              <textarea
                rows={2}
                value={newNote}
                disabled={!canMutate || saving}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder={
                  canMutate
                    ? 'Log forensic findings, interview results, or containment steps...'
                    : 'Read-only journal: Analyst or Admin credentials required to append entries.'
                }
                className={`w-full p-2.5 text-xs rounded-lg border bg-slate-900 text-white placeholder-slate-500 border-slate-700 focus:border-cyan-400 outline-none resize-none ${
                  !canMutate ? 'opacity-60 cursor-not-allowed' : ''
                }`}
              />
              {canMutate && (
                <button
                  type="submit"
                  disabled={saving || !newNote.trim()}
                  className="absolute right-2 bottom-3 p-1.5 rounded-md bg-cyan-500 text-slate-950 hover:brightness-110 disabled:opacity-40 transition-all cursor-pointer"
                  title="Post Note"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      {/* Resolution Documentation Modal */}
      {showResolveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="max-w-md w-full rounded-xl border p-6 bg-[#0C1422] border-slate-800 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
              <h2 className="text-base font-bold text-white">Document Incident Resolution</h2>
            </div>
            <p className="text-xs text-slate-400">
              Provide closure rationale, remediations applied, and validation summary before transitioning status to {pendingStatus}.
            </p>
            <textarea
              rows={4}
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              placeholder="e.g. Employee verified legitimate project export authorized by Priya Shah. Endpoint agent inspected, no secondary copies discovered."
              className="w-full p-3 text-xs rounded-lg border bg-slate-900 text-white border-slate-700 focus:border-cyan-400 outline-none resize-none"
            />
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowResolveModal(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-mono-data text-slate-400 hover:text-white border border-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving || !resolutionNotes.trim()}
                onClick={handleConfirmResolution}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 text-slate-950 hover:brightness-110 disabled:opacity-50 font-mono-data"
              >
                {saving ? 'Closing...' : 'Confirm Resolution'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
