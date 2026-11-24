import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ShieldAlert,
  Activity,
  AlertTriangle,
  Sliders,
  Laptop,
  Users,
  BarChart3,
  FileSpreadsheet,
  FileText,
  ClipboardList,
  Settings,
  Bell,
  LogOut,
  Sparkles,
  ChevronRight,
  Radio,
  CheckCircle2,
  ExternalLink,
  Shield,
  Layers,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { api, type NotificationItem, type Overview } from '../lib/api';

export interface NavItem {
  path: string;
  label: string;
  icon: any;
  hasBadge?: boolean;
  accent?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { path: '/dashboard', label: 'SOC Dashboard', icon: Activity },
  { path: '/live-monitoring', label: 'Live Monitoring', icon: Radio },
  { path: '/incidents', label: 'Incidents', icon: AlertTriangle, hasBadge: true },
  { path: '/risk-analysis', label: 'Risk Analysis', icon: ShieldAlert },
  { path: '/policies', label: 'Detection Policies', icon: Sliders },
  { path: '/assets', label: 'Asset Inventory', icon: Laptop },
  { path: '/users', label: 'User Risk Profiles', icon: Users },
  { path: '/analytics', label: 'Security Analytics', icon: BarChart3 },
  { path: '/reports', label: 'Compliance Reports', icon: FileSpreadsheet },
  { path: '/simulation', label: 'Simulation Center', icon: Sparkles, accent: true },
  { path: '/audit-logs', label: 'Audit Trail', icon: ClipboardList },
  { path: '/settings', label: 'System Settings', icon: Settings },
];

