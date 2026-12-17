import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { UserAvatar } from '../components/ui/UserAvatar';
import {
  Users,
  Search,
  Trash2,
  CheckCircle,
  XCircle,
  Clock,
  MapPin,
  Building2,
  Briefcase,
  Calendar,
  Send,
  X,
  MessageSquare,
  AlertCircle,
  Loader2,
  ChevronDown,
  ChevronRight,
  Mail,
  Phone,
  ShieldCheck,
  UserCog,
} from 'lucide-react';

export const Employees: React.FC = () => {
  const [employees, setEmployees] = useState<any[]>([]);
  const [shops, setShops] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'ALL' | 'PERMANENT' | 'TEMPORARY' | 'MARKETING_EXECUTIVE'>('ALL');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'HR' | 'MANAGER' | 'SUPERVISOR' | 'EMPLOYEE'>('ALL');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Selection, detail modal & messaging state
  const [selectedEmpIds, setSelectedEmpIds] = useState<string[]>([]);
  const [selectedDetailEmp, setSelectedDetailEmp] = useState<any | null>(null);
  const [showMessageModal, setShowMessageModal] = useState(false);
  const [messageForm, setMessageForm] = useState({
    target: 'ALL' as 'ALL' | 'SHOP' | 'INDIVIDUAL',
    shopId: '',
    title: '',
    message: '',
    type: 'ANNOUNCEMENT' as 'ANNOUNCEMENT' | 'URGENT' | 'GENERAL',
  });
  const [individualSearch, setIndividualSearch] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [messageAlert, setMessageAlert] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetchData();
  }, [activeTab, roleFilter]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (activeTab !== 'ALL') params.append('type', activeTab);
      if (roleFilter !== 'ALL') params.append('role', roleFilter);
      const queryStr = params.toString() ? `?${params.toString()}` : '';

      const [empRes, shopRes] = await Promise.all([
        api.get(`/employees${queryStr}`),
        api.get('/shops').catch(() => ({ data: { success: false, shops: [] } })),
      ]);
      if (empRes.data.success) setEmployees(empRes.data.employees);
      if (shopRes.data?.success) setShops(shopRes.data.shops);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeactivate = async (id: string) => {
    if (!window.confirm('Are you sure you want to permanently delete this employee? This will remove them from the system and database.')) return;
    try {
      await api.delete(`/employees/${id}`);
      fetchData();
    } catch (e) {
      alert('Failed to delete employee');
    }
  };

  const handleOpenMessageModal = (targetOverride?: 'ALL' | 'SHOP' | 'INDIVIDUAL') => {
    setMessageAlert(null);
    const target = targetOverride || (selectedEmpIds.length > 0 ? 'INDIVIDUAL' : 'ALL');
    setMessageForm({
      target,
      shopId: shops[0]?.id || '',
      title: '',
      message: '',
      type: 'ANNOUNCEMENT',
    });
    setShowMessageModal(true);
  };

  const handleOpenDirectMessage = (emp: any) => {
    setSelectedEmpIds([emp.id]);
    setMessageAlert(null);
    setMessageForm({
      target: 'INDIVIDUAL',
      shopId: emp.shopAssignments[0]?.shopId || emp.currentShopId || '',
      title: '',
      message: '',
      type: 'ANNOUNCEMENT',
    });
    setShowMessageModal(true);
  };

  const handleToggleSelectAll = () => {
    if (selectedEmpIds.length === filteredEmployees.length) {
      setSelectedEmpIds([]);
    } else {
      setSelectedEmpIds(filteredEmployees.map((e) => e.id));
    }
  };

  const handleToggleSelectEmp = (id: string) => {
    setSelectedEmpIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageForm.title.trim() || !messageForm.message.trim()) {
      setMessageAlert({ type: 'error', text: 'Please enter both a title and message body.' });
      return;
    }

    const payload: any = {
      title: messageForm.title.trim(),
      message: messageForm.message.trim(),
      type: messageForm.type,
      target: messageForm.target,
    };

    if (messageForm.target === 'SHOP') {
      if (!messageForm.shopId) {
        setMessageAlert({ type: 'error', text: 'Please select a shop.' });
        return;
      }
      payload.shopId = messageForm.shopId;
    } else if (messageForm.target === 'INDIVIDUAL') {
      if (selectedEmpIds.length === 0) {
        setMessageAlert({ type: 'error', text: 'Please select at least one employee recipient.' });
        return;
      }
      const userIds = selectedEmpIds
        .map((empId) => {
          const found = employees.find((x) => x.id === empId);
          return found?.userId || found?.user?.id || empId;
        })
        .filter(Boolean);
      payload.userIds = userIds;
    }

    setSendingMessage(true);
    setMessageAlert(null);
    try {
      const res = await api.post('/notifications/send', payload);
      setMessageAlert({ type: 'success', text: res.data.message || 'Message sent successfully!' });
      setSelectedEmpIds([]);
      setTimeout(() => {
        setShowMessageModal(false);
        setMessageAlert(null);
      }, 1500);
    } catch (err: any) {
      setMessageAlert({ type: 'error', text: err.response?.data?.message || 'Failed to send message.' });
    } finally {
      setSendingMessage(false);
    }
  };

  const filteredEmployees = employees.filter((e) => {
    const matchesSearch =
      e.fullName.toLowerCase().includes(search.toLowerCase()) ||
      e.employeeCode.toLowerCase().includes(search.toLowerCase()) ||
      e.email.toLowerCase().includes(search.toLowerCase());
    return matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Workforce Directory</h1>
          <p className="text-sm text-slate-500">
            Manage permanent, temporary cover staff, and marketing executive field teams.
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => handleOpenMessageModal()}
            className="flex items-center space-x-2 px-3.5 py-2 bg-[#1b357f] text-white text-xs font-bold rounded-lg hover:bg-[#142963] shadow-xs transition cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>
              {selectedEmpIds.length > 0 ? `Send Message (${selectedEmpIds.length})` : 'Send Message'}
            </span>
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        {/* Dropdowns */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Employee Type / Role Dropdown */}
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Employee Type:</span>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as any)}
              className="px-3 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 text-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer hover:bg-slate-100 transition shadow-xs"
            >
              <option value="ALL">All Roles</option>
              <option value="HR">HR</option>
              <option value="MANAGER">Manager</option>
              <option value="SUPERVISOR">Supervisor</option>
              <option value="EMPLOYEE">Employee</option>
            </select>
          </div>

          {/* Category Dropdown */}
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Category:</span>
            <select
              value={activeTab}
              onChange={(e) => setActiveTab(e.target.value as any)}
              className="px-3 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 text-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer hover:bg-slate-100 transition shadow-xs"
            >
              <option value="ALL">All Staff</option>
              <option value="PERMANENT">Permanent</option>
              <option value="TEMPORARY">Temporary Cover</option>
              <option value="MARKETING_EXECUTIVE">Marketing Execs</option>
            </select>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, code, email..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="p-3.5 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={filteredEmployees.length > 0 && selectedEmpIds.length === filteredEmployees.length}
                    onChange={handleToggleSelectAll}
                    className="w-4 h-4 rounded border-slate-300 text-[#1b357f] focus:ring-[#1b357f] cursor-pointer"
                    title="Select all"
                  />
                </th>
                <th className="p-3.5 whitespace-nowrap">Emp ID</th>
                <th className="p-3.5 whitespace-nowrap">Emp Name</th>
                <th className="p-3.5 whitespace-nowrap">Emp Type / Role</th>
                <th className="p-3.5 whitespace-nowrap">Category</th>
                <th className="p-3.5 whitespace-nowrap">Department / Role</th>
                <th className="p-3.5 whitespace-nowrap">Assigned Shop</th>
                <th className="p-3.5 whitespace-nowrap">Shift, Alter Shift & Leave</th>
                <th className="p-3.5 whitespace-nowrap">Status</th>
                <th className="p-3.5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={10} className="p-8 text-center text-slate-400">
                    No employees matching the selected criteria.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => {
                  const shop = emp.shopAssignments[0]?.shop;
                  const baseShift = emp.employeeShifts[0]?.shift;
                  const coveringAssignment = emp.tempReplacements?.[0];
                  const coveredByAssignment = emp.tempReplacedFor?.[0];
                  const activeLeave = emp.leaveRequests?.[0];
                  const totalLeaveDays = emp.leaveBalances?.reduce((sum: number, b: any) => sum + (b.remainingDays ?? 0), 0);

                  return (
                    <tr key={emp.id} className="hover:bg-slate-50 transition">
                      {/* Checkbox */}
                      <td className="p-3.5 text-center">
                        <input
                          type="checkbox"
                          checked={selectedEmpIds.includes(emp.id)}
                          onChange={() => handleToggleSelectEmp(emp.id)}
                          className="w-4 h-4 rounded border-slate-300 text-[#1b357f] focus:ring-[#1b357f] cursor-pointer"
                        />
                      </td>

                      {/* 1. Emp ID */}
                      <td className="p-3.5 font-mono font-bold text-slate-900 whitespace-nowrap">
                        <span className="px-2.5 py-1 bg-slate-100 rounded-md border border-slate-200 text-xs">
                          {emp.employeeCode}
                        </span>
                      </td>

                      {/* 2. Emp Name (Click to open details on screen) */}
                      <td
                        onClick={() => setSelectedDetailEmp(emp)}
                        className="p-3.5 cursor-pointer group select-none"
                        title="Click to view employee details"
                      >
                        <div className="flex items-center space-x-3">
                          <UserAvatar record={emp} name={emp.fullName} size="sm" />
                          <div className="min-w-0">
                            <p className="font-bold text-slate-800 group-hover:text-[#1b357f] group-hover:underline truncate transition">
                              {emp.fullName}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">{emp.email || emp.phone || '—'}</p>
                            {emp.supervisor && (
                              <p className="text-[10px] text-indigo-600 font-medium truncate">Sup: {emp.supervisor.fullName}</p>
                            )}
                            {emp.hrUser && (
                              <p className="text-[10px] text-slate-400 truncate">HR: {emp.hrUser.name}</p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* 3. Emp Type / Role */}
                      <td className="p-3.5 whitespace-nowrap">
                        {(() => {
                          const roleName = emp.user?.role?.name || (emp.employeeCode?.startsWith('HR') ? 'HR' : emp.employeeCode?.startsWith('SUP') ? 'SUPERVISOR' : 'EMPLOYEE');
                          if (roleName === 'HR') {
                            return (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border bg-purple-50 text-purple-700 border-purple-200">
                                HR
                              </span>
                            );
                          }
                          if (roleName === 'SUPERVISOR') {
                            return (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border bg-amber-50 text-amber-700 border-amber-200">
                                Supervisor
                              </span>
                            );
                          }
                          if (roleName === 'MARKETING_EXECUTIVE') {
                            return (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border bg-indigo-50 text-indigo-700 border-indigo-200">
                                Marketing Exec
                              </span>
                            );
                          }
                          return (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border bg-sky-50 text-sky-700 border-sky-200">
                              Employee
                            </span>
                          );
                        })()}
                      </td>

                      {/* 4. Category */}
                      <td className="p-3.5 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            emp.employeeType === 'PERMANENT'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : emp.employeeType === 'TEMPORARY'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-purple-50 text-purple-700 border-purple-200'
                          }`}
                        >
                          {emp.employeeType}
                        </span>
                      </td>

                      {/* 5. Department / Role */}
                      <td className="p-3.5">
                        <p className="font-semibold text-slate-700">{emp.designation}</p>
                        <p className="text-[11px] text-slate-400">{emp.department}</p>
                      </td>

                      {/* 6. Assigned Shop */}
                      <td className="p-3.5">
                        {shop ? (
                          <div className="flex items-center space-x-1 text-slate-700">
                            <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                            <span className="truncate max-w-[160px]">{shop.name}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Unassigned</span>
                        )}
                      </td>

                      {/* 7. Shift, Alter Shift & Leave */}
                      <td className="p-3.5 min-w-[210px]">
                        <div className="space-y-1.5">
                          {/* Shift */}
                          <div className="flex items-center space-x-1.5 text-xs">
                            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            {baseShift ? (
                              <span className="font-semibold text-slate-800">
                                {baseShift.name} <span className="text-slate-400 font-normal">({baseShift.startTime}-{baseShift.endTime})</span>
                              </span>
                            ) : (
                              <span className="text-slate-400 italic">No Shift</span>
                            )}
                          </div>

                          {/* Alter Shift */}
                          {coveringAssignment && (
                            <div className="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                              <span>Alter: {coveringAssignment.shift?.name || 'Covering'}</span>
                              {coveringAssignment.originalEmployee && (
                                <span className="text-amber-600 font-normal">for {coveringAssignment.originalEmployee.fullName}</span>
                              )}
                            </div>
                          )}
                          {!coveringAssignment && coveredByAssignment && (
                            <div className="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-800 border border-blue-200">
                              <span>Alter: Covered by {coveredByAssignment.assignedEmployee?.fullName || 'Temp'}</span>
                            </div>
                          )}

                          {/* Leave */}
                          {activeLeave ? (
                            <div className={`inline-flex items-center space-x-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                              activeLeave.status === 'APPROVED'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}>
                              <Calendar className="w-3 h-3" />
                              <span>Leave: {activeLeave.leaveType?.name || 'Leave'} ({activeLeave.status})</span>
                            </div>
                          ) : typeof totalLeaveDays === 'number' && totalLeaveDays > 0 ? (
                            <p className="text-[10px] text-slate-400">
                              Leave: <span className="font-medium text-slate-600">{totalLeaveDays}d bal</span>
                            </p>
                          ) : null}
                        </div>
                      </td>

                      {/* 8. Status */}
                      <td className="p-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            emp.employmentStatus === 'ACTIVE'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {emp.employmentStatus === 'ACTIVE' ? (
                            <CheckCircle className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                          <span>{emp.employmentStatus}</span>
                        </span>
                      </td>

                      {/* 9. Actions */}
                      <td className="p-3.5 text-right whitespace-nowrap space-x-2">
                        <button
                          onClick={() => handleOpenDirectMessage(emp)}
                          className="p-1 text-slate-500 hover:text-[#1b357f] transition cursor-pointer"
                          title={`Send message to ${emp.fullName}`}
                        >
                          <Send className="w-4 h-4 inline" />
                        </button>
                        <button
                          onClick={() => handleDeactivate(emp.id)}
                          className="p-1 text-slate-500 hover:text-red-700 transition cursor-pointer"
                          title="Deactivate"
                        >
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Employee Details Full-Screen Overlay Modal */}
      {selectedDetailEmp && (() => {
        const emp = selectedDetailEmp;
        const baseShift = emp.employeeShifts?.[0]?.shift;
        const coveringAssignment = emp.tempReplacements?.[0];
        const coveredByAssignment = emp.tempReplacedFor?.[0];
        const activeLeave = emp.leaveRequests?.[0];
        const totalLeaveDays = emp.leaveBalances?.reduce((sum: number, b: any) => sum + (b.remainingDays ?? 0), 0);

        return (
          <div
            onClick={() => setSelectedDetailEmp(null)}
            className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
            >
              {/* Modal Gradient Header */}
              <div className="bg-gradient-to-r from-[#1b357f] via-[#2445a0] to-[#00acd2] px-6 py-5 flex items-center justify-between gap-4 shrink-0">
                <div className="flex items-center space-x-4 min-w-0">
                  <div className="p-1 bg-white rounded-full shadow-md shrink-0">
                    <UserAvatar record={emp} name={emp.fullName} size="lg" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center flex-wrap gap-2">
                      <h3 className="text-lg font-black text-white truncate">{emp.fullName}</h3>
                      <span className="px-2 py-0.5 rounded bg-white/20 text-white border border-white/30 font-mono text-[11px] font-bold">
                        {emp.employeeCode}
                      </span>
                    </div>
                    <p className="text-xs text-blue-100 mt-1 truncate">
                      {emp.designation || 'Staff'} · {emp.department || 'Operations'}
                      {emp.user?.username ? ` · @${emp.user.username}` : ''}
                    </p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          emp.employmentStatus === 'ACTIVE'
                            ? 'bg-emerald-400/25 text-emerald-100 border border-emerald-300/40'
                            : 'bg-rose-400/25 text-rose-100 border border-rose-300/40'
                        }`}
                      >
                        {emp.employmentStatus}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/15 text-white border border-white/25">
                        {emp.employeeType}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedDetailEmp(null)}
                  className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition cursor-pointer shrink-0 self-start"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto flex-1 space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Contact Details */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                      Contact Details
                    </p>
                    <p className="flex items-center gap-2 text-slate-800 font-semibold break-all">
                      <Mail className="w-4 h-4 text-sky-600 shrink-0" />
                      <span>{emp.email || '—'}</span>
                    </p>
                    <p className="flex items-center gap-2 text-slate-800 font-semibold">
                      <Phone className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{emp.phone || '—'}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-200/60">
                      Joining Date:{' '}
                      <span className="font-bold text-slate-700">
                        {emp.joiningDate ? new Date(emp.joiningDate).toLocaleDateString() : '—'}
                      </span>
                    </p>
                  </div>

                  {/* Reporting Hierarchy */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                      Reporting Hierarchy
                    </p>
                    <p className="flex items-center gap-2 text-slate-800 font-medium">
                      <UserCog className="w-4 h-4 text-purple-600 shrink-0" />
                      <span>
                        HR: <strong className="text-slate-900">{emp.hrUser?.name || 'Not Assigned'}</strong>
                      </span>
                    </p>
                    <p className="flex items-center gap-2 text-slate-800 font-medium">
                      <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0" />
                      <span>
                        Supervisor: <strong className="text-slate-900">{emp.supervisor?.fullName || 'Not Assigned'}</strong>
                      </span>
                    </p>
                    {(emp.district || emp.pinCode || emp.address) && (
                      <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-200/60">
                        Location:{' '}
                        <span className="font-bold text-slate-700">
                          {[emp.district, emp.pinCode].filter(Boolean).join(' - ') || emp.address}
                        </span>
                      </p>
                    )}
                  </div>

                  {/* Assigned Shop(s) */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                      Assigned Shop(s)
                    </p>
                    {emp.shopAssignments && emp.shopAssignments.length > 0 ? (
                      <div className="space-y-1.5">
                        {emp.shopAssignments.map((sa: any) => (
                          <div
                            key={sa.id || sa.shopId}
                            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-sky-200 text-sky-900 font-bold"
                          >
                            <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                            <span>
                              {sa.shop?.shopCode ? `${sa.shop.shopCode} · ` : ''}
                              {sa.shop?.name || 'Shop'}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-slate-400 italic">No shop assigned</p>
                    )}
                  </div>

                  {/* Shift & Leave */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                      Shift & Leave Summary
                    </p>
                    <p className="flex items-center gap-2 text-slate-800 font-semibold">
                      <Clock className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>
                        {baseShift
                          ? `${baseShift.name} (${baseShift.startTime} - ${baseShift.endTime})`
                          : 'No Shift Assigned'}
                      </span>
                    </p>
                    {coveringAssignment && (
                      <p className="text-[11px] text-amber-700 font-semibold">
                        Alter Shift: Covering {coveringAssignment.shift?.name || ''} for {coveringAssignment.originalEmployee?.fullName || ''}
                      </p>
                    )}
                    {coveredByAssignment && (
                      <p className="text-[11px] text-sky-700 font-semibold">
                        Covered by: {coveredByAssignment.assignedEmployee?.fullName || ''}
                      </p>
                    )}
                    <p className="flex items-center gap-2 text-slate-800 font-semibold pt-1 border-t border-slate-200/60">
                      <Calendar className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        {activeLeave
                          ? `${activeLeave.leaveType?.name || 'Leave'} (${activeLeave.status})`
                          : typeof totalLeaveDays === 'number'
                          ? `Leave Balance: ${totalLeaveDays} days`
                          : 'No active leave'}
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end space-x-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedDetailEmp(null)}
                  className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-bold rounded-lg hover:bg-slate-100 transition cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = emp;
                    setSelectedDetailEmp(null);
                    handleOpenDirectMessage(target);
                  }}
                  className="flex items-center space-x-1.5 px-4 py-2 bg-[#1b357f] hover:bg-[#142963] text-white text-xs font-bold rounded-lg shadow-xs transition cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Message</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Send Message / Broadcast Modal */}
      {showMessageModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-gradient-to-r from-[#1b357f] to-[#142963] text-white flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-white/10 rounded-lg">
                  <MessageSquare className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white">Send Workforce Message</h3>
                  <p className="text-xs text-blue-100">Broadcast updates to all, a branch, or selected individuals</p>
                </div>
              </div>
              <button
                onClick={() => setShowMessageModal(false)}
                className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSendMessage} className="p-6 space-y-4">
              {messageAlert && (
                <div
                  className={`p-3 rounded-lg text-xs flex items-center space-x-2 ${
                    messageAlert.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-rose-50 text-rose-800 border border-rose-200'
                  }`}
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{messageAlert.text}</span>
                </div>
              )}

              {/* Target Options */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Target Audience *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setMessageForm({ ...messageForm, target: 'ALL' })}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      messageForm.target === 'ALL'
                        ? 'border-[#1b357f] bg-blue-50/50 ring-2 ring-[#1b357f]/20'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className={`text-xs font-bold ${messageForm.target === 'ALL' ? 'text-[#1b357f]' : 'text-slate-800'}`}>
                      All Staff
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">Send to everyone</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMessageForm({ ...messageForm, target: 'SHOP' })}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      messageForm.target === 'SHOP'
                        ? 'border-[#1b357f] bg-blue-50/50 ring-2 ring-[#1b357f]/20'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className={`text-xs font-bold ${messageForm.target === 'SHOP' ? 'text-[#1b357f]' : 'text-slate-800'}`}>
                      Particular Shop
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">Specific shop branch</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMessageForm({ ...messageForm, target: 'INDIVIDUAL' })}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      messageForm.target === 'INDIVIDUAL'
                        ? 'border-[#1b357f] bg-blue-50/50 ring-2 ring-[#1b357f]/20'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className={`text-xs font-bold ${messageForm.target === 'INDIVIDUAL' ? 'text-[#1b357f]' : 'text-slate-800'}`}>
                      Selected Person(s)
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      {selectedEmpIds.length} recipient{selectedEmpIds.length === 1 ? '' : 's'}
                    </p>
                  </button>
                </div>
              </div>

              {/* Specific Shop Selector */}
              {messageForm.target === 'SHOP' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Select Shop Branch *
                  </label>
                  <select
                    value={messageForm.shopId}
                    onChange={(e) => setMessageForm({ ...messageForm, shopId: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-[#1b357f] bg-white cursor-pointer"
                    required
                  >
                    <option value="">-- Choose a Shop --</option>
                    {shops.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.shopCode || s.code || 'Branch'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Individual / Selected Employees List & Filter */}
              {messageForm.target === 'INDIVIDUAL' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Recipients ({selectedEmpIds.length} selected) *
                    </label>
                    <div className="space-x-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setSelectedEmpIds(employees.map((e) => e.id))}
                        className="text-[#1b357f] font-semibold hover:underline cursor-pointer"
                      >
                        Select All
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={() => setSelectedEmpIds([])}
                        className="text-slate-500 hover:underline cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={individualSearch}
                    onChange={(e) => setIndividualSearch(e.target.value)}
                    placeholder="Search by name or code..."
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-[#1b357f]"
                  />

                  <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100 bg-slate-50/50">
                    {employees
                      .filter((e) => {
                        if (!individualSearch) return true;
                        const q = individualSearch.toLowerCase();
                        return (
                          e.fullName?.toLowerCase().includes(q) ||
                          e.employeeCode?.toLowerCase().includes(q)
                        );
                      })
                      .map((e) => {
                        const isChecked = selectedEmpIds.includes(e.id);
                        return (
                          <label
                            key={e.id}
                            className={`flex items-center space-x-2.5 p-2 text-xs hover:bg-slate-100/80 cursor-pointer transition ${
                              isChecked ? 'bg-blue-50/60' : ''
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleSelectEmp(e.id)}
                              className="w-3.5 h-3.5 rounded border-slate-300 text-[#1b357f] focus:ring-[#1b357f] cursor-pointer"
                            />
                            <div className="min-w-0 flex-1 flex items-center justify-between">
                              <span className="font-semibold text-slate-800 truncate">
                                {e.fullName} <span className="font-mono text-slate-400 font-normal">({e.employeeCode})</span>
                              </span>
                              <span className="text-[10px] text-slate-500 truncate ml-2">
                                {e.shopAssignments?.[0]?.shop?.name || e.department || 'Unassigned'}
                              </span>
                            </div>
                          </label>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Message Type / Priority */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Message Type
                  </label>
                  <select
                    value={messageForm.type}
                    onChange={(e) => setMessageForm({ ...messageForm, type: e.target.value as any })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-[#1b357f] bg-white cursor-pointer"
                  >
                    <option value="ANNOUNCEMENT">Announcement</option>
                    <option value="URGENT">Urgent Notice</option>
                    <option value="GENERAL">General Notice</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Subject / Title *
                  </label>
                  <input
                    type="text"
                    value={messageForm.title}
                    onChange={(e) => setMessageForm({ ...messageForm, title: e.target.value })}
                    placeholder="e.g. Schedule Update, Staff Meeting"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-[#1b357f]"
                    required
                  />
                </div>
              </div>

              {/* Message Body */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Message Content *
                </label>
                <textarea
                  value={messageForm.message}
                  onChange={(e) => setMessageForm({ ...messageForm, message: e.target.value })}
                  placeholder="Type your message to staff here..."
                  rows={4}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-[#1b357f] resize-none"
                  required
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowMessageModal(false)}
                  disabled={sendingMessage}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingMessage}
                  className="flex items-center space-x-2 px-4 py-2 bg-[#1b357f] text-white text-xs font-bold rounded-lg hover:bg-[#142963] transition shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {sendingMessage ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Now</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
