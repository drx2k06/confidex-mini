import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Shield, Lock, Mail, User, Building, ArrowRight, AlertCircle, ArrowLeft } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const SHOW_DEMO_PROFILES = import.meta.env.DEV && import.meta.env.VITE_DEMO_MODE !== 'false';

export function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [department, setDepartment] = useState('Security Operations');
  const [role, setRole] = useState('SECURITY_ANALYST');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await register({
        name,
        email,
        password,
        department,
        role,
      });
      navigate('/dashboard');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Registration failed. Try using another email.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden" style={{ background: '#080D18' }}>
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#111C2E_1px,transparent_1px),linear-gradient(to_bottom,#111C2E_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] opacity-30" />
      <div className="relative w-full max-w-md z-10">
        <div className="text-center mb-6">
          <Link to="/login" className="inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:underline mb-4 font-mono-data">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
          </Link>
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 shadow-xl shadow-cyan-500/20 mb-3 border border-cyan-400/30">
            <Shield className="w-6 h-6 text-slate-950 fill-current" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white">Create Analyst Account</h1>
          <p className="text-xs text-slate-400 mt-1">Register new credentials for the CONFIDEX SOC console</p>
        </div>

        <div className="rounded-xl border p-6 shadow-2xl backdrop-blur-xl" style={{ background: 'rgba(17, 28, 46, 0.85)', borderColor: '#1E293B' }}>
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-950/40 border border-red-800/80 flex items-start gap-2.5 text-xs text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border bg-slate-900/80 text-white placeholder-slate-500 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 outline-none"
                  style={{ borderColor: '#1E293B' }}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex.rivera@confidex.soc"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border bg-slate-900/80 text-white placeholder-slate-500 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 outline-none"
                  style={{ borderColor: '#1E293B' }}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Department</label>
              <div className="relative">
                <Building className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Security Operations"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border bg-slate-900/80 text-white placeholder-slate-500 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 outline-none"
                  style={{ borderColor: '#1E293B' }}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Assigned SOC Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border bg-slate-900/80 text-white focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 outline-none"
                style={{ borderColor: '#1E293B' }}
              >
                <option value="SECURITY_ANALYST">Security Analyst</option>
                <option value="VIEWER">Auditor / Viewer</option>
              </select>
              <p className="text-[10px] text-slate-500 mt-1">
                Administrator accounts must be provisioned by an existing Administrator.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border bg-slate-900/80 text-white placeholder-slate-500 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 outline-none"
                  style={{ borderColor: '#1E293B' }}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-4 py-2.5 px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 hover:brightness-110 shadow-lg shadow-cyan-500/20 disabled:opacity-50 transition-all cursor-pointer"
            >
              {loading ? 'Creating Account...' : 'Register & Enter SOC'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative" style={{ background: '#080D18' }}>
      <div className="max-w-md w-full rounded-xl border p-6 text-center backdrop-blur-xl" style={{ background: 'rgba(17, 28, 46, 0.85)', borderColor: '#1E293B' }}>
        <Shield className="w-10 h-10 text-cyan-400 mx-auto mb-3" />
        <h2 className="text-base font-bold text-white mb-2">Password Recovery</h2>
        <p className="text-xs text-slate-400 leading-relaxed mb-6">
          {SHOW_DEMO_PROFILES
            ? 'In local development / academic mode, use one of the seeded demo accounts below or contact your security administrator.'
            : 'Self-service password resets are disabled for SOC security compliance. Contact your CONFIDEX Security Administrator to reset credentials or rotate access keys.'}
        </p>
        {SHOW_DEMO_PROFILES && (
          <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 text-xs text-slate-300 text-left font-mono-data mb-6">
            Default Admin: admin@confidex.soc / Admin@123<br />
            Default Analyst: analyst@confidex.soc / Analyst@123
          </div>
        )}
        <Link
          to="/login"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-cyan-500 text-slate-950 hover:brightness-110"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Return to Login
        </Link>
      </div>
    </div>
  );
}