export function Layout({
  children,
  connected,
}: {
  children: React.ReactNode;
  connected: boolean;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [overview, setOverview] = useState<Overview | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  async function loadData() {
    try {
      const [ov, notifs] = await Promise.all([
        api.overview(),
        api.notifications(20),
      ]);
      setOverview(ov);
      setNotifications(notifs);
      setUnreadCount(notifs.filter((n) => !n.is_read).length);
    } catch {
      // ignore transient load errors
    }
  }

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 6000);
    return () => clearInterval(interval);
  }, []);

  async function handleMarkAllRead() {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  }

  async function handleNotificationClick(n: NotificationItem) {
    if (!n.is_read) {
      await api.markNotificationRead(n.id);
      setNotifications((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, is_read: true } : item))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
    setShowNotifications(false);
    if (n.incident_id) {
      navigate(`/incidents/${n.incident_id}`);
    } else {
      navigate('/incidents');
    }
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden" style={{ background: 'var(--bg)' }}>
      {/* Sidebar */}
      <aside
        className="flex w-64 shrink-0 flex-col border-r z-20"
        style={{ borderColor: 'var(--border)', background: 'var(--sidebar)' }}
      >
        {/* Brand Header */}
        <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
          <Link to="/dashboard" className="flex items-center gap-3 group">
            <div
              className="h-9 w-9 rounded-lg flex items-center justify-center font-mono-data font-bold text-sm shadow-lg transition-transform group-hover:scale-105"
              style={{
                background: 'linear-gradient(135deg, #22D3EE, #0284C7)',
                color: '#080D18',
                boxShadow: '0 0 15px rgba(34, 211, 238, 0.3)',
              }}
            >
              <Shield className="w-5 h-5 fill-current" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-base font-bold tracking-tight text-white">CONFIDEX</span>
                <span className="text-[9px] px-1.5 py-0.2 rounded font-mono-data font-semibold bg-cyan-950 text-cyan-400 border border-cyan-800">
                  SOC v1.0
                </span>
              </div>
              <p className="text-[10px] leading-tight" style={{ color: 'var(--text-dim)' }}>
                Intelligence Behind Every Movement
              </p>
            </div>
          </Link>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-1">
          <div className="px-3 py-1 text-[10px] uppercase font-mono-data tracking-wider text-slate-500">
            Monitoring & Operations
          </div>
          {NAV_ITEMS.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const isActive =
              location.pathname === item.path ||
              (item.path === '/incidents' && location.pathname.startsWith('/incidents'));

            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium transition-all group ${
                  isActive
                    ? 'text-cyan-400 bg-cyan-950/40 border border-cyan-800/60 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon
                    className={`w-4 h-4 transition-colors ${
                      isActive ? 'text-cyan-400' : 'text-slate-400 group-hover:text-slate-200'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>
                {item.hasBadge && (overview?.active_incidents ?? 0) > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-mono-data rounded-full font-bold bg-red-950 text-red-400 border border-red-800 animate-pulse">
                    {overview?.active_incidents}
                  </span>
                )}
              </Link>
            );
          })}

          <div className="pt-3 px-3 py-1 text-[10px] uppercase font-mono-data tracking-wider text-slate-500">
            Assets & Intelligence
          </div>
          {NAV_ITEMS.slice(5, 9).map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;

            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium transition-all group ${
                  isActive
                    ? 'text-cyan-400 bg-cyan-950/40 border border-cyan-800/60 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon
                    className={`w-4 h-4 transition-colors ${
                      isActive ? 'text-cyan-400' : 'text-slate-400 group-hover:text-slate-200'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>
              </Link>
            );
          })}

          <div className="pt-3 px-3 py-1 text-[10px] uppercase font-mono-data tracking-wider text-slate-500">
            System & Simulator
          </div>
          {NAV_ITEMS.slice(9).map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;

            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium transition-all group ${
                  item.accent
                    ? isActive
                      ? 'text-cyan-300 bg-cyan-900/50 border border-cyan-500 font-semibold shadow-md'
                      : 'text-cyan-400 bg-cyan-950/30 border border-cyan-900/60 hover:bg-cyan-900/40'
                    : isActive
                    ? 'text-cyan-400 bg-cyan-950/40 border border-cyan-800/60 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon
                    className={`w-4 h-4 transition-colors ${
                      item.accent
                        ? 'text-cyan-400'
                        : isActive
                        ? 'text-cyan-400'
                        : 'text-slate-400 group-hover:text-slate-200'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>
                {item.accent && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded font-mono-data font-semibold bg-cyan-500/20 text-cyan-300">
                    DEMO
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer: System Status */}
        <div
          className="p-3 border-t text-[11px] font-mono-data flex flex-col gap-2"
          style={{ borderColor: 'var(--border)', background: 'rgba(8, 13, 24, 0.6)' }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  connected ? 'bg-emerald-400 shadow-[0_0_8px_#22c55e]' : 'bg-red-400 animate-ping'
                }`}
              />
              <span className="text-slate-300 text-[11px]">
                {connected ? 'WS Feed Live' : 'Reconnecting…'}
              </span>
            </div>
            <span className="text-[10px] text-slate-500">PORT 8000</span>
          </div>
          <div className="text-[10px] text-slate-500 leading-tight">
            Academic Prototype · Simulated Telemetry
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top SOC Bar */}
        <header
          className="h-14 shrink-0 flex items-center justify-between px-6 border-b z-10"
          style={{ borderColor: 'var(--border)', background: 'var(--panel)' }}
        >
          {/* Left: Quick System Posture */}
          <div className="flex items-center gap-4 text-xs font-mono-data">
            <div className="flex items-center gap-2 px-2.5 py-1 rounded bg-slate-900 border border-slate-800">
              <span className="text-slate-400">DEFENSE POSTURE:</span>
              <span
                className={`font-semibold ${
                  (overview?.critical_incidents ?? 0) > 0 ? 'text-red-400 animate-pulse' : 'text-emerald-400'
                }`}
              >
                {overview?.posture_status || 'MONITORING'}
              </span>
            </div>

            <div className="hidden lg:flex items-center gap-3 text-slate-400">
              <span>
                Endpoints Online:{' '}
                <span className="text-white font-semibold">
                  {overview?.endpoints_online ?? 0}/{overview?.monitored_devices ?? 0}
                </span>
              </span>
              <span>•</span>
              <span>
                Monitored Files:{' '}
                <span className="text-cyan-400 font-semibold">{overview?.protected_files ?? 0}</span>
              </span>
            </div>
          </div>

          {/* Right: Actions, Notifications, User Profile */}
          <div className="flex items-center gap-3">
            {/* Quick Demo Simulator CTA */}
            <Link
              to="/simulation"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-gradient-to-r from-cyan-500/20 to-blue-500/20 text-cyan-300 border border-cyan-500/40 hover:border-cyan-400 hover:shadow-[0_0_15px_rgba(34,211,238,0.25)] transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Simulate Attack</span>
            </Link>

            {/* Notification Bell */}
            <div className="relative">
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative p-2 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
                title="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 h-4 min-w-[16px] px-1 rounded-full text-[9px] font-bold font-mono-data bg-red-500 text-white flex items-center justify-center animate-bounce">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Notification Drawer Popover */}
              {showNotifications && (
                <div
                  className="absolute right-0 mt-2 w-80 rounded-lg shadow-2xl border z-50 overflow-hidden"
                  style={{ background: 'var(--panel-raised)', borderColor: 'var(--border)' }}
                >
                  <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-white">Security Alerts</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded font-mono-data bg-slate-800 text-slate-400">
                        {unreadCount} unread
                      </span>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        className="text-[11px] text-cyan-400 hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y" style={{ borderColor: 'var(--border)' }}>
                    {notifications.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500">
                        No notifications received.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => handleNotificationClick(n)}
                          className={`p-3 text-xs cursor-pointer transition-colors hover:bg-slate-800/50 ${
                            !n.is_read ? 'bg-cyan-950/20' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-slate-200">{n.title}</span>
                            {!n.is_read && (
                              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shrink-0 mt-1" />
                            )}
                          </div>
                          <p className="mt-1 text-[11px] text-slate-400 line-clamp-2">{n.message}</p>
                          <span className="mt-1 block text-[10px] font-mono-data text-slate-500">
                            {new Date(n.created_at).toLocaleTimeString()}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Pill & Logout */}
            <div className="flex items-center gap-2 pl-2 border-l" style={{ borderColor: 'var(--border)' }}>
              <div className="text-right">
                <div className="text-xs font-semibold text-white">{user?.name || 'SOC Analyst'}</div>
                <div className="flex items-center justify-end gap-1">
                  <span className="text-[10px] font-mono-data text-cyan-400 font-medium">
                    {user?.role || 'ANALYST'}
                  </span>
                </div>
              </div>
              <button
                onClick={logout}
                className="p-1.5 rounded-md text-slate-400 hover:text-red-400 hover:bg-red-950/30 transition-colors"
                title="Sign out of SOC"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Page Content Body */}
        <main className="flex-1 overflow-y-auto p-6" style={{ background: 'var(--bg)' }}>
          {children}
        </main>
      </div>
    </div>
  );
}
