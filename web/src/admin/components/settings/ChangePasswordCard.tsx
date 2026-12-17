import React, { useState } from 'react';
import { KeyRound, Eye, EyeOff } from 'lucide-react';
import api from '../../services/api';

/** Lets the signed-in admin replace the initial password (POST /api/auth/change-password, bcrypt on the server). */
export const ChangePasswordCard: React.FC = () => {
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (next !== confirm) return setMsg({ ok: false, text: 'New password and confirmation do not match.' });
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,64}$/.test(next)) return setMsg({ ok: false, text: 'New password must be 8+ characters with letters and numbers.' });
    setBusy(true);
    try {
      const res = await api.post('/auth/change-password', { currentPassword: cur, newPassword: next });
      setMsg({ ok: true, text: res.data.message || 'Password updated successfully.' });
      setCur(''); setNext(''); setConfirm('');
    } catch (x: any) {
      setMsg({ ok: false, text: x.response?.data?.message || 'Could not change the password. Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  const field = 'w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-[#1b357f] outline-none';
  return (
    <form onSubmit={submit} className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
      <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
        <KeyRound className="w-4 h-4 text-sky-600" />
        Change Admin Password
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input type={show ? 'text' : 'password'} value={cur} onChange={(e) => setCur(e.target.value)} placeholder="Current password" autoComplete="current-password" className={field} />
        <input type={show ? 'text' : 'password'} value={next} onChange={(e) => setNext(e.target.value)} placeholder="New password" autoComplete="new-password" className={field} />
        <input type={show ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Confirm new password" autoComplete="new-password" className={field} />
      </div>
      <div className="flex items-center gap-3">
        <button disabled={busy || !cur || !next || !confirm} className="px-4 py-2 bg-[#1b357f] hover:bg-[#152a65] disabled:opacity-60 text-white text-xs font-bold rounded-lg">
          {busy ? 'Updating…' : 'Update password'}
        </button>
        <button type="button" onClick={() => setShow((v) => !v)} className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800">
          {show ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />} {show ? 'Hide' : 'Show'} passwords
        </button>
      </div>
      {msg && <p role="alert" className={`text-[11px] font-bold ${msg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{msg.text}</p>}
    </form>
  );
};
