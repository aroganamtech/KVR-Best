import React, { useState, useEffect } from 'react';
import api from '../services/api';
import {
  Layers,
  Users,
  Clock,
  Calendar,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ShieldAlert,
  Send,
  UserCheck,
} from 'lucide-react';

export const BulkShift: React.FC = () => {
  const [employees, setEmployees] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [selectedEmployees, setSelectedEmployees] = useState<string[]>([]);
  const [excludedEmployees, setExcludedEmployees] = useState<string[]>([]);
  const [targetShiftId, setTargetShiftId] = useState<string>('');
  const [effectiveDate, setEffectiveDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [remarks, setRemarks] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [successResult, setSuccessResult] = useState<any>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [empRes, shiftRes] = await Promise.all([
        api.get('/employees?status=ACTIVE'),
        api.get('/shifts'),
      ]);
      if (empRes.data.success) {
        setEmployees(empRes.data.employees);
        // Default select all permanent & temporary employees
        setSelectedEmployees(empRes.data.employees.map((e: any) => e.id));
      }
      if (shiftRes.data.success) {
        setShifts(shiftRes.data.shifts);
        if (shiftRes.data.shifts.length > 1) {
          setTargetShiftId(shiftRes.data.shifts[1].id.toString()); // e.g. Second Shift
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleToggleSelect = (id: string) => {
    if (selectedEmployees.includes(id)) {
      setSelectedEmployees(selectedEmployees.filter((eId) => eId !== id));
      // Also remove from excluded if unselected
      setExcludedEmployees(excludedEmployees.filter((eId) => eId !== id));
    } else {
      setSelectedEmployees([...selectedEmployees, id]);
    }
  };

  const handleToggleExclude = (id: string) => {
    if (excludedEmployees.includes(id)) {
      setExcludedEmployees(excludedEmployees.filter((eId) => eId !== id));
    } else {
      setExcludedEmployees([...excludedEmployees, id]);
    }
  };

  const handleSelectAll = () => {
    if (selectedEmployees.length === employees.length) {
      setSelectedEmployees([]);
      setExcludedEmployees([]);
    } else {
      setSelectedEmployees(employees.map((e) => e.id));
      setExcludedEmployees([]);
    }
  };

  const effectiveCount = selectedEmployees.filter((id) => !excludedEmployees.includes(id)).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetShiftId) {
      alert('Please choose a target shift');
      return;
    }
    if (effectiveCount === 0) {
      alert('Please select at least one employee (after exclusions)');
      return;
    }

    setIsLoading(true);
    setSuccessResult(null);
    try {
      const res = await api.post('/schedules/bulk-shift', {
        employeeIds: selectedEmployees,
        excludedEmployeeIds: excludedEmployees,
        newShiftId: targetShiftId,
        effectiveDate,
        remarks: remarks || 'Supervisor weekly bulk rotation',
      });

      if (res.data.success) {
        setSuccessResult(res.data);
        fetchData();
      }
    } catch (error: any) {
      alert(error.response?.data?.message || 'Bulk shift update failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-slate-900">Bulk Shift Management</h1>
        <p className="text-sm text-slate-500">
          Supervisors can select a team, exclude individuals, and bulk reassign shifts in one single atomic operation.
        </p>
      </div>

      {successResult && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start space-x-3 text-emerald-800">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-bold text-sm">Bulk Shift Reassignment Applied!</h4>
            <p className="text-xs mt-1">
              Successfully updated {successResult.affectedCount} employees. Notifications dispatched to employee mobile devices.
            </p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step 1: Configuration Panel */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-sky-600" />
              Target New Shift
            </label>
            <select
              value={targetShiftId}
              onChange={(e) => setTargetShiftId(e.target.value)}
              required
              className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500 font-semibold"
            >
              {shifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.startTime} - {s.endTime})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-sky-600" />
              Effective Date
            </label>
            <input
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              required
              className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500 font-semibold"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Remarks / Reason</label>
            <input
              type="text"
              placeholder="e.g. Next week rotational roster"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
        </div>

        {/* Step 2: Employee Selection Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center space-x-3">
              <button
                type="button"
                onClick={handleSelectAll}
                className="px-3 py-1 bg-white border border-slate-300 font-bold rounded-md hover:bg-slate-100 text-slate-700 transition"
              >
                {selectedEmployees.length === employees.length ? 'Deselect All' : 'Select All Team'}
              </button>
              <span className="font-bold text-slate-600">
                Selected: <span className="text-sky-700">{selectedEmployees.length}</span> · Excluded: <span className="text-rose-600">{excludedEmployees.length}</span>
              </span>
            </div>
            <div className="px-3 py-1 bg-sky-50 text-sky-800 rounded-full font-bold border border-sky-200">
              Net Applying: {effectiveCount} Employees
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="p-3 w-10 text-center">Include</th>
                  <th className="p-3">Employee</th>
                  <th className="p-3">Current Assigned Shift</th>
                  <th className="p-3">Assigned Shop</th>
                  <th className="p-3 text-center">Exclude Exception</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.map((emp) => {
                  const isSelected = selectedEmployees.includes(emp.id);
                  const isExcluded = excludedEmployees.includes(emp.id);
                  const currentShift = emp.employeeShifts[0]?.shift;
                  const shop = emp.shopAssignments[0]?.shop;

                  return (
                    <tr
                      key={emp.id}
                      className={`hover:bg-slate-50 transition ${
                        isExcluded ? 'bg-rose-50/40 text-slate-400' : isSelected ? 'bg-sky-50/30' : ''
                      }`}
                    >
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelect(emp.id)}
                          className="w-4 h-4 accent-sky-600 cursor-pointer"
                        />
                      </td>
                      <td className="p-3">
                        <p className={`font-bold ${isExcluded ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                          {emp.fullName}
                        </p>
                        <p className="text-[11px] text-slate-400">{emp.employeeCode} · {emp.employeeType}</p>
                      </td>
                      <td className="p-3">
                        {currentShift ? (
                          <span className="px-2 py-0.5 bg-slate-100 rounded text-slate-700 font-medium">
                            {currentShift.name} ({currentShift.startTime}-{currentShift.endTime})
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">None</span>
                        )}
                      </td>
                      <td className="p-3 text-slate-600">{shop?.name || 'Unassigned'}</td>
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          disabled={!isSelected}
                          onClick={() => handleToggleExclude(emp.id)}
                          className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition ${
                            !isSelected
                              ? 'opacity-30 cursor-not-allowed bg-slate-100 text-slate-400'
                              : isExcluded
                              ? 'bg-rose-600 text-white shadow-xs'
                              : 'bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700'
                          }`}
                        >
                          {isExcluded ? 'Excluded ✕' : 'Exclude'}
                        </button>
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isExcluded
                              ? 'bg-rose-100 text-rose-700'
                              : isSelected
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {isExcluded ? 'Will NOT Change' : isSelected ? 'Will Update Shift' : 'Not Selected'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Action Button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isLoading || effectiveCount === 0}
            className="flex items-center space-x-2 px-6 py-3 bg-gradient-to-r from-[#1b357f] to-[#00acd2] text-white font-black text-sm rounded-xl hover:opacity-95 shadow-md shadow-blue-900/20 transition disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            <span>Apply Bulk Shift Changes ({effectiveCount} Employees)</span>
          </button>
        </div>
      </form>
    </div>
  );
};
