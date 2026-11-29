import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Shield, Lock, Mail, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const SHOW_DEMO_PROFILES = import.meta.env.DEV && import.meta.env.VITE_DEMO_MODE !== 'false';

export function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Authentication failed. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  }

  function fillCredentials(demoEmail: string, demoPass: string) {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError(null);
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden" style={{ background: '#080D18' }}>
      {/* Background cyber grid & glow effects */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#111C2E_1px,transparent_1px),linear-gradient(to_bottom,#111C2E_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] opacity-30" />
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-md z-10">
        {/* Logo and Tagline */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 shadow-xl shadow-cyan-500/20 mb-4 border border-cyan-400/30">
            <Shield className="w-8 h-8 text-slate-950 fill-current" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">CONFIDEX</h1>
          <p className="text-xs uppercase tracking-widest text-cyan-400 font-mono-data mt-1">
            Context-Aware Data Exfiltration Defense
          </p>
          <p className="text-xs text-slate-400 mt-2">
            "Intelligence Behind Every Data Movement"
          </p>
        </div>

        {/* Login Panel */}
        <div className="rounded-xl border p-6 shadow-2xl backdrop-blur-xl" style={{ background: 'rgba(17, 28, 46, 0.85)', borderColor: '#1E293B' }}>
          <div className="mb-6 border-b pb-4" style={{ borderColor: '#1E293B' }}>
            <h2 className="text-base font-semibold text-white">SOC Portal Sign In</h2>
            <p className="text-xs text-slate-400 mt-1">Authenticate to access monitoring and incident control</p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-950/40 border border-red-800/80 flex items-start gap-2.5 text-xs text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">SOC Identity / Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="analyst@confidex.soc"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border bg-slate-900/80 text-white placeholder-slate-500 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 outline-none transition-all"
                  style={{ borderColor: '#1E293B' }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-300">Access Key / Password</label>
                <Link to="/forgot-password" className="text-[11px] text-cyan-400 hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border bg-slate-900/80 text-white placeholder-slate-500 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 outline-none transition-all"
                  style={{ borderColor: '#1E293B' }}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2.5 px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 hover:brightness-110 shadow-lg shadow-cyan-500/20 disabled:opacity-50 transition-all cursor-pointer"
            >
              {loading ? (
                <span>Authenticating with SOC...</span>
              ) : (
                <>
                  <span>Sign In to Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* 1-Click Demo Credentials (Development Only — tree-shaken in production builds) */}
          {SHOW_DEMO_PROFILES && (
            <div className="mt-6 pt-5 border-t" style={{ borderColor: '#1E293B' }}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] uppercase tracking-wider font-mono-data text-slate-400">
                  1-Click Demo Profiles
                </span>
                <span className="text-[10px] text-cyan-400 font-mono-data">DEV / ACADEMIC MODE</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono-data">
                <button
                  type="button"
                  onClick={() => fillCredentials('admin@confidex.soc', 'Admin@123')}
                  className="p-2 rounded border text-left bg-slate-900/60 hover:bg-slate-800/80 border-slate-800 text-slate-300 hover:text-cyan-400 transition-colors"
                >
                  <div className="font-semibold text-[11px] text-white">Administrator</div>
                  <div className="text-[10px] text-slate-500">admin@confidex.soc</div>
                </button>
                <button
                  type="button"
                  onClick={() => fillCredentials('analyst@confidex.soc', 'Analyst@123')}
                  className="p-2 rounded border text-left bg-slate-900/60 hover:bg-slate-800/80 border-slate-800 text-slate-300 hover:text-cyan-400 transition-colors"
                >
                  <div className="font-semibold text-[11px] text-white">SOC Analyst</div>
                  <div className="text-[10px] text-slate-500">analyst@confidex.soc</div>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer info */}
        <p className="text-center text-[11px] text-slate-500 mt-6">
          Need an account?{' '}
          <Link to="/register" className="text-cyan-400 hover:underline">
            Register Analyst Access
          </Link>
        </p>
      </div>
    </div>
  );
}
