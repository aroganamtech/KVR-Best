import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { UserAvatar } from '../components/ui/UserAvatar';
import {
  CheckCircle2,
  XCircle,
  Clock,
  MapPin,
  Calendar,
  Filter,
  Download,
  AlertTriangle,
  Search,
  ShieldAlert,
  LogIn,
  LogOut,
  UserCheck,
} from 'lucide-react';

export const Attendance: React.FC = () => {
  const [attendances, setAttendances] = useState<any[]>([]);
  const [shops, setShops] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [violations, setViolations] = useState<any[]>([]);
  const [approvalRequests, setApprovalRequests] = useState<any[]>([]);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'LOGS' | 'CHECKIN' | 'CHECKOUT' | 'APPROVALS' | 'VIOLATIONS'>('LOGS');
  const [statusFilter, setStatusFilter] = useState('');
  const [shopFilter, setShopFilter] = useState('');
  const [shiftFilter, setShiftFilter] = useState('');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchAttendance();
  }, [statusFilter, shopFilter, shiftFilter]);

  const fetchAttendance = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.append('status', statusFilter);
      if (shopFilter) params.append('shopId', shopFilter);
      if (shiftFilter) params.append('shiftId', shiftFilter);

      const [attRes, shopRes, shiftRes, reportRes, approvalRes] = await Promise.all([
        api.get(`/attendance?${params.toString()}`),
        api.get('/shops'),
        api.get('/shifts'),
        api.get('/reports/attendance'),
        api.get('/attendance/checkin-approval').catch(() => ({ data: { success: false, requests: [] } })),
      ]);

      if (attRes.data.success) setAttendances(attRes.data.attendances);
      if (shopRes.data.success) setShops(shopRes.data.shops);
      if (shiftRes.data.success) setShifts(shiftRes.data.shifts);
      if (reportRes.data.success) setViolations(reportRes.data.invalidGPSLogs || []);
      if (approvalRes.data?.success) setApprovalRequests(approvalRes.data.requests || []);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleApproveCheckIn = async (requestId: string) => {
    setProcessingId(requestId);
    try {
      const res = await api.put(`/attendance/checkin-approval/${requestId}/approve`, {
        remarks: 'Approved by Admin via Attendance Verification Log',
      });
      if (res.data.success) {
        await fetchAttendance();
      } else {
        alert(res.data.message || 'Failed to approve request');
      }
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to approve Check-In request');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectCheckIn = async (requestId: string) => {
    const remarks = window.prompt('Optional rejection reason for HR:', '') ?? '';
    setProcessingId(requestId);
    try {
      const res = await api.put(`/attendance/checkin-approval/${requestId}/reject`, {
        remarks,
      });
      if (res.data.success) {
        await fetchAttendance();
      } else {
        alert(res.data.message || 'Failed to reject request');
      }
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to reject Check-In request');
    } finally {
      setProcessingId(null);
    }
  };

  const handleExportCSV = () => {
    const headers = ['Date', 'Employee', 'Shop', 'Shift', 'Check-In', 'Check-Out', 'Work Duration', 'Status', 'Distance'];
    const rows = filteredAttendances.map((a) => [
      new Date(a.date).toLocaleDateString(),
      a.employee?.fullName,
      a.shop?.name,
      a.shift?.name,
      a.checkInTime ? new Date(a.checkInTime).toLocaleTimeString() : 'N/A',
      a.checkOutTime ? new Date(a.checkOutTime).toLocaleTimeString() : 'N/A',
      a.workDurationMinutes ? `${Math.floor(a.workDurationMinutes / 60)}h ${a.workDurationMinutes % 60}m` : '0m',
      a.status,
      a.checkInDistance ? `${Math.round(a.checkInDistance)}m` : 'N/A',
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.map((f) => `"${f}"`).join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'attendance_log.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredAttendances = attendances.filter((a) => {
    const query = search.toLowerCase();
    return (
      a.employee?.fullName.toLowerCase().includes(query) ||
      a.employee?.employeeCode.toLowerCase().includes(query) ||
      a.shop?.name.toLowerCase().includes(query)
    );
  });

  const checkedInRecords = attendances.filter((a) => Boolean(a.checkInTime));
  const checkedOutRecords = attendances.filter((a) => Boolean(a.checkOutTime));

  const filteredCheckIns = filteredAttendances.filter((a) => Boolean(a.checkInTime));
  const filteredCheckOuts = filteredAttendances.filter((a) => Boolean(a.checkOutTime));
  const activeOnDutyCount = checkedInRecords.filter((a) => !a.checkOutTime).length;
  const pendingApprovalsCount = approvalRequests.filter((r) => r.status === 'PENDING').length;

  const filteredApprovals = approvalRequests.filter((r) => {
    const query = search.toLowerCase();
    return (
      r.employee?.fullName?.toLowerCase().includes(query) ||
      r.employee?.employeeCode?.toLowerCase().includes(query) ||
      r.attendance?.shop?.name?.toLowerCase().includes(query) ||
      r.reason?.toLowerCase().includes(query)
    );
  });

  const filteredViolations = violations.filter((v) => {
    const query = search.toLowerCase();
    return (
      v.employee?.fullName?.toLowerCase().includes(query) ||
      v.employee?.employeeCode?.toLowerCase().includes(query) ||
      v.shop?.name?.toLowerCase().includes(query) ||
      v.errorMessage?.toLowerCase().includes(query)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Attendance Verification Log</h1>
          <p className="text-sm text-slate-500">
            Real-time GPS geofence verified attendance records, punch timings, and violation logs.
          </p>
        </div>
        <button
          onClick={handleExportCSV}
          className="flex items-center space-x-2 px-3.5 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 shadow-xs transition"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Attendance CSV</span>
        </button>
      </div>

      {/* Tabs & Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg">
            <button
              onClick={() => setActiveTab('LOGS')}
              className={`px-3 py-1.5 font-bold rounded-md transition ${
                activeTab === 'LOGS' ? 'bg-white text-sky-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Verified Punches ({attendances.length})
            </button>
            <button
              onClick={() => setActiveTab('CHECKIN')}
              className={`px-3 py-1.5 font-bold rounded-md transition flex items-center gap-1.5 ${
                activeTab === 'CHECKIN'
                  ? 'bg-white text-emerald-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogIn className="w-3.5 h-3.5 text-emerald-600" />
              Check-In Monitor ({checkedInRecords.length})
            </button>
            <button
              onClick={() => setActiveTab('CHECKOUT')}
              className={`px-3 py-1.5 font-bold rounded-md transition flex items-center gap-1.5 ${
                activeTab === 'CHECKOUT'
                  ? 'bg-white text-indigo-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogOut className="w-3.5 h-3.5 text-indigo-600" />
              Check-Out Monitor ({checkedOutRecords.length})
            </button>
            <button
              onClick={() => setActiveTab('APPROVALS')}
              className={`px-3 py-1.5 font-bold rounded-md transition flex items-center gap-1.5 ${
                activeTab === 'APPROVALS'
                  ? 'bg-white text-amber-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 text-amber-600" />
              Check-In Approvals ({approvalRequests.length})
              {pendingApprovalsCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-amber-500 text-white font-black">
                  {pendingApprovalsCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('VIOLATIONS')}
              className={`px-3 py-1.5 font-bold rounded-md transition flex items-center gap-1.5 ${
                activeTab === 'VIOLATIONS'
                  ? 'bg-white text-rose-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
              GPS Violations & Rejections ({violations.length})
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee or shop..."
              className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
        </div>

        {activeTab !== 'VIOLATIONS' && activeTab !== 'APPROVALS' && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-300 rounded-md outline-none"
            >
              <option value="">All Statuses</option>
              <option value="PRESENT">Present</option>
              <option value="LATE">Late Arrival</option>
              <option value="ON_LEAVE">On Leave</option>
              <option value="ABSENT">Absent</option>
            </select>

            <select
              value={shopFilter}
              onChange={(e) => setShopFilter(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-300 rounded-md outline-none"
            >
              <option value="">All Shops</option>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-300 rounded-md outline-none"
            >
              <option value="">All Shifts</option>
              {shifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Main Table Content */}
      {activeTab === 'LOGS' ? (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="p-3.5">Date & Employee</th>
                  <th className="p-3.5">Assigned Shop</th>
                  <th className="p-3.5">Shift</th>
                  <th className="p-3.5">Check-In</th>
                  <th className="p-3.5">Check-Out</th>
                  <th className="p-3.5">Duration</th>
                  <th className="p-3.5">GPS Verification</th>
                  <th className="p-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAttendances.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      No attendance records found matching filters.
                    </td>
                  </tr>
                ) : (
                  filteredAttendances.map((a) => {
                    const hours = a.workDurationMinutes ? Math.floor(a.workDurationMinutes / 60) : 0;
                    const mins = a.workDurationMinutes ? a.workDurationMinutes % 60 : 0;

                    return (
                      <tr key={a.id} className="hover:bg-slate-50 transition">
                        <td className="p-3.5">
                          <div className="flex items-center space-x-2.5">
                            <UserAvatar record={a.employee} name={a.employee?.fullName} size="sm" />
                            <div>
                              <p className="font-bold text-slate-900">{a.employee?.fullName}</p>
                              <p className="text-[11px] text-slate-400">
                                {new Date(a.date).toLocaleDateString()} · {a.employee?.employeeCode}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="p-3.5 text-slate-700">{a.shop?.name}</td>
                        <td className="p-3.5">
                          <span className="px-2 py-0.5 bg-slate-100 rounded text-slate-700 font-medium">
                            {a.shift?.name}
                          </span>
                        </td>
                        <td className="p-3.5">
                          {a.checkInTime ? (
                            <div>
                              <p className="font-bold text-emerald-800">
                                {new Date(a.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </p>
                              {a.isLateArrival && (
                                <span className="text-[10px] text-amber-600 font-bold">Late Arrival</span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Not Checked In</span>
                          )}
                        </td>
                        <td className="p-3.5">
                          {a.checkOutTime ? (
                            <p className="font-bold text-slate-800">
                              {new Date(a.checkOutTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          ) : a.activePauseType ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                              Paused ({a.activePauseType === 'LUNCH' ? 'Lunch' : a.activePauseType === 'PASS' ? 'Pass' : 'Break'})
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">Working Now</span>
                          )}
                        </td>
                        <td className="p-3.5">
                          <div>
                            {a.workDurationMinutes ? (
                              <span className="font-semibold text-slate-700">
                                {hours}h {mins}m
                              </span>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                            {(a.breakMinutes > 0 || a.lunchMinutes > 0) && (
                              <p className="text-[10px] text-slate-400 mt-0.5">
                                {a.breakMinutes > 0 ? `Pause: ${a.breakMinutes}m` : ''}
                                {a.breakMinutes > 0 && a.lunchMinutes > 0 ? ' · ' : ''}
                                {a.lunchMinutes > 0 ? `Lunch: ${a.lunchMinutes}m` : ''}
                              </p>
                            )}
                          </div>
                        </td>
                        <td className="p-3.5">
                          <div className="flex items-center space-x-1 text-slate-600">
                            <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                            <span>
                              {a.checkInDistance ? `${Math.round(a.checkInDistance)}m (Radius: ${a.shop?.geofenceRadius}m)` : 'Inside Boundary'}
                            </span>
                          </div>
                        </td>
                        <td className="p-3.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              a.status === 'PRESENT'
                                ? 'bg-emerald-100 text-emerald-800'
                                : a.status === 'LATE'
                                ? 'bg-amber-100 text-amber-800'
                                : a.status === 'ON_LEAVE'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {a.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'CHECKIN' ? (
        /* Check-In Monitor Sub-Tab */
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 bg-emerald-50 border-b border-emerald-100 text-emerald-900 text-xs flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-bold">Live Check-In Monitor:</span> Tracks all verified staff check-ins, arrival timings, and active on-duty status.
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                Active On Duty: {activeOnDutyCount}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white text-slate-700 border border-emerald-200 font-bold">
                Total Checked In: {checkedInRecords.length}
              </span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="p-3.5">Date & Employee</th>
                  <th className="p-3.5">Assigned Shop</th>
                  <th className="p-3.5">Shift</th>
                  <th className="p-3.5">Check-In Time</th>
                  <th className="p-3.5">GPS Distance</th>
                  <th className="p-3.5">Duty State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCheckIns.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      No check-in records found matching filters.
                    </td>
                  </tr>
                ) : (
                  filteredCheckIns.map((a) => (
                    <tr key={a.id} className="hover:bg-emerald-50/30 transition">
                      <td className="p-3.5">
                        <div className="flex items-center space-x-2.5">
                          <UserAvatar record={a.employee} name={a.employee?.fullName} size="sm" />
                          <div>
                            <p className="font-bold text-slate-900">{a.employee?.fullName}</p>
                            <p className="text-[11px] text-slate-400">
                              {new Date(a.date).toLocaleDateString()} · {a.employee?.employeeCode}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5 text-slate-700 font-medium">{a.shop?.name}</td>
                      <td className="p-3.5">
                        <span className="px-2 py-0.5 bg-slate-100 rounded text-slate-700 font-medium">
                          {a.shift?.name}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <p className="font-bold text-emerald-800">
                          {new Date(a.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                        {a.isLateArrival && (
                          <span className="text-[10px] text-amber-600 font-bold">Late Arrival</span>
                        )}
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center space-x-1 text-slate-600">
                          <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>
                            {a.checkInDistance ? `${Math.round(a.checkInDistance)}m (Radius: ${a.shop?.geofenceRadius}m)` : 'Inside Boundary'}
                          </span>
                        </div>
                      </td>
                      <td className="p-3.5">
                        {!a.checkOutTime ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            WORKING NOW
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                            CHECKED OUT
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'CHECKOUT' ? (
        /* Check-Out Monitor Sub-Tab */
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 bg-indigo-50 border-b border-indigo-100 text-indigo-900 text-xs flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-bold">Check-Out Monitor:</span> Tracks completed duty shifts, check-out timestamps, and total hours worked.
            </div>
            <span className="px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 font-bold">
              Completed Shifts: {checkedOutRecords.length}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="p-3.5">Date & Employee</th>
                  <th className="p-3.5">Assigned Shop</th>
                  <th className="p-3.5">Shift</th>
                  <th className="p-3.5">Check-In</th>
                  <th className="p-3.5">Check-Out Time</th>
                  <th className="p-3.5">Total Duration</th>
                  <th className="p-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCheckOuts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      No check-out records found matching filters.
                    </td>
                  </tr>
                ) : (
                  filteredCheckOuts.map((a) => {
                    const hours = a.workDurationMinutes ? Math.floor(a.workDurationMinutes / 60) : 0;
                    const mins = a.workDurationMinutes ? a.workDurationMinutes % 60 : 0;
                    return (
                      <tr key={a.id} className="hover:bg-indigo-50/30 transition">
                        <td className="p-3.5">
                          <div className="flex items-center space-x-2.5">
                            <UserAvatar record={a.employee} name={a.employee?.fullName} size="sm" />
                            <div>
                              <p className="font-bold text-slate-900">{a.employee?.fullName}</p>
                              <p className="text-[11px] text-slate-400">
                                {new Date(a.date).toLocaleDateString()} · {a.employee?.employeeCode}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="p-3.5 text-slate-700 font-medium">{a.shop?.name}</td>
                        <td className="p-3.5">
                          <span className="px-2 py-0.5 bg-slate-100 rounded text-slate-700 font-medium">
                            {a.shift?.name}
                          </span>
                        </td>
                        <td className="p-3.5 text-slate-600 font-semibold">
                          {a.checkInTime
                            ? new Date(a.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                            : '—'}
                        </td>
                        <td className="p-3.5">
                          <p className="font-bold text-indigo-800">
                            {new Date(a.checkOutTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </td>
                        <td className="p-3.5">
                          {a.workDurationMinutes ? (
                            <span className="inline-flex items-center gap-1 font-bold text-slate-800">
                              <Clock className="w-3.5 h-3.5 text-indigo-600" />
                              {hours}h {mins}m
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="p-3.5">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800">
                            COMPLETED
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'APPROVALS' ? (
        /* Check-In Approvals Sub-Tab */
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 bg-amber-50 border-b border-amber-100 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-bold">Check-In Approval Queue:</span> When HR accidentally clicks Check-Out during duty hours, they can submit a Re-Check-In request with a valid reason. Approving resumes their active duty session.
            </div>
            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold">
              Pending Review: {pendingApprovalsCount}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="p-3.5">Requested At & Staff</th>
                  <th className="p-3.5">Shop & Shift</th>
                  <th className="p-3.5">Punch Timings</th>
                  <th className="p-3.5">Reason for Re-Check-In</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Admin Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredApprovals.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      No Check-In approval requests found.
                    </td>
                  </tr>
                ) : (
                  filteredApprovals.map((req) => (
                    <tr key={req.id} className="hover:bg-amber-50/30 transition">
                      <td className="p-3.5">
                        <div className="flex items-center space-x-2.5">
                          <UserAvatar record={req.employee} name={req.employee?.fullName || 'HR Manager'} size="sm" />
                          <div>
                            <p className="font-bold text-slate-900">{req.employee?.fullName || 'HR Manager'}</p>
                            <p className="text-[11px] text-slate-400">
                              {new Date(req.createdAt).toLocaleString()} · {req.employee?.employeeCode || 'HR'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5">
                        <p className="font-semibold text-slate-800">{req.attendance?.shop?.name || 'HQ'}</p>
                        <p className="text-[11px] text-slate-400">{req.attendance?.shift?.name || 'Duty Shift'}</p>
                      </td>
                      <td className="p-3.5">
                        <p className="text-emerald-700 font-semibold">
                          In: {req.attendance?.checkInTime ? new Date(req.attendance.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                        </p>
                        <p className="text-rose-700 font-semibold">
                          Out: {req.attendance?.checkOutTime ? new Date(req.attendance.checkOutTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Resumed'}
                        </p>
                      </td>
                      <td className="p-3.5 max-w-xs">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          {req.requesterRole && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                              {req.requesterRole}
                            </span>
                          )}
                          {req.requestType && (
                            <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 text-[10px] font-bold">
                              {req.requestType.replace(/_/g, ' ')}
                            </span>
                          )}
                        </div>
                        <p className="text-slate-800 font-medium leading-relaxed">{req.reason}</p>
                        {req.adminRemarks && (
                          <p className="text-[11px] text-slate-500 mt-1 italic">Remarks: {req.adminRemarks}</p>
                        )}
                        {Array.isArray(req.approvalHistory) && req.approvalHistory.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-slate-100 space-y-1">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Approval History
                            </p>
                            {req.approvalHistory.map((h: any, idx: number) => (
                              <div key={idx} className="text-[11px] text-slate-600 leading-snug">
                                <span
                                  className={`font-bold ${
                                    h.action === 'APPROVED' ? 'text-emerald-700' : 'text-rose-700'
                                  }`}
                                >
                                  {h.action}
                                </span>{' '}
                                by <span className="font-semibold">{h.approverName || h.approverRole}</span>{' '}
                                ({h.approverRole})
                                {h.timestamp && (
                                  <span className="text-slate-400">
                                    {' '}
                                    · {new Date(h.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                )}
                                {h.comments && <span className="italic text-slate-500"> — “{h.comments}”</span>}
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="p-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              req.status === 'PENDING'
                                ? 'bg-amber-100 text-amber-800'
                                : req.status === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {req.status}
                          </span>
                          {req.status === 'PENDING' && req.currentStage && (
                            <span className="text-[10px] font-semibold text-indigo-700">
                              Stage: {req.currentStage.replace(/_/g, ' ')}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3.5 text-right whitespace-nowrap">
                        {req.status === 'PENDING' && req.canAct !== false ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              disabled={processingId === req.id}
                              onClick={() => handleApproveCheckIn(req.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 disabled:opacity-50 transition"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {processingId === req.id ? 'Processing...' : 'Approve'}
                            </button>
                            <button
                              disabled={processingId === req.id}
                              onClick={() => handleRejectCheckIn(req.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-bold hover:bg-rose-100 disabled:opacity-50 transition"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </div>
                        ) : req.status === 'PENDING' ? (
                          <span className="text-indigo-600 italic text-[11px] font-medium">
                            Awaiting {(req.currentStage || 'Approver').replace(/_/g, ' ')}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic text-[11px]">
                            {req.reviewedAt ? new Date(req.reviewedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Reviewed'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* GPS Violations Sub-Tab */
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 bg-rose-50 border-b border-rose-100 text-rose-900 text-xs">
            <span className="font-bold">Automated Rejection Log:</span> The server independently verifies latitude and longitude on every punch attempt against the shop geofence coordinates. Punches outside the permitted radius are rejected and logged here.
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="p-3.5">Timestamp</th>
                  <th className="p-3.5">Employee</th>
                  <th className="p-3.5">Target Shop</th>
                  <th className="p-3.5">Distance From Geofence</th>
                  <th className="p-3.5">GPS Coordinates</th>
                  <th className="p-3.5">Status & Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredViolations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      No GPS violations recorded.
                    </td>
                  </tr>
                ) : (
                  filteredViolations.map((v) => (
                    <tr key={v.id} className="hover:bg-rose-50/30 transition">
                      <td className="p-3.5 text-slate-500 whitespace-nowrap">
                        {new Date(v.timestamp).toLocaleString()}
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center space-x-2.5">
                          <UserAvatar record={v.employee} name={v.employee?.fullName || 'Unknown Employee'} size="sm" />
                          <div>
                            <p className="font-bold text-slate-900">{v.employee?.fullName || 'Unknown Employee'}</p>
                            <p className="text-[11px] text-slate-400 font-mono">
                              {v.employee?.employeeCode || v.employeeId || '—'}
                              {v.employee?.designation ? ` · ${v.employee.designation}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5 font-bold text-slate-800">{v.shop?.name || 'Shop Location'}</td>
                      <td className="p-3.5">
                        <span className="font-black text-rose-600">
                          {Math.round(v.distanceMeters)} meters away
                        </span>
                        <p className="text-[10px] text-slate-400">Allowed: {v.shop?.geofenceRadius || 100}m</p>
                      </td>
                      <td className="p-3.5 text-slate-500 font-mono text-[11px]">
                        {v.latitude.toFixed(5)}, {v.longitude.toFixed(5)}
                      </td>
                      <td className="p-3.5">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                          REJECTED
                        </span>
                        <p className="text-[11px] text-rose-700 mt-1 font-medium">{v.errorMessage}</p>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
