import React, { useEffect, useState } from 'react';
import { AlertCircle, Lock, Eye, EyeOff, LogOut, Globe } from 'lucide-react';
import { firebaseReady } from '../../../site/lib/firebase';
import { watchAuth, adminSignIn, adminSignOut } from '../../../site/lib/jobsDb';

export const PageHeader: React.FC<{ title: string; subtitle?: string; actions?: React.ReactNode }> = ({ title, subtitle, actions }) => (
  <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wider text-[#00acd2] flex items-center gap-1.5">
        <Globe className="w-3.5 h-3.5" /> Website Edit
      </p>
      <h1 className="text-2xl font-extrabold text-slate-800">{title}</h1>
      {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
    </div>
    {actions && <div className="flex items-center gap-2">{actions}</div>}
  </div>
);

/**
 * Website Edit talks to the website's existing content store (Firebase). Access to that store is enforced by
 * Firebase Authentication + Firestore rules, so a Website CMS sign-in (same account as before) is needed once
 * per browser session. The page content is rendered only after that.
 */
export const WebsiteGate: React.FC<{ children: (user: { email: string; username: string }) => React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<any>(undefined); // undefined = checking, null = signed out

  useEffect(() => {
    if (!firebaseReady) return undefined;
    let off: any = () => {};
    watchAuth(setUser).then((u: any) => {
      off = u;
    });
    return () => off();
  }, []);

  if (!firebaseReady) {
    return (
      <div className="max-w-xl bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <AlertCircle className="w-6 h-6 text-amber-600 mb-2" />
        <h2 className="text-lg font-bold text-slate-800">Firebase is not connected yet</h2>
        <p className="text-sm text-slate-500 mt-1">
          Add the <b>VITE_FIREBASE_*</b> values to <code>web/.env</code> and restart the admin.
        </p>
      </div>
    );
  }
  if (user === undefined) return <p className="text-sm text-slate-500">Loading…</p>;
  if (!user) return <WebsiteSignIn />;

  return (
    <>
      <div className="flex items-center justify-between gap-3 mb-5 px-3 py-2 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-600">
        <span>
          Website content account: <b>{user.username}</b>
        </span>
        <button onClick={() => adminSignOut()} className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-red-600">
          <LogOut className="w-3.5 h-3.5" /> Disconnect
        </button>
      </div>
      {children(user)}
    </>
  );
};

const WebsiteSignIn: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await adminSignIn(username, password);
    } catch (x: any) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-[#1b357f]/10 text-[#1b357f] flex items-center justify-center">
          <Lock className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-800">Connect to the website content</h2>
          <p className="text-xs text-slate-500">Sign in with the website content account to edit careers and applications.</p>
        </div>
      </div>
      <div>
        <label htmlFor="ws-u" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Username</label>
        <input id="ws-u" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false}
          className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-[#1b357f] outline-none" />
      </div>
      <div>
        <label htmlFor="ws-p" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Password</label>
        <div className="relative">
          <input id="ws-p" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password"
            className="w-full pl-3 pr-10 py-2.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-[#1b357f] outline-none" />
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700">
            {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>
      {err && (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" /> {err}
        </div>
      )}
      <button disabled={busy || !username || !password}
        className="w-full py-2.5 bg-[#1b357f] hover:bg-[#152a65] disabled:opacity-60 text-white font-bold rounded-lg text-sm transition">
        {busy ? 'Connecting…' : 'Connect'}
      </button>
    </form>
  );
};
