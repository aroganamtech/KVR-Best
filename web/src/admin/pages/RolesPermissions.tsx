import React, { useState, useEffect } from 'react';
import api from '../services/api';
import {
  Check,
  Edit3,
  Save,
  X,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Lock,
  Info,
} from 'lucide-react';

export const RolesPermissions: React.FC = () => {
  const [roles, setRoles] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [isEditing, setIsEditing] = useState<boolean>(false);

  // Local editable state: { [roleName: string]: string[] (permission codes) }
  const [matrixState, setMatrixState] = useState<Record<string, string[]>>({});
  const [originalMatrix, setOriginalMatrix] = useState<Record<string, string[]>>({});
  const [alert, setAlert] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    fetchRolesAndPermissions();
  }, []);

  const fetchRolesAndPermissions = async () => {
    setLoading(true);
    try {
      const res = await api.get('/audit-logs/roles-permissions');
      if (res.data.success) {
        setRoles(res.data.roles);
        setPermissions(res.data.permissions);

        // Build matrix map
        const matrix: Record<string, string[]> = {};
        for (const role of res.data.roles) {
          matrix[role.name] = (role.permissions || []).map((p: any) => p.permission?.code || p.code);
        }
        setMatrixState(matrix);
        setOriginalMatrix(matrix);
      }
    } catch (e: any) {
      console.error(e);
      setAlert({
        type: 'error',
        message: e?.response?.data?.message || 'Failed to load roles and permissions matrix.',
      });
    } finally {
      setLoading(false);
    }
  };

  const isGranted = (roleName: string, code: string): boolean => {
    if (roleName === 'SUPER_ADMIN') return true;
    const codes = matrixState[roleName] || [];
    return codes.includes(code);
  };

  const handleToggle = (roleName: string, code: string) => {
    if (!isEditing || roleName === 'SUPER_ADMIN') return;

    setMatrixState((prev) => {
      const current = prev[roleName] || [];
      const updated = current.includes(code)
        ? current.filter((c) => c !== code)
        : [...current, code];
      return { ...prev, [roleName]: updated };
    });
  };

  // Count changes compared to original
  const getChangeCount = (): number => {
    let count = 0;
    const targetRoles = ['HR', 'MANAGER', 'SUPERVISOR', 'EMPLOYEE'];
    for (const r of targetRoles) {
      const orig = new Set(originalMatrix[r] || []);
      const curr = new Set(matrixState[r] || []);
      for (const c of curr) {
        if (!orig.has(c)) count++;
      }
      for (const o of orig) {
        if (!curr.has(o)) count++;
      }
    }
    return count;
  };

  const handleCancel = () => {
    setMatrixState(originalMatrix);
    setIsEditing(false);
    setAlert(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setAlert(null);
    try {
      const res = await api.put('/audit-logs/roles-permissions', {
        matrix: matrixState,
      });
      if (res.data.success) {
        setRoles(res.data.roles);
        setPermissions(res.data.permissions);

        const updatedMatrix: Record<string, string[]> = {};
        for (const role of res.data.roles) {
          updatedMatrix[role.name] = (role.permissions || []).map((p: any) => p.permission?.code || p.code);
        }
        setMatrixState(updatedMatrix);
        setOriginalMatrix(updatedMatrix);
        setIsEditing(false);
        setAlert({
          type: 'success',
          message: 'Roles and access control permissions updated and saved successfully!',
        });
      }
    } catch (e: any) {
      console.error(e);
      setAlert({
        type: 'error',
        message: e?.response?.data?.message || 'Failed to save roles and permissions matrix.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetToDefault = async () => {
    const confirmReset = window.confirm(
      'Are you sure you want to reset the Roles & Access Control Matrix to system defaults? All custom changes will be restored to standard permissions.'
    );
    if (!confirmReset) return;

    setSaving(true);
    setAlert(null);
    try {
      const res = await api.post('/audit-logs/roles-permissions/reset');
      if (res.data.success) {
        setRoles(res.data.roles);
        setPermissions(res.data.permissions);

        const updatedMatrix: Record<string, string[]> = {};
        for (const role of res.data.roles) {
          updatedMatrix[role.name] = (role.permissions || []).map((p: any) => p.permission?.code || p.code);
        }
        setMatrixState(updatedMatrix);
        setOriginalMatrix(updatedMatrix);
        setIsEditing(false);
        setAlert({
          type: 'success',
          message: 'Permissions matrix has been reset to default system settings.',
        });
      }
    } catch (e: any) {
      console.error(e);
      setAlert({
        type: 'error',
        message: e?.response?.data?.message || 'Failed to reset roles and permissions matrix.',
      });
    } finally {
      setSaving(false);
    }
  };

  const cols: { name: string; label: string; on: string; editOn: string; border: string }[] = [
    {
      name: 'HR',
      label: 'HR',
      on: 'bg-blue-100 text-blue-700',
      editOn: 'bg-blue-600 text-white shadow-xs',
      border: 'border-blue-300 hover:border-blue-500',
    },
    {
      name: 'MANAGER',
      label: 'Manager',
      on: 'bg-indigo-100 text-indigo-700',
      editOn: 'bg-indigo-600 text-white shadow-xs',
      border: 'border-indigo-300 hover:border-indigo-500',
    },
    {
      name: 'SUPERVISOR',
      label: 'Supervisor',
      on: 'bg-emerald-100 text-emerald-700',
      editOn: 'bg-emerald-600 text-white shadow-xs',
      border: 'border-emerald-300 hover:border-emerald-500',
    },
    {
      name: 'EMPLOYEE',
      label: 'Employee',
      on: 'bg-emerald-100 text-emerald-700',
      editOn: 'bg-emerald-600 text-white shadow-xs',
      border: 'border-emerald-300 hover:border-emerald-500',
    },
  ];

  const changeCount = getChangeCount();

  return (
    <div className="space-y-6">
      {/* Header & Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Roles & Access Control Matrix</h1>
          <p className="text-sm text-slate-500">
            Enforce fine-grained role-based permissions across Super Admin, HR, Supervisors, and Employees.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          {!isEditing ? (
            <>
              <button
                onClick={handleResetToDefault}
                disabled={loading || saving}
                className="flex items-center space-x-1.5 px-3 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 transition shadow-xs cursor-pointer disabled:opacity-50"
                title="Restore default matrix permissions"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                <span>Reset to Default</span>
              </button>

              <button
                onClick={() => {
                  setIsEditing(true);
                  setAlert(null);
                }}
                disabled={loading || saving}
                className="flex items-center space-x-2 px-4 py-2 bg-[#1b357f] text-white text-xs font-bold rounded-lg hover:bg-[#142963] shadow-xs transition cursor-pointer disabled:opacity-50"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Permissions</span>
              </button>
            </>
          ) : (
            <>
              <button
                onClick={handleResetToDefault}
                disabled={saving}
                className="flex items-center space-x-1.5 px-3 py-2 bg-white border border-slate-200 text-slate-600 text-xs font-semibold rounded-lg hover:bg-slate-50 transition shadow-xs cursor-pointer"
                title="Restore system defaults"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                <span>Reset Defaults</span>
              </button>

              <button
                onClick={handleCancel}
                disabled={saving}
                className="flex items-center space-x-1.5 px-3.5 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 transition shadow-xs cursor-pointer"
              >
                <X className="w-3.5 h-3.5 text-slate-500" />
                <span>Cancel</span>
              </button>

              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center space-x-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm transition cursor-pointer disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Changes {changeCount > 0 ? `(${changeCount})` : ''}</span>
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Edit Mode Notice Banner */}
      {isEditing && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-center justify-between gap-3 text-amber-900 text-xs">
          <div className="flex items-center space-x-2">
            <Info className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Edit Mode Active:</strong> Click any cell in the table below to grant or revoke that role's
              permission. Click <strong>Save Changes</strong> when done.
            </span>
          </div>
          {changeCount > 0 && (
            <span className="bg-amber-200/80 text-amber-900 px-2 py-0.5 rounded-full font-bold text-[11px] shrink-0">
              {changeCount} unsaved {changeCount === 1 ? 'change' : 'changes'}
            </span>
          )}
        </div>
      )}

      {/* Status Alerts */}
      {alert && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-medium ${
            alert.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center space-x-2">
            {alert.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{alert.message}</span>
          </div>
          <button onClick={() => setAlert(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Matrix Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-500 flex flex-col items-center justify-center space-y-2">
            <Loader2 className="w-6 h-6 animate-spin text-[#1b357f]" />
            <span className="text-xs font-medium">Loading permissions matrix...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="p-3.5">Permission / Module</th>
                  <th className="p-3.5">Code</th>
                  <th className="p-3.5 text-center">
                    <div className="flex items-center justify-center space-x-1" title="Super Admin always has full access">
                      <span>Super Admin</span>
                      <Lock className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  {cols.map((c) => (
                    <th key={c.name} className="p-3.5 text-center">
                      <div className="flex items-center justify-center space-x-1">
                        <span>{c.label}</span>
                        {isEditing && (
                          <span className="text-[10px] font-normal lowercase text-slate-400">(editable)</span>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {permissions.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition">
                    <td className="p-3.5 font-bold text-slate-800">
                      {p.name}
                      <span className="block text-[10px] text-slate-400 font-normal">{p.module}</span>
                    </td>
                    <td className="p-3.5 font-mono text-[11px] text-slate-500">{p.code}</td>

                    {/* Super Admin Column: Always locked/granted */}
                    <td className="p-3.5 text-center">
                      <span
                        title="Super Admin always retains every system permission"
                        className="inline-flex items-center justify-center w-7 h-7 bg-purple-100 text-purple-700 rounded-full"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      </span>
                    </td>

                    {/* Dynamic Role Columns */}
                    {cols.map((c) => {
                      const on = isGranted(c.name, p.code);

                      if (!isEditing) {
                        return (
                          <td key={c.name} className="p-3.5 text-center">
                            {on ? (
                              <span
                                className={`inline-flex items-center justify-center w-7 h-7 rounded-full ${c.on}`}
                              >
                                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                              </span>
                            ) : (
                              <span className="text-slate-300 font-bold">-</span>
                            )}
                          </td>
                        );
                      }

                      // Editable Mode
                      return (
                        <td key={c.name} className="p-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggle(c.name, p.code)}
                            title={`Click to ${on ? 'revoke' : 'grant'} ${p.name} for ${c.label}`}
                            className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition cursor-pointer select-none ${
                              on
                                ? `${c.editOn} border-transparent`
                                : `bg-white text-slate-300 border-slate-200 hover:border-slate-400 hover:text-slate-500 hover:bg-slate-50`
                            }`}
                          >
                            {on ? (
                              <Check className="w-4 h-4 stroke-[3]" />
                            ) : (
                              <span className="text-xs font-semibold text-slate-300">+</span>
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
