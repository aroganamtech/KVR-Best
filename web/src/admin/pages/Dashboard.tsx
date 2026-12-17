import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  Users,
  Building2,
  UserCheck,
  UserX,
  CalendarDays,
  AlertTriangle,
  Briefcase,
  Clock,
  MapPin,
  RefreshCw,
  TrendingUp,
  ArrowUpRight,
  ShieldAlert,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [charts, setCharts] = useState<any>(null);
  const [activities, setActivities] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, [user]);

  const fetchDashboardData = async () => {
    setIsLoading(true);
    try {
      const [statsRes, chartsRes, actRes] = await Promise.all([
        api.get('/dashboard/stats'),
        api.get('/dashboard/charts'),
        api.get('/dashboard/activities'),
      ]);

      if (statsRes.data.success) setStats(statsRes.data.data);
      if (chartsRes.data.success) setCharts(chartsRes.data.charts);
      if (actRes.data.success) setActivities(actRes.data.activities);
    } catch (e) {
      console.error('Error loading dashboard data', e);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading && !stats) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-3">
          <RefreshCw className="w-8 h-8 text-sky-600 animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-500">Loading Workforce Metrics...</p>
        </div>
      </div>
    );
  }

  const statCards = [
    { title: 'Total Employees', value: stats?.totalEmployees ?? 0, icon: Users, color: 'text-blue-600', bg: 'bg-blue-50', sub: `${stats?.permanentEmployees || 0} Perm · ${stats?.temporaryEmployees || 0} Temp` },
    { title: 'Present Today', value: stats?.presentEmployees ?? 0, icon: UserCheck, color: 'text-sky-600', bg: 'bg-sky-50', sub: 'Verified by GPS' },
    { title: 'Absent Today', value: stats?.absentEmployees ?? 0, icon: UserX, color: 'text-rose-600', bg: 'bg-rose-50', sub: 'Not Punched' },
    { title: 'On Leave', value: stats?.employeesOnLeave ?? 0, icon: CalendarDays, color: 'text-amber-600', bg: 'bg-amber-50', sub: 'Approved Leave' },
    { title: 'Total Shops', value: stats?.totalShops ?? 0, icon: Building2, color: 'text-indigo-600', bg: 'bg-indigo-50', sub: 'With Active Geofence' },
    { title: 'Active Supervisors', value: stats?.activeSupervisors ?? 0, icon: Users, color: 'text-teal-600', bg: 'bg-teal-50', sub: 'Field Operations' },
    { title: 'Marketing Execs', value: stats?.marketingExecutives ?? 0, icon: Briefcase, color: 'text-sky-600', bg: 'bg-sky-50', sub: 'Field Visit Team' },
    { title: 'Pending Leaves', value: stats?.pendingLeaveRequests ?? 0, icon: Clock, color: 'text-orange-600', bg: 'bg-orange-50', sub: 'Requires Review' },
    { title: 'GPS Violations', value: stats?.gpsViolations ?? 0, icon: AlertTriangle, color: 'text-red-600', bg: 'bg-red-50', sub: 'Outside Geofence' },
    { title: "Today's Field Visits", value: stats?.todayFieldVisits ?? 0, icon: MapPin, color: 'text-teal-700', bg: 'bg-teal-50', sub: `${stats?.completedFieldVisits || 0} Completed` },
  ];

  return (
    <div className="space-y-6">
      {/* Title & Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Workforce Intelligence Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Real-time GPS geofence tracking, attendance metrics, and shift allocations.
          </p>
        </div>
        <button
          onClick={fetchDashboardData}
          disabled={isLoading}
          className="flex items-center space-x-2 px-3.5 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 shadow-xs transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* 10 Statistics Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {statCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={idx}
              className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs hover:border-sky-300 transition group"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{card.title}</span>
                <div className={`p-2 rounded-lg ${card.bg}`}>
                  <Icon className={`w-4 h-4 ${card.color}`} />
                </div>
              </div>
              <div className="text-2xl font-black text-slate-900 group-hover:text-sky-700 transition">
                {card.value}
              </div>
              <p className="text-[11px] text-slate-400 font-medium mt-1 truncate">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Attendance Trend */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-800 text-sm">Weekly Attendance Trend</h3>
              <p className="text-xs text-slate-400">Past 7 days GPS-verified attendance</p>
            </div>
            <span className="px-2 py-0.5 bg-sky-50 text-sky-700 text-xs font-bold rounded-md border border-sky-200">
              Live Feed
            </span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts?.weeklyTrend || []}>
                <defs>
                  <linearGradient id="colorPresent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1b357f" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#00acd2" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="day" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip />
                <Area type="monotone" dataKey="present" stroke="#1b357f" strokeWidth={2.5} fillOpacity={1} fill="url(#colorPresent)" name="Present" />
                <Area type="monotone" dataKey="late" stroke="#f59e0b" strokeWidth={2} fillOpacity={0} fill="#f59e0b" name="Late Arrival" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Shop-wise Attendance Distribution */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-800 text-sm">Shop-Wise Attendance</h3>
              <p className="text-xs text-slate-400">Today's present headcount by shop</p>
            </div>
            <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-xs font-bold rounded-md border border-blue-200">
              Shops
            </span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts?.shopAttendance || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} interval={0} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip />
                <Bar dataKey="present" fill="#1b357f" radius={[4, 4, 0, 0]} name="Present Staff" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Activities Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Check-Ins & Check-Outs */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-sky-600" />
              Recent Attendance Punches
            </h3>
            <span className="text-xs text-slate-400">GPS Verified</span>
          </div>
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {activities?.recentPunches?.length === 0 ? (
              <p className="p-4 text-xs text-slate-400 text-center">No attendance punches recorded yet</p>
            ) : (
              activities?.recentPunches?.map((att: any) => (
                <div key={att.id} className="p-3.5 hover:bg-slate-50 transition flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center text-xs">
                      {att.employee?.fullName?.charAt(0) || 'E'}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-800">{att.employee?.fullName}</p>
                      <p className="text-[11px] text-slate-500">
                        {att.shop?.name} · {att.shift?.name}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-800 rounded-full">
                      {att.checkInTime ? new Date(att.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Pending'}
                    </span>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {att.checkInDistance ? `${Math.round(att.checkInDistance)}m from shop` : 'Verified'}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* GPS Violations & Alerts */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              Invalid GPS Attempts (Geofence Violations)
            </h3>
            <span className="text-xs text-rose-600 font-bold">Auto-Logged</span>
          </div>
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {activities?.invalidAttempts?.length === 0 ? (
              <p className="p-4 text-xs text-slate-400 text-center">No GPS violations logged today</p>
            ) : (
              activities?.invalidAttempts?.map((viol: any) => (
                <div key={viol.id} className="p-3.5 hover:bg-rose-50/50 transition flex items-start justify-between">
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-rose-900">{viol.errorMessage}</p>
                    <p className="text-[11px] text-slate-500">
                      Target: {viol.shop?.name} · {Math.round(viol.distanceMeters)}m distance
                    </p>
                  </div>
                  <span className="text-[10px] text-slate-400 whitespace-nowrap ml-2">
                    {new Date(viol.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
