import React, { useState, useEffect } from 'react';
import api from '../services/api';
import {
  BarChart3,
  Download,
  Calendar,
  Users,
  CheckCircle2,
  Clock,
  Briefcase,
  FileText,
  Filter,
} from 'lucide-react';

export const Reports: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState<
    'EMPLOYEE' | 'ATTENDANCE' | 'SHIFTS' | 'LEAVE' | 'MARKETING'
  >('EMPLOYEE');

  const [reportData, setReportData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchReport();
  }, [activeCategory]);

  const fetchReport = async () => {
    setIsLoading(true);
    try {
      let endpoint = '/reports/employee';
      if (activeCategory === 'ATTENDANCE') endpoint = '/reports/attendance';
      else if (activeCategory === 'SHIFTS') endpoint = '/reports/shifts';
      else if (activeCategory === 'LEAVE') endpoint = '/reports/leave';
      else if (activeCategory === 'MARKETING') endpoint = '/reports/marketing';

      const res = await api.get(endpoint);
      if (res.data.success) {
        setReportData(res.data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExportCSV = () => {
    let headers: string[] = [];
    let rows: any[][] = [];

    if (activeCategory === 'EMPLOYEE' && reportData?.report) {
      headers = ['Code', 'Name', 'Type', 'Email', 'Phone', 'Department', 'Shop'];
      rows = reportData.report.map((e: any) => [
        e.employeeCode,
        e.fullName,
        e.employeeType,
        e.email,
        e.phone,
        e.department,
        e.shopAssignments[0]?.shop?.name || 'Unassigned',
      ]);
    } else if (activeCategory === 'ATTENDANCE' && reportData?.report) {
      headers = ['Date', 'Employee', 'Shop', 'Shift', 'In', 'Out', 'Hours', 'Status'];
      rows = reportData.report.map((a: any) => [
        new Date(a.date).toLocaleDateString(),
        a.employee?.fullName,
        a.shop?.name,
        a.shift?.name,
        a.checkInTime ? new Date(a.checkInTime).toLocaleTimeString() : 'N/A',
        a.checkOutTime ? new Date(a.checkOutTime).toLocaleTimeString() : 'N/A',
        a.workDurationMinutes ? `${Math.round(a.workDurationMinutes / 60)}h` : '0h',
        a.status,
      ]);
    } else if (activeCategory === 'LEAVE' && reportData?.leaveRequests) {
      headers = ['Employee', 'Leave Type', 'Start Date', 'End Date', 'Days', 'Status', 'Reason'];
      rows = reportData.leaveRequests.map((l: any) => [
        l.employee?.fullName,
        l.leaveType?.name,
        new Date(l.startDate).toLocaleDateString(),
        new Date(l.endDate).toLocaleDateString(),
        l.totalDays,
        l.status,
        l.reason,
      ]);
    } else if (activeCategory === 'MARKETING' && reportData?.visits) {
      headers = ['Executive', 'Shop', 'Date', 'Time Slot', 'Arrival', 'Status', 'Delay (Mins)'];
      rows = reportData.visits.map((v: any) => [
        v.employee?.fullName,
        v.shop?.name,
        new Date(v.scheduledDate).toLocaleDateString(),
        `${v.scheduledStartTime}-${v.scheduledEndTime}`,
        v.checkInTime ? new Date(v.checkInTime).toLocaleTimeString() : 'Pending',
        v.status,
        v.delayMinutes || 0,
      ]);
    }

    if (headers.length === 0) return;

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.map((f) => `"${f}"`).join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `report_${activeCategory.toLowerCase()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const categories = [
    { key: 'EMPLOYEE', label: 'Employee Directory & Types', icon: Users },
    { key: 'ATTENDANCE', label: 'Attendance & GPS Punch Logs', icon: CheckCircle2 },
    { key: 'SHIFTS', label: 'Shift Rosters & Replacements', icon: Clock },
    { key: 'LEAVE', label: 'Leave Balances & Approvals', icon: FileText },
    { key: 'MARKETING', label: 'Field Visits & Travel Delays', icon: Briefcase },
  ] as const;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Enterprise Reports & Analytics</h1>
          <p className="text-sm text-slate-500">
            Export comprehensive organizational intelligence across 5 administrative categories.
          </p>
        </div>
        <button
          onClick={handleExportCSV}
          className="flex items-center space-x-2 px-4 py-2 bg-sky-600 text-white text-xs font-bold rounded-lg hover:bg-sky-700 shadow-sm shadow-sky-200 transition"
        >
          <Download className="w-4 h-4" />
          <span>Export Category to CSV</span>
        </button>
      </div>

      {/* Category Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {categories.map((c) => {
          const Icon = c.icon;
          const isActive = activeCategory === c.key;
          return (
            <button
              key={c.key}
              onClick={() => setActiveCategory(c.key)}
              className={`p-3.5 rounded-xl border text-left transition ${
                isActive
                  ? 'bg-sky-600 text-white border-sky-600 shadow-sm shadow-sky-200'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              <Icon className={`w-5 h-5 mb-2 ${isActive ? 'text-white' : 'text-sky-600'}`} />
              <p className="font-bold text-xs leading-tight">{c.label}</p>
            </button>
          );
        })}
      </div>

      {/* Content Rendering */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 text-xs">
        {isLoading ? (
          <p className="text-center py-10 text-slate-400">Loading intelligence metrics...</p>
        ) : (
          <div>
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-800">
                {activeCategory} Report Results
              </h3>
              <span className="px-2.5 py-1 bg-sky-50 text-sky-800 rounded-md font-bold text-xs border border-sky-200">
                Live Data Synchronized
              </span>
            </div>

            <div className="overflow-x-auto">
              <pre className="bg-slate-50 p-4 rounded-lg font-mono text-[11px] text-slate-700 max-h-96 overflow-y-auto">
                {JSON.stringify(reportData, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
