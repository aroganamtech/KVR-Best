import React, { useState, useEffect } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { UserAvatar } from '../ui/UserAvatar';
import {
  LayoutDashboard,
  Users,
  Building2,
  Store,
  MapPin,
  Clock,
  Calendar,
  Layers,
  CheckCircle2,
  FileText,
  Briefcase,
  Bell,
  BarChart3,
  Shield,
  History,
  Settings,
  LogOut,
  ChevronRight,
  Menu,
  X,
  UserCheck,
  AlertTriangle,
  Sparkles,
  UserCog,
  Globe,
  ChevronDown,
} from 'lucide-react';

export const AppLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);

  useEffect(() => {
    if (user && user.role !== 'SUPER_ADMIN' && user.role !== 'HR' && user.role !== 'MANAGER') {
      logout();
      navigate('/');
    }
  }, [user]);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    return () => clearInterval(interval);
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications');
      if (res.data.success) {
        setUnreadCount(res.data.unreadCount || 0);
        setNotifications(res.data.notifications?.slice(0, 5) || []);
      }
    } catch (e) {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setUnreadCount(0);
      fetchNotifications();
    } catch (e) {
      // ignore
    }
  };

  // 23 Modules Navigation filtered by Role
  type NavItem = {
    label: string;
    path: string;
    icon: any;
    roles: string[];
    badge?: number;
    children?: { label: string; path: string; roles?: string[] }[];
  };
  const navItems: NavItem[] = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, roles: ['SUPER_ADMIN', 'HR', 'MANAGER', 'SUPERVISOR'] },
    { label: 'Role Management', path: '/role-management', icon: UserCog, roles: ['SUPER_ADMIN', 'HR', 'MANAGER'] },
    { label: 'Message', path: '/employees', icon: Users, roles: ['SUPER_ADMIN', 'HR', 'MANAGER', 'SUPERVISOR'] },
    {
      label: 'Shop',
      path: '/shops',
      icon: Store,
      roles: ['SUPER_ADMIN', 'HR', 'MANAGER', 'SUPERVISOR'],
      children: [
        { label: 'Shops & Geofences', path: '/shops', roles: ['SUPER_ADMIN', 'HR', 'MANAGER', 'SUPERVISOR'] },
        { label: 'Vendors', path: '/vendors', roles: ['SUPER_ADMIN', 'HR', 'MANAGER'] },
      ],
    },
    { label: 'Attendance & GPS', path: '/attendance', icon: CheckCircle2, roles: ['SUPER_ADMIN', 'HR', 'MANAGER', 'SUPERVISOR'] },
    {
      label: 'Report',
      path: '/leaves',
      icon: FileText,
      roles: ['SUPER_ADMIN', 'HR', 'MANAGER', 'SUPERVISOR'],
      children: [
        { label: 'Leave & Replacements', path: '/leaves' },
        { label: 'Audit Logs', path: '/audit-logs', roles: ['SUPER_ADMIN'] },
      ],
    },
    { label: 'Marketing Field Visits', path: '/marketing', icon: Briefcase, roles: ['SUPER_ADMIN', 'HR', 'MANAGER', 'SUPERVISOR'] },
    { label: 'Roles & Permissions', path: '/roles-permissions', icon: Shield, roles: ['SUPER_ADMIN'] },
    {
      label: 'Website Edit',
      path: '/website-edit',
      icon: Globe,
      roles: ['SUPER_ADMIN'],
      children: [
        { label: 'Website Dashboard', path: '/website-edit' },
        { label: 'Job Openings', path: '/website-edit/jobs' },
        { label: 'Applications', path: '/website-edit/applications' },
      ],
    },
    { label: 'Settings', path: '/settings', icon: Settings, roles: ['SUPER_ADMIN'] },
  ];

  const filteredNav = navItems
    .filter((item) => user && item.roles.includes(user.role))
    .map((item) =>
      item.children
        ? { ...item, children: item.children.filter((c) => !c.roles || (user && c.roles.includes(user.role))) }
        : item
    );

  const roleColor =
    user?.role === 'SUPER_ADMIN'
      ? 'bg-purple-100 text-purple-800 border-purple-200'
      : user?.role === 'HR'
      ? 'bg-blue-100 text-blue-800 border-blue-200'
      : 'bg-teal-100 text-teal-800 border-teal-200';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Mobile Top bar */}
      <div className="md:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center space-x-2">
          <img src={`/kvradmin/logo.png`} alt="Geo Attendance" className="h-11 max-w-[200px] w-auto object-contain" />
        </div>
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
        >
          {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0 transition-transform duration-200 ease-in-out fixed md:static inset-y-0 left-0 z-50 w-72 bg-white border-r border-slate-200 flex flex-col shadow-sm`}
      >
        {/* Brand Header */}
        <div className="py-4 px-4 border-b border-slate-100 flex items-center justify-between">
          <Link to="/dashboard" className="flex items-center w-full">
            <img
              src={`/kvradmin/logo.png`}
              alt="Geo Attendance"
              className="h-14 sm:h-16 max-w-[230px] w-auto object-contain hover:opacity-95 transition"
            />
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="md:hidden text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Card */}
        <div className="p-4 mx-3 my-2 bg-gradient-to-r from-blue-50/70 to-slate-50 rounded-xl border border-blue-100">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-full bg-[#1b357f] text-white font-bold flex items-center justify-center shadow-xs">
              {user?.name?.charAt(0) || 'A'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-slate-800 truncate">{user?.name}</p>
              <span className="inline-block px-2 py-0.5 text-[10px] font-extrabold rounded-full bg-[#1b357f] text-white">
                Super Admin
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Items */}
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
          {filteredNav.map((item) => {
            const Icon = item.icon;
            if (item.children) {
              const open = item.children.some((c) => location.pathname.startsWith(c.path));
              return (
                <div key={item.path}>
                  <Link
                    to={item.path}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                      open ? 'bg-[#1b357f]/10 text-[#1b357f]' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <Icon className={`w-4 h-4 ${open ? 'text-[#1b357f]' : 'text-slate-500'}`} />
                      <span>{item.label}</span>
                    </div>
                    <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
                  </Link>
                  {open && (
                    <div className="mt-1 ml-5 pl-3 border-l border-slate-200 space-y-1">
                      {item.children.map((c) => {
                        const active = location.pathname === c.path;
                        return (
                          <Link
                            key={c.path}
                            to={c.path}
                            onClick={() => setSidebarOpen(false)}
                            className={`block px-3 py-2 rounded-lg text-[13px] font-medium transition-all ${
                              active ? 'bg-[#1b357f] text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                            }`}
                          >
                            {c.label}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-[#1b357f] text-white shadow-sm shadow-[#1b357f]/25'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge && item.badge > 0 ? (
                  <span className="px-1.5 py-0.5 text-xs font-bold bg-red-500 text-white rounded-full">
                    {item.badge}
                  </span>
                ) : (
                  isActive && <ChevronRight className="w-4 h-4 text-sky-200" />
                )}
              </Link>
            );
          })}
        </div>

        {/* Bottom Profile / Logout */}
        <div className="p-3 border-t border-slate-100">
          <button
            onClick={logout}
            className="w-full flex items-center justify-center space-x-2 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <header className="bg-white border-b border-slate-200 px-6 py-3 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-30 shadow-xs">
          {/* Super Admin Executive Identification */}
          <div className="flex items-center space-x-2.5">
            <div className="flex items-center space-x-2 px-3 py-1.5 bg-[#1b357f]/10 border border-[#1b357f]/20 rounded-lg">
              <Shield className="w-4 h-4 text-[#1b357f]" />
              <span className="text-xs font-black text-[#1b357f] tracking-wide">
                KVR BEST IFMS · Super Admin Web Portal
              </span>
            </div>
            <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-slate-500 bg-slate-100 rounded-md border border-slate-200">
              HR & Field Operations: KVR BEST Mobile App
            </span>
          </div>

          {/* Right Header items */}
          <div className="flex items-center space-x-4 ml-auto">
            {/* GPS Geofence Live Status Pill */}
            <div className="hidden sm:flex items-center space-x-1.5 px-3 py-1 bg-teal-50 text-teal-800 rounded-full border border-teal-200 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse"></span>
              <span>GPS Geofence Engine Online</span>
            </div>

            {/* Notifications Popover Toggle */}
            <div className="relative">
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors"
                title="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full ring-2 ring-white"></span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-slate-200 p-3 z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <h4 className="font-semibold text-sm text-slate-800">Notifications ({unreadCount})</h4>
                    <button
                      onClick={handleMarkAllRead}
                      className="text-xs text-teal-600 hover:text-teal-700 font-medium"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto mt-2">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4 text-center">No new notifications</p>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="py-2">
                          <p className="text-xs font-bold text-slate-800">{n.title}</p>
                          <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                          <span className="text-[10px] text-slate-400">
                            {new Date(n.createdAt).toLocaleTimeString()}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User profile menu */}
            <div className="relative pl-2 border-l border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu((v) => !v);
                  setShowNotifications(false);
                }}
                className="flex items-center space-x-2 px-2 py-1 rounded-xl hover:bg-slate-100 transition cursor-pointer"
                title="Profile Options"
              >
                <UserAvatar record={user} name={user?.name} size="sm" />
                <div className="hidden lg:block text-left">
                  <p className="text-xs font-bold text-slate-800">{user?.name}</p>
                  <p className="text-[10px] text-slate-500">{user?.email}</p>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                    showProfileMenu ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-50 text-xs">
                  <div className="px-3.5 py-2 border-b border-slate-100">
                    <p className="font-bold text-slate-900 truncate">{user?.name}</p>
                    <p className="text-[10px] text-slate-500 truncate">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowProfileMenu(false);
                      navigate('/profile');
                    }}
                    className="w-full px-3.5 py-2 text-left flex items-center space-x-2.5 text-slate-700 hover:bg-slate-50 font-semibold transition cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4 text-[#1b357f]" />
                    <span>My Profile</span>
                  </button>
                  {user?.role === 'SUPER_ADMIN' && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        navigate('/settings');
                      }}
                      className="w-full px-3.5 py-2 text-left flex items-center space-x-2.5 text-slate-700 hover:bg-slate-50 font-semibold transition cursor-pointer"
                    >
                      <Settings className="w-4 h-4 text-slate-500" />
                      <span>System Settings</span>
                    </button>
                  )}
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => {
                      setShowProfileMenu(false);
                      logout();
                      navigate('/');
                    }}
                    className="w-full px-3.5 py-2 text-left flex items-center space-x-2.5 text-rose-600 hover:bg-rose-50 font-semibold transition cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Outlet */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
