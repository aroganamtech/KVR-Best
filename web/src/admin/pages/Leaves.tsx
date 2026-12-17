import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { UserAvatar } from '../components/ui/UserAvatar';
import {
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  UserCheck,
  Calendar,
  Plus,
  X,
  UserPlus,
  Sparkles,
} from 'lucide-react';

export const Leaves: React.FC = () => {
  const [requests, setRequests] = useState<any[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<any[]>([]);
  const [tempEmployees, setTempEmployees] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [isLoading, setIsLoading] = useState(true);

  // Approve modal state
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [tempReplacementId, setTempReplacementId] = useState('');
  const [approvalRemarks, setApprovalRemarks] = useState('');

  // Reject modal state
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectRemarks, setRejectRemarks] = useState('');

  useEffect(() => {
    fetchData();
  }, [statusFilter]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const statusParam = statusFilter === 'ALL' ? '' : `?status=${statusFilter}`;
      const [reqRes, typeRes, tempRes] = await Promise.all([
        api.get(`/leaves/requests${statusParam}`),
        api.get('/leaves/types'),
        api.get('/employees?type=TEMPORARY'),
      ]);

      if (reqRes.data.success) setRequests(reqRes.data.leaveRequests);
      if (typeRes.data.success) setLeaveTypes(typeRes.data.leaveTypes);
      if (tempRes.data.success) setTempEmployees(tempRes.data.employees);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenApprove = (req: any) => {
    setSelectedRequest(req);
    setTempReplacementId(tempEmployees[0]?.id?.toString() || '');
    setApprovalRemarks('Approved by supervisor. Temp replacement cover assigned.');
    setShowApproveModal(true);
  };

  const handleOpenReject = (req: any) => {
    setSelectedRequest(req);
    setRejectRemarks('');
    setShowRejectModal(true);
  };

  const handleApproveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest) return;
    try {
      await api.post(`/leaves/requests/${selectedRequest.id}/approve`, {
        remarks: approvalRemarks,
        tempEmployeeId: tempReplacementId || undefined,
      });
      setShowApproveModal(false);
      fetchData();
    } catch (error: any) {
      alert(error.response?.data?.message || 'Approval failed');
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest) return;
    try {
      await api.post(`/leaves/requests/${selectedRequest.id}/reject`, {
        remarks: rejectRemarks || 'Shift shortage on requested dates',
      });
      setShowRejectModal(false);
      fetchData();
    } catch (error: any) {
      alert(error.response?.data?.message || 'Rejection failed');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-slate-900">Leave Workflow & Temporary Replacements</h1>
        <p className="text-sm text-slate-500">
          Review employee leave applications and assign temporary cover staff to guarantee shift continuity.
        </p>
      </div>

      {/* Tabs Filter */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between text-xs">
        <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-lg">
          {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 font-bold rounded-md transition ${
                statusFilter === tab
                  ? 'bg-white text-sky-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab === 'ALL' ? 'All Requests' : tab}
            </button>
          ))}
        </div>
      </div>

      {/* Request Cards / Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="p-3.5">Employee</th>
                <th className="p-3.5">Leave Type</th>
                <th className="p-3.5">Dates & Duration</th>
                <th className="p-3.5">Reason</th>
                <th className="p-3.5">Temporary Replacement</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    No leave requests found.
                  </td>
                </tr>
              ) : (
                requests.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50 transition">
                    <td className="p-3.5">
                      <div className="flex items-center space-x-2.5">
                        <UserAvatar record={r.employee} name={r.employee?.fullName} size="sm" />
                        <div>
                          <p className="font-bold text-slate-800">{r.employee?.fullName}</p>
                          <p className="text-[11px] text-slate-400">{r.employee?.employeeCode} · {r.employee?.department}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5">
                      <span className="px-2 py-0.5 bg-blue-50 text-blue-700 font-bold rounded-md border border-blue-200">
                        {r.leaveType?.name}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <p className="font-semibold text-slate-800">
                        {new Date(r.startDate).toLocaleDateString()} - {new Date(r.endDate).toLocaleDateString()}
                      </p>
                      <p className="text-[11px] text-slate-500 font-bold">{r.totalDays} Day(s)</p>
                    </td>
                    <td className="p-3.5 max-w-xs text-slate-700 truncate" title={r.reason}>
                      {r.reason}
                    </td>
                    <td className="p-3.5">
                      {r.temporaryAssignment ? (
                        <div className="flex items-center space-x-1.5 text-sky-800 bg-sky-50 px-2.5 py-1 rounded-md border border-sky-200">
                          <UserCheck className="w-3.5 h-3.5 text-sky-600" />
                          <span className="font-bold">{r.temporaryAssignment.assignedEmployee?.fullName}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">None assigned</span>
                      )}
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          r.status === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : r.status === 'PENDING'
                            ? 'bg-orange-100 text-orange-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-right space-x-1">
                      {r.status === 'PENDING' && (
                        <>
                          <button
                            onClick={() => handleOpenApprove(r)}
                            className="px-2.5 py-1 bg-sky-600 text-white font-bold rounded-md hover:bg-sky-700 shadow-xs transition"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleOpenReject(r)}
                            className="px-2.5 py-1 bg-rose-600 text-white font-bold rounded-md hover:bg-rose-700 shadow-xs transition"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {r.status !== 'PENDING' && (
                        <span className="text-[11px] text-slate-400">Reviewed</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Approve Modal with Temporary Replacement Option */}
      {showApproveModal && selectedRequest && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-slate-200 text-xs">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-sky-50">
              <h3 className="font-bold text-sky-950 flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-sky-600" />
                Approve Leave & Assign Replacement
              </h3>
              <button onClick={() => setShowApproveModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleApproveSubmit} className="p-6 space-y-4">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <p className="font-bold text-slate-800">{selectedRequest.employee?.fullName}</p>
                <p className="text-slate-500 mt-0.5">
                  Request: {selectedRequest.totalDays} day(s) from{' '}
                  {new Date(selectedRequest.startDate).toLocaleDateString()} to{' '}
                  {new Date(selectedRequest.endDate).toLocaleDateString()}
                </p>
                <p className="text-slate-600 mt-1 italic">"{selectedRequest.reason}"</p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-sky-600" />
                  Assign Temporary Replacement Associate (Optional)
                </label>
                <select
                  value={tempReplacementId}
                  onChange={(e) => setTempReplacementId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500 font-semibold"
                >
                  <option value="">No Temporary Replacement</option>
                  {tempEmployees.map((temp) => (
                    <option key={temp.id} value={temp.id}>
                      {temp.fullName} ({temp.employeeCode}) - Available
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  The temporary associate will be allocated to cover this shift and shop during the approved leave.
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Supervisor Remarks</label>
                <textarea
                  rows={3}
                  value={approvalRemarks}
                  onChange={(e) => setApprovalRemarks(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500"
                ></textarea>
              </div>

              <div className="pt-4 border-t border-slate-100 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowApproveModal(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 font-bold rounded-lg hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-sky-600 text-white font-bold rounded-lg hover:bg-sky-700 transition shadow-sm shadow-sky-200"
                >
                  Confirm Approval
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {showRejectModal && selectedRequest && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200 text-xs">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-rose-50">
              <h3 className="font-bold text-rose-950 flex items-center gap-2">
                <XCircle className="w-5 h-5 text-rose-600" />
                Reject Leave Request
              </h3>
              <button onClick={() => setShowRejectModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRejectSubmit} className="p-6 space-y-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Reason for Rejection (Mandatory)</label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Critical staff shortage on requested date."
                  value={rejectRemarks}
                  onChange={(e) => setRejectRemarks(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-rose-500"
                ></textarea>
              </div>

              <div className="pt-4 border-t border-slate-100 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowRejectModal(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 font-bold rounded-lg hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-rose-600 text-white font-bold rounded-lg hover:bg-rose-700 transition shadow-sm"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
