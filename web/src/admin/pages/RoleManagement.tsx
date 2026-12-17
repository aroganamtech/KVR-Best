import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserAvatar } from '../components/ui/UserAvatar';
import {
  Users,
  UserCog,
  UserCheck,
  UserX,
  Briefcase,
  Search,
  Plus,
  Eye,
  Pencil,
  KeyRound,
  Power,
  ChevronLeft,
  ChevronRight,
  X,
  Copy,
  Check,
  Loader2,
  ShieldCheck,
  Trash2,
  Network,
} from 'lucide-react';
import api from '../services/api';
import { UserFormModal } from '../components/roleManagement/UserFormModal';

interface Summary { total: number; hr: number; managers?: number; supervisors: number; employees: number; active: number; inactive: number }
interface Pagination { page: number; limit: number; total: number; pages: number }

const ROLE_STYLE: Record<string, string> = {
  HR: 'bg-blue-50 text-blue-700 border-blue-200',
  Manager: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Supervisor: 'bg-teal-50 text-teal-700 border-teal-200',
  Employee: 'bg-purple-50 text-purple-700 border-purple-200',
};

export const RoleManagement: React.FC = () => {
  const navigate = useNavigate();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [pg, setPg] = useState<Pagination>({ page: 1, limit: 10, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [role, setRole] = useState('');
  const [district, setDistrict] = useState('');
  const [shopId, setShopId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [districts, setDistricts] = useState<string[]>([]);
  const [shops, setShops] = useState<any[]>([]);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editUser, setEditUser] = useState<any | null>(null);
  const [viewUser, setViewUser] = useState<any | null>(null);
  const [confirm, setConfirm] = useState<{ user: any; to: 'ACTIVE' | 'INACTIVE' } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<any | null>(null);
  const [resetFor, setResetFor] = useState<any | null>(null);
  const [resetResult, setResetResult] = useState<{ username: string; password: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState('');
  const seq = useRef(0);

  const say = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const loadSummary = () => api.get('/role-management/summary').then((r) => setSummary(r.data.summary)).catch(() => undefined);

  const loadUsers = useCallback(async () => {
    const id = ++seq.current;
    setLoading(true);
    try {
      const r = await api.get('/role-management/users', {
        params: { search: debounced || undefined, role: role || undefined, district: district || undefined, shopId: shopId || undefined, status: status || undefined, page, limit: 10 },
      });
      if (id === seq.current) { setUsers(r.data.users); setPg(r.data.pagination); }
    } catch (e: any) {
      say('err', e.response?.data?.message || 'Failed to load users');
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [debounced, role, district, shopId, status, page]);

  useEffect(() => { loadUsers(); }, [loadUsers]);
  useEffect(() => {
    loadSummary();
    api.get('/role-management/options').then((r) => { setDistricts(r.data.districts); setShops(r.data.shops); }).catch(() => undefined);
  }, []);

  const refresh = () => { loadUsers(); loadSummary(); };

  const openView = async (u: any) => {
    setViewUser(u);
    try { const r = await api.get(`/role-management/users/${u.id}`); setViewUser(r.data.user); } catch { /* keep summary row */ }
  };

  const openEdit = async (u: any) => {
    setEditUser(u);
    setFormOpen(true);
    try {
      const r = await api.get(`/role-management/users/${u.id}`);
      if (r.data?.user) setEditUser(r.data.user);
    } catch {
      /* keep row */
    }
  };

  const changeStatus = async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      const r = await api.post(`/role-management/users/${confirm.user.id}/status`, { status: confirm.to });
      say('ok', r.data.message + (r.data.dependents ? ` — ${r.data.dependents} dependent active account(s) remain assigned.` : ''));
      setConfirm(null);
      refresh();
    } catch (e: any) {
      say('err', e.response?.data?.message || 'Could not update status');
    } finally { setBusy(false); }
  };

  const doDelete = async () => {
    if (!deleteConfirm) return;
    setBusy(true);
    try {
      await api.delete(`/role-management/users/${deleteConfirm.id}`);
      say('ok', `Account ${deleteConfirm.username} (${deleteConfirm.name}) deleted permanently from database.`);
      setDeleteConfirm(null);
      refresh();
    } catch (e: any) {
      say('err', e.response?.data?.message || 'Could not delete user account');
    } finally {
      setBusy(false);
    }
  };

  const doReset = async () => {
    if (!resetFor) return;
    setBusy(true);
    try {
      const r = await api.post(`/role-management/users/${resetFor.id}/reset-password`, {});
      setResetResult(r.data.credentials);
      refresh();
    } catch (e: any) {
      say('err', e.response?.data?.message || 'Could not reset password');
      setResetFor(null);
    } finally { setBusy(false); }
  };

  const copy = async (k: string, t: string) => {
    try { await navigator.clipboard.writeText(t); setCopied(k); setTimeout(() => setCopied(''), 1500); } catch { /* blocked */ }
  };

  const cards = [
    { label: 'Total Users', value: summary?.total, icon: Users, tone: 'bg-slate-100 text-slate-700' },
    { label: 'Total HR', value: summary?.hr, icon: UserCog, tone: 'bg-blue-100 text-blue-700' },
    { label: 'Total Managers', value: summary?.managers, icon: UserCog, tone: 'bg-indigo-100 text-indigo-700' },
    { label: 'Total Supervisors', value: summary?.supervisors, icon: ShieldCheck, tone: 'bg-teal-100 text-teal-700' },
    { label: 'Total Employees', value: summary?.employees, icon: Briefcase, tone: 'bg-purple-100 text-purple-700' },
    { label: 'Active Users', value: summary?.active, icon: UserCheck, tone: 'bg-emerald-100 text-emerald-700' },
    { label: 'Inactive Users', value: summary?.inactive, icon: UserX, tone: 'bg-rose-100 text-rose-700' },
  ];

  const sel = 'px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white outline-none focus:ring-2 focus:ring-[#1b357f]';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Role Management</h1>
          <p className="text-sm text-slate-500">Create HR, Manager, Supervisor and Employee accounts and manage the HR → Manager → Supervisor → Employee hierarchy.</p>
        </div>
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={() => navigate('/role-management/role-map')}
            className="flex items-center space-x-2 px-4 py-2 bg-white border border-slate-200 text-[#1b357f] text-xs font-bold rounded-lg hover:bg-blue-50 hover:border-blue-300 shadow-xs transition cursor-pointer"
          >
            <Network className="w-4 h-4" />
            <span>Role Map</span>
          </button>
          <button onClick={() => { setEditUser(null); setFormOpen(true); }} className="flex items-center space-x-2 px-4 py-2 bg-[#1b357f] text-white text-xs font-bold rounded-lg hover:opacity-95 shadow-sm transition cursor-pointer">
            <Plus className="w-4 h-4" /><span>Add Role / Create User</span>
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
        {cards.map((c) => (
          <div key={c.label} className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center mb-3 ${c.tone}`}><c.icon className="w-5 h-5" /></div>
            <p className="text-2xl font-black text-slate-900">{c.value ?? '–'}</p>
            <p className="text-[11px] font-semibold text-slate-500">{c.label}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, username, email, phone, employee ID…" className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-[#1b357f]" />
        </div>
        <select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} className={sel}>
          <option value="">All Roles</option><option value="HR">HR</option><option value="MANAGER">Manager</option><option value="SUPERVISOR">Supervisor</option><option value="EMPLOYEE">Employee</option>
        </select>
        <select value={district} onChange={(e) => { setDistrict(e.target.value); setPage(1); }} className={sel}>
          <option value="">All Districts</option>{districts.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select value={shopId} onChange={(e) => { setShopId(e.target.value); setPage(1); }} className={`${sel} max-w-[180px]`}>
          <option value="">All Shops</option>{shops.map((s) => <option key={s.id} value={s.id}>{s.shopCode} · {s.name}</option>)}
        </select>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={sel}>
          <option value="">All Status</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                {['Employee ID', 'Employee Name', 'Username', 'Role', 'Phone', 'District', 'Assigned HR', 'Shop', 'Status', 'Actions'].map((h) => (
                  <th key={h} className={`p-3.5 whitespace-nowrap ${h === 'Actions' ? 'text-right' : ''}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={10} className="p-10 text-center text-slate-400"><Loader2 className="w-5 h-5 animate-spin inline mr-2" />Loading users…</td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={10} className="p-10 text-center text-slate-400">No users match the selected criteria.</td></tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50 transition">
                    <td className="p-3.5 font-mono font-semibold text-slate-700 whitespace-nowrap">{u.employeeCode || u.supervisorCode || '—'}</td>
                    <td className="p-3.5">
                      <div className="flex items-center space-x-3">
                        <UserAvatar record={u} name={u.name} size="sm" />
                        <div>
                          <p className="font-bold text-slate-800">{u.name}</p>
                          <p className="text-[11px] text-slate-400">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5 font-mono text-slate-700">{u.username}</td>
                    <td className="p-3.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${ROLE_STYLE[u.roleLabel] || ''}`}>{u.roleLabel}</span>
                      {u.assignmentType && <span className="ml-1 text-[10px] text-slate-400">{u.assignmentType === 'MARKETING' ? 'Marketing' : 'Shop'}</span>}
                    </td>
                    <td className="p-3.5 whitespace-nowrap">{u.phone || '—'}</td>
                    <td className="p-3.5">{u.district || '—'}</td>
                    <td className="p-3.5">{u.assignedHr?.name || '—'}</td>
                    <td className="p-3.5 max-w-[210px]" title={u.shops?.map((s: any) => `${s.shopCode} · ${s.name}`).join(', ')}>
                      {u.shops && u.shops.length > 1 ? (
                        <div className="flex flex-col">
                          <span className="font-semibold text-slate-800 text-xs truncate">
                            {u.shops[0]?.name}
                          </span>
                          <span className="text-[10px] text-sky-700 font-medium">
                            +{u.shops.length - 1} more shop{u.shops.length > 2 ? 's' : ''} ({u.shops.map((s: any) => s.shopCode).join(', ')})
                          </span>
                        </div>
                      ) : u.shops && u.shops.length === 1 ? (
                        <span className="truncate block">{u.shops[0].name}</span>
                      ) : u.marketingLocation ? (
                        <span>📍 {u.marketingLocation.name}</span>
                      ) : (
                        <span className="text-slate-400 italic">—</span>
                      )}
                    </td>
                    <td className="p-3.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${u.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>{u.status === 'ACTIVE' ? 'Active' : 'Inactive'}</span>
                      {u.mustChangePassword && <p className="text-[10px] text-amber-600 mt-0.5">Temp password</p>}
                    </td>
                    <td className="p-3.5 text-right whitespace-nowrap space-x-1">
                      <button onClick={() => openView(u)} title="View" className="p-1.5 text-slate-500 hover:text-sky-700"><Eye className="w-4 h-4" /></button>
                      <button onClick={() => openEdit(u)} title="Edit" className="p-1.5 text-slate-500 hover:text-sky-700"><Pencil className="w-4 h-4" /></button>
                      <button onClick={() => { setResetFor(u); setResetResult(null); }} title="Reset Password" className="p-1.5 text-slate-500 hover:text-amber-600"><KeyRound className="w-4 h-4" /></button>
                      <button
                        onClick={() => setConfirm({ user: u, to: u.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' })}
                        title={u.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        className={`p-1.5 ${u.status === 'ACTIVE' ? 'text-slate-500 hover:text-amber-600' : 'text-emerald-600 hover:text-emerald-800'}`}
                      ><Power className="w-4 h-4" /></button>
                      <button
                        onClick={() => setDeleteConfirm(u)}
                        title="Delete permanently"
                        className="p-1.5 text-slate-500 hover:text-rose-600"
                      ><Trash2 className="w-4 h-4" /></button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 text-xs text-slate-500">
          <span>{pg.total} user{pg.total === 1 ? '' : 's'} · Page {pg.page} of {pg.pages}</span>
          <div className="flex items-center space-x-1">
            <button disabled={pg.page <= 1} onClick={() => setPage((p) => p - 1)} className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50"><ChevronLeft className="w-4 h-4" /></button>
            <button disabled={pg.page >= pg.pages} onClick={() => setPage((p) => p + 1)} className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50"><ChevronRight className="w-4 h-4" /></button>
          </div>
        </div>
      </div>

      {formOpen && (
        <UserFormModal
          user={editUser}
          onClose={() => { setFormOpen(false); setEditUser(null); }}
          onSaved={() => { refresh(); if (editUser) say('ok', 'Account updated'); }}
        />
      )}

      {/* View */}
      {viewUser && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <UserAvatar record={viewUser} name={viewUser.name} size="md" />
                <div><h3 className="font-black text-slate-900">{viewUser.name}</h3><p className="text-xs text-slate-500">{viewUser.roleLabel} · <span className="font-mono">{viewUser.username}</span></p></div>
              </div>
              <button onClick={() => setViewUser(null)} className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 text-sm space-y-1">
              {[
                ['Employee ID', viewUser.employeeCode || viewUser.supervisorCode],
                ['Email', viewUser.email], ['Phone', viewUser.phone],
                ['Location', [viewUser.district, viewUser.state, viewUser.country, viewUser.pinCode].filter(Boolean).join(', ')],
                ['Assigned HR', viewUser.assignedHr?.name],
                [
                  'Assigned Manager',
                  viewUser.assignedManager
                    ? `${viewUser.assignedManager.name}${viewUser.assignedManager.username ? ` (@${viewUser.assignedManager.username})` : ''}`
                    : '',
                ],
                ['Supervisor', viewUser.supervisor?.fullName],
                ['Shop(s)', viewUser.shops?.map((s: any) => `${s.shopCode} · ${s.name}`).join(', ')],
                ['Marketing Location', viewUser.marketingLocation ? `${viewUser.marketingLocation.name} (${viewUser.marketingLocation.pinCode})` : ''],
                ['Status', viewUser.status], ['Last Login', viewUser.lastLoginAt ? new Date(viewUser.lastLoginAt).toLocaleString() : 'Never'],
                ['Created', viewUser.createdAt ? new Date(viewUser.createdAt).toLocaleString() : ''],
              ].map(([k, v]) => (
                <div key={k as string} className="flex justify-between gap-4 py-1.5 border-b border-slate-100"><span className="text-slate-500">{k}</span><span className="font-semibold text-right break-words max-w-[60%]">{(v as string) || '—'}</span></div>
              ))}
              {viewUser.team && (
                <div className="pt-3">
                  <p className="text-xs font-black text-slate-500 uppercase tracking-wider mb-1">
                    {viewUser.role === 'HR'
                      ? `Managers & Supervisors (${viewUser.team.length}) · Employees ${viewUser.employeeCount ?? 0}`
                      : viewUser.role === 'MANAGER'
                        ? `Supervisors (${viewUser.team.length}) · Employees ${viewUser.employeeCount ?? 0}`
                        : `Team (${viewUser.team.length})`}
                  </p>
                  {viewUser.team.length === 0 ? <p className="text-xs text-slate-400">No one assigned yet.</p> : viewUser.team.map((t: any) => <p key={t.id} className="text-xs text-slate-700 py-0.5">{t.name} <span className="text-slate-400">· {t.code}</span></p>)}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Activate / deactivate */}
      {confirm && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl p-5 space-y-4">
            <h3 className="font-black text-slate-900">{confirm.to === 'ACTIVE' ? 'Activate' : 'Deactivate'} account?</h3>
            <p className="text-sm text-slate-600">
              {confirm.to === 'INACTIVE'
                ? `${confirm.user.name} (${confirm.user.username}) will be signed out and blocked from logging in until re-activated.`
                : `${confirm.user.name} (${confirm.user.username}) will be able to log in again.`}
            </p>
            <div className="flex justify-end space-x-2">
              <button onClick={() => setConfirm(null)} className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-lg">Cancel</button>
              <button onClick={changeStatus} disabled={busy} className={`px-4 py-2 text-sm font-bold text-white rounded-lg disabled:opacity-60 ${confirm.to === 'ACTIVE' ? 'bg-emerald-600' : 'bg-rose-600'}`}>{busy ? 'Working…' : confirm.to === 'ACTIVE' ? 'Activate' : 'Deactivate'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl p-5 space-y-4">
            <h3 className="font-black text-slate-900 text-rose-600">Delete Account Permanently?</h3>
            <p className="text-sm text-slate-600">
              Are you sure you want to permanently delete <b>{deleteConfirm.name}</b> ({deleteConfirm.username})?
              This will remove the user, their employee/supervisor record, and unassign all shifts from the database.
            </p>
            <div className="flex justify-end space-x-2">
              <button onClick={() => setDeleteConfirm(null)} className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-lg">Cancel</button>
              <button onClick={doDelete} disabled={busy} className="px-4 py-2 text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg disabled:opacity-60">{busy ? 'Deleting…' : 'Delete Permanently'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Reset password */}
      {resetFor && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl p-5 space-y-4">
            {!resetResult ? (
              <>
                <h3 className="font-black text-slate-900">Reset password?</h3>
                <p className="text-sm text-slate-600">{resetFor.name}’s password will be reset to the role’s temporary default and they must change it at next login.</p>
                <div className="flex justify-end space-x-2">
                  <button onClick={() => setResetFor(null)} className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-lg">Cancel</button>
                  <button onClick={doReset} disabled={busy} className="px-4 py-2 text-sm font-bold text-white bg-amber-600 rounded-lg disabled:opacity-60">{busy ? 'Resetting…' : 'Reset Password'}</button>
                </div>
              </>
            ) : (
              <>
                <h3 className="font-black text-slate-900">Password reset</h3>
                <p className="text-xs text-slate-500">Shown only now. Share securely.</p>
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2 text-sm">
                  <div className="flex justify-between items-center"><span className="font-mono">{resetResult.username}</span><button onClick={() => copy('ru', resetResult.username)} className="text-xs font-bold flex items-center space-x-1">{copied === 'ru' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}<span>Copy</span></button></div>
                  <div className="flex justify-between items-center"><span className="font-mono">{resetResult.password}</span><button onClick={() => copy('rp', resetResult.password)} className="text-xs font-bold flex items-center space-x-1">{copied === 'rp' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}<span>Copy</span></button></div>
                </div>
                <div className="flex justify-end"><button onClick={() => { setResetFor(null); setResetResult(null); }} className="px-4 py-2 text-sm font-bold bg-[#1b357f] text-white rounded-lg">Done</button></div>
              </>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div className={`fixed bottom-5 right-5 z-[70] px-4 py-3 rounded-xl shadow-lg text-sm font-semibold text-white ${toast.type === 'ok' ? 'bg-emerald-600' : 'bg-rose-600'}`}>{toast.text}</div>
      )}
    </div>
  );
};
