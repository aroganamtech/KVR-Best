import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ShieldCheck, User, Lock, ArrowRight, Eye, EyeOff, AlertCircle } from 'lucide-react';

/** Admin login, served at /kvradmin. Server-side authentication only; no credentials live in this file. */
export const Login: React.FC = () => {
  const { login, user, isLoading: checking } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  if (!checking && user) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError('Enter your username and password.');
      return;
    }
    setIsLoading(true);
    const res = await login(username, password);
    setIsLoading(false);

    if (res.success) {
      navigate('/dashboard');
    } else {
      setPassword('');
      setError(res.message || 'Invalid username or password.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0b1636] via-[#102357] to-[#004e7a] flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-2xl shadow-2xl p-6 sm:p-8 border border-slate-200">
          <div className="flex flex-col items-center mb-6">
            <img
              src={`/kvradmin/logo.png`}
              alt="KVR BEST - THE IFMS COMPANY"
              className="h-20 max-w-[280px] w-auto object-contain mb-3"
            />
            <h1 className="text-lg font-extrabold text-[#1b357f]">Administrator Sign-in</h1>
            <p className="text-xs text-slate-500 mt-1">KVR BEST admin dashboard</p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg font-medium leading-relaxed flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-px" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="kvr-username" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="kvr-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  autoFocus
                  placeholder="Enter your username"
                  className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 focus:ring-2 focus:ring-[#1b357f] focus:border-[#1b357f] outline-none transition"
                />
              </div>
            </div>

            <div>
              <label htmlFor="kvr-password" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="kvr-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="w-full pl-9 pr-10 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 focus:ring-2 focus:ring-[#1b357f] focus:border-[#1b357f] outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 bg-gradient-to-r from-[#1b357f] via-[#20409a] to-[#00acd2] text-white font-bold rounded-lg text-sm hover:opacity-95 disabled:opacity-60 shadow-md shadow-blue-900/20 flex items-center justify-center space-x-2 transition"
            >
              <span>{isLoading ? 'Signing in…' : 'Login'}</span>
              {!isLoading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-100 text-center">
            <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#00acd2]" />
              KVR BEST · Integrated Facility Management System
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
