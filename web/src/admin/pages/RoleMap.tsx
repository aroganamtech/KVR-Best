import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Search,
  ChevronDown,
  ChevronRight,
  UserCog,
  ShieldCheck,
  Users,
  MapPin,
  Store,
  Loader2,
  Network,
  Briefcase,
  Phone,
  RefreshCw,
} from 'lucide-react';
import api from '../services/api';

interface ShopInfo {
  id: string;
  shopCode: string;
  name: string;
  district?: string | null;
}

interface EmpNode {
  id: string;
  userId?: string | null;
  fullName: string;
  employeeCode: string;
  username?: string | null;
  phone?: string | null;
  status: string;
  workType: string;
  employeeType: string;
  designation: string;
  department: string;
  shop: ShopInfo | null;
  marketingLocation: { id: string; name: string; area?: string | null; district?: string | null } | null;
}

interface SupNode {
  id: string;
  userId?: string | null;
  name: string;
  username?: string | null;
  supervisorCode: string;
  phone?: string | null;
  status: string;
  district?: string | null;
  shops: ShopInfo[];
  employees: EmpNode[];
}

interface ManagerNode {
  id: string;
  name: string;
  username?: string | null;
  email?: string | null;
  phone?: string | null;
  status: string;
  district?: string | null;
  employeeCode?: string | null;
  hrUserId?: string | null;
  shops: ShopInfo[];
  supervisors: SupNode[];
  totalEmployees: number;
}

interface HrNode {
  id: string;
  name: string;
  username?: string | null;
  email?: string | null;
  phone?: string | null;
  status: string;
  district?: string | null;
  employeeCode?: string | null;
  workplaceShop: ShopInfo | null;
  shops: ShopInfo[];
  managers?: ManagerNode[];
  supervisors: SupNode[];
  directEmployees: EmpNode[];
  totalEmployees: number;
}

/**
 * Renders a horizontal row of child nodes connected to a parent above via crisp org-chart root lines.
 */
const TreeBranchRow: React.FC<{ children: React.ReactNode[] }> = ({ children }) => {
  const count = children.length;
  if (count === 0) return null;

  return (
    <div className="flex flex-col items-center">
      {/* Vertical stem coming down from parent */}
      <div className="w-0.5 h-6 bg-slate-300" />
      <div className="flex items-start justify-center">
        {children.map((child, idx) => {
          const isFirst = idx === 0;
          const isLast = idx === count - 1;
          const isOnly = count === 1;
          return (
            <div key={idx} className="relative flex flex-col items-center px-3">
              {/* Horizontal connector bar across siblings */}
              {!isOnly && (
                <>
                  {!isFirst && (
                    <div className="absolute top-0 left-0 right-1/2 h-0.5 bg-slate-300" />
                  )}
                  {!isLast && (
                    <div className="absolute top-0 left-1/2 right-0 h-0.5 bg-slate-300" />
                  )}
                </>
              )}
              {/* Vertical drop into child card */}
              <div className="w-0.5 h-6 bg-slate-300" />
              {child}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const RoleMap: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hrs, setHrs] = useState<HrNode[]>([]);
  const [unassignedManagers, setUnassignedManagers] = useState<ManagerNode[]>([]);
  const [unassignedSups, setUnassignedSups] = useState<SupNode[]>([]);
  const [unassignedEmps, setUnassignedEmps] = useState<EmpNode[]>([]);
  const [search, setSearch] = useState('');
  const [selectedHrId, setSelectedHrId] = useState<string>('ALL');

  const [expandedHrs, setExpandedHrs] = useState<Record<string, boolean>>({});
  const [expandedManagers, setExpandedManagers] = useState<Record<string, boolean>>({});
  const [expandedSups, setExpandedSups] = useState<Record<string, boolean>>({});
  const [expandedShops, setExpandedShops] = useState<Record<string, boolean>>({});

  const loadRoleMap = () => {
    setLoading(true);
    setError('');
    api
      .get('/role-management/role-map')
      .then((r) => {
        const list: HrNode[] = r.data.hrs || [];
        setHrs(list);
        setUnassignedManagers(r.data.unassignedManagers || []);
        setUnassignedSups(r.data.unassignedSupervisors || []);
        setUnassignedEmps(r.data.unassignedEmployees || []);
        // Expand all HRs and Managers by default so the root tree is immediately visible
        const hInit: Record<string, boolean> = {};
        const mInit: Record<string, boolean> = {};
        list.forEach((h) => {
          hInit[h.id] = true;
          (h.managers || []).forEach((m) => {
            mInit[m.id] = true;
          });
        });
        setExpandedHrs((prev) => (Object.keys(prev).length > 0 ? prev : hInit));
        setExpandedManagers((prev) => (Object.keys(prev).length > 0 ? prev : mInit));
      })
      .catch((e: any) => {
        setError(e?.response?.data?.message || 'Failed to load Role Map');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadRoleMap();
  }, []);

  const toggleHr = (id: string) =>
    setExpandedHrs((prev) => ({ ...prev, [id]: !prev[id] }));

  const toggleManager = (id: string) =>
    setExpandedManagers((prev) => ({ ...prev, [id]: !prev[id] }));

  const toggleSup = (id: string) =>
    setExpandedSups((prev) => ({ ...prev, [id]: !prev[id] }));

  const toggleShop = (key: string) =>
    setExpandedShops((prev) => ({ ...prev, [key]: !prev[key] }));

  const expandAll = () => {
    const hMap: Record<string, boolean> = {};
    const mMap: Record<string, boolean> = {};
    const sMap: Record<string, boolean> = {};
    const shMap: Record<string, boolean> = {};
    const markSup = (s: SupNode) => {
      sMap[s.id] = true;
      s.shops.forEach((sh) => {
        shMap[`${s.id}:${sh.id}`] = true;
      });
      s.employees.forEach((e) => {
        if (e.shop) shMap[`${s.id}:${e.shop.id}`] = true;
        else shMap[`${s.id}:__NO_SHOP__`] = true;
      });
    };
    hrs.forEach((h) => {
      hMap[h.id] = true;
      (h.managers || []).forEach((m) => {
        mMap[m.id] = true;
        m.supervisors.forEach(markSup);
      });
      h.supervisors.forEach(markSup);
    });
    unassignedManagers.forEach((m) => {
      mMap[m.id] = true;
      m.supervisors.forEach(markSup);
    });
    unassignedSups.forEach(markSup);
    setExpandedHrs(hMap);
    setExpandedManagers(mMap);
    setExpandedSups(sMap);
    setExpandedShops(shMap);
  };

  const collapseAll = () => {
    setExpandedHrs({});
    setExpandedManagers({});
    setExpandedSups({});
    setExpandedShops({});
  };

  const q = search.trim().toLowerCase();

  const matchesEmp = (e: EmpNode) => {
    if (!q) return true;
    return (
      e.fullName.toLowerCase().includes(q) ||
      e.employeeCode.toLowerCase().includes(q) ||
      (e.username || '').toLowerCase().includes(q) ||
      (e.shop?.name || '').toLowerCase().includes(q) ||
      (e.shop?.shopCode || '').toLowerCase().includes(q) ||
      (e.marketingLocation?.name || '').toLowerCase().includes(q)
    );
  };

  const matchesSup = (s: SupNode) => {
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.supervisorCode.toLowerCase().includes(q) ||
      (s.username || '').toLowerCase().includes(q) ||
      s.shops.some((sh) => sh.name.toLowerCase().includes(q) || sh.shopCode.toLowerCase().includes(q)) ||
      s.employees.some(matchesEmp)
    );
  };

  const matchesManager = (m: ManagerNode) => {
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      (m.username || '').toLowerCase().includes(q) ||
      (m.employeeCode || '').toLowerCase().includes(q) ||
      m.shops.some((sh) => sh.name.toLowerCase().includes(q) || sh.shopCode.toLowerCase().includes(q)) ||
      m.supervisors.some(matchesSup)
    );
  };

  const filteredHrs = useMemo(() => {
    const base = selectedHrId === 'ALL' ? hrs : hrs.filter((h) => h.id === selectedHrId);
    if (!q) return base;
    return base
      .filter(
        (h) =>
          h.name.toLowerCase().includes(q) ||
          (h.username || '').toLowerCase().includes(q) ||
          h.shops.some((sh) => sh.name.toLowerCase().includes(q) || sh.shopCode.toLowerCase().includes(q)) ||
          (h.managers || []).some(matchesManager) ||
          h.supervisors.some(matchesSup) ||
          h.directEmployees.some(matchesEmp)
      )
      .map((h) => {
        const hrDirectMatch =
          h.name.toLowerCase().includes(q) || (h.username || '').toLowerCase().includes(q);
        return {
          ...h,
          managers: hrDirectMatch ? (h.managers || []) : (h.managers || []).filter(matchesManager),
          supervisors: hrDirectMatch ? h.supervisors : h.supervisors.filter(matchesSup),
          directEmployees: hrDirectMatch ? h.directEmployees : h.directEmployees.filter(matchesEmp),
        };
      });
  }, [hrs, selectedHrId, q]);

  const filteredUnassignedManagers = useMemo(
    () => (q ? unassignedManagers.filter(matchesManager) : unassignedManagers),
    [unassignedManagers, q]
  );

  const filteredUnassignedSups = useMemo(
    () => (q ? unassignedSups.filter(matchesSup) : unassignedSups),
    [unassignedSups, q]
  );

  const filteredUnassignedEmps = useMemo(
    () => (q ? unassignedEmps.filter(matchesEmp) : unassignedEmps),
    [unassignedEmps, q]
  );

  const renderEmployeeNode = (emp: EmpNode) => (
    <div
      key={emp.id}
      className="w-60 bg-white border-2 border-purple-200 rounded-xl p-3 shadow-xs hover:border-purple-400 hover:shadow-md transition text-left"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center space-x-2 min-w-0">
          <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-700 font-black flex items-center justify-center text-xs shrink-0">
            {emp.fullName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="font-bold text-slate-900 text-xs truncate">{emp.fullName}</p>
            <span className="inline-block px-1.5 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200 font-mono text-[10px] font-bold mt-0.5">
              {emp.employeeCode}
            </span>
          </div>
        </div>
        <span
          className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${
            emp.status === 'ACTIVE'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          {emp.status}
        </span>
      </div>

      {/* Assigned Shop / Marketing Location */}
      <div className="mt-2.5 pt-2 border-t border-slate-100 space-y-1.5">
        <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
          {emp.workType === 'MARKETING' ? 'Assigned Location' : 'Assigned Shop'}
        </p>
        {emp.shop ? (
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-sky-50 border border-sky-200 text-sky-900 text-[11px] font-bold">
            <MapPin className="w-3 h-3 text-sky-600 shrink-0" />
            <span className="truncate">
              {emp.shop.shopCode} · {emp.shop.name}
            </span>
          </div>
        ) : emp.marketingLocation ? (
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-900 text-[11px] font-bold">
            <Briefcase className="w-3 h-3 text-indigo-600 shrink-0" />
            <span className="truncate">{emp.marketingLocation.name}</span>
          </div>
        ) : (
          <span className="inline-block px-2 py-1 rounded-lg bg-slate-100 text-slate-400 italic text-[10px]">
            No Shop Assigned
          </span>
        )}

        <div className="flex items-center justify-between text-[10px] text-slate-500 pt-0.5">
          <span>{emp.workType === 'MARKETING' ? 'Marketing' : 'Shop Staff'}</span>
          {emp.phone && (
            <span className="inline-flex items-center gap-0.5 font-mono">
              <Phone className="w-2.5 h-2.5" />
              {emp.phone}
            </span>
          )}
        </div>
      </div>
    </div>
  );

  const renderSupervisorNode = (sup: SupNode) => {
    const isSupOpen = !!expandedSups[sup.id] || !!q;
    const shownEmployees = q ? sup.employees.filter(matchesEmp) : sup.employees;

    // Group this supervisor's shops (combining assigned shops + any shop referenced by their employees)
    const shopGroupMap = new Map<string, { shop: ShopInfo; employees: EmpNode[] }>();
    for (const sh of sup.shops) {
      shopGroupMap.set(sh.id, { shop: sh, employees: [] });
    }
    const nonShopEmployees: EmpNode[] = [];
    for (const emp of shownEmployees) {
      if (emp.shop) {
        const entry = shopGroupMap.get(emp.shop.id) || { shop: emp.shop, employees: [] };
        entry.employees.push(emp);
        shopGroupMap.set(emp.shop.id, entry);
      } else {
        nonShopEmployees.push(emp);
      }
    }
    const shopGroups = Array.from(shopGroupMap.values()).filter((g) =>
      !q
        ? true
        : g.shop.name.toLowerCase().includes(q) ||
          g.shop.shopCode.toLowerCase().includes(q) ||
          g.employees.length > 0
    );

    const renderShopNode = (shop: ShopInfo, emps: EmpNode[]) => {
      const shopKey = `${sup.id}:${shop.id}`;
      const isShopOpen = !!expandedShops[shopKey] || !!q;

      return (
        <div key={shopKey} className="flex flex-col items-center">
          <button
            type="button"
            onClick={() => toggleShop(shopKey)}
            className={`w-64 rounded-xl border-2 p-3.5 text-left transition shadow-xs cursor-pointer ${
              isShopOpen
                ? 'bg-sky-50 border-sky-500 shadow-md ring-2 ring-sky-500/15'
                : 'bg-white border-sky-300 hover:border-sky-500 hover:bg-sky-50/40'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center space-x-2 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                  <Store className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-sky-600 text-white text-[9px] font-black uppercase tracking-wider">
                      Shop
                    </span>
                    <span className="font-mono text-[10px] font-bold text-sky-800">
                      {shop.shopCode}
                    </span>
                  </div>
                  <p className="font-black text-slate-900 text-xs truncate mt-0.5">{shop.name}</p>
                </div>
              </div>
              {isShopOpen ? (
                <ChevronDown className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
              ) : (
                <ChevronRight className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
              )}
            </div>

            {shop.district && (
              <p className="text-[10px] text-slate-500 mt-1.5 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-sky-500 shrink-0" />
                <span className="truncate">{shop.district}</span>
              </p>
            )}

            <div className="mt-2.5 pt-2 border-t border-sky-200/70 flex items-center justify-between text-[10px]">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-sky-200 text-sky-800 font-bold">
                <Users className="w-3 h-3" />
                {emps.length} {emps.length === 1 ? 'Employee' : 'Employees'}
              </span>
              <span className="text-sky-700 font-semibold">
                {isShopOpen ? 'Hide Employees' : 'Click for Employees'}
              </span>
            </div>
          </button>

          {/* Level 4: Employees assigned to this Shop */}
          {isShopOpen && (
            emps.length > 0 ? (
              <TreeBranchRow>{emps.map(renderEmployeeNode)}</TreeBranchRow>
            ) : (
              <div className="flex flex-col items-center">
                <div className="w-0.5 h-5 bg-slate-300" />
                <div className="px-3 py-2 rounded-lg bg-white border border-dashed border-slate-300 text-[11px] text-slate-400 italic">
                  No employees assigned to {shop.name}
                </div>
              </div>
            )
          )}
        </div>
      );
    };

    const renderMarketingNode = (emps: EmpNode[]) => {
      const mKey = `${sup.id}:__NO_SHOP__`;
      const isOpen = !!expandedShops[mKey] || !!q;
      return (
        <div key={mKey} className="flex flex-col items-center">
          <button
            type="button"
            onClick={() => toggleShop(mKey)}
            className={`w-64 rounded-xl border-2 p-3.5 text-left transition shadow-xs cursor-pointer ${
              isOpen
                ? 'bg-indigo-50 border-indigo-500 shadow-md ring-2 ring-indigo-500/15'
                : 'bg-white border-indigo-300 hover:border-indigo-500 hover:bg-indigo-50/40'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center space-x-2 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[9px] font-black uppercase tracking-wider">
                    Field / Marketing
                  </span>
                  <p className="font-black text-slate-900 text-xs mt-0.5">No Fixed Shop</p>
                </div>
              </div>
              {isOpen ? (
                <ChevronDown className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
              ) : (
                <ChevronRight className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
              )}
            </div>
            <div className="mt-2.5 pt-2 border-t border-indigo-200/70 flex items-center justify-between text-[10px]">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-indigo-800 font-bold">
                <Users className="w-3 h-3" />
                {emps.length} {emps.length === 1 ? 'Employee' : 'Employees'}
              </span>
              <span className="text-indigo-700 font-semibold">
                {isOpen ? 'Hide Employees' : 'Click for Employees'}
              </span>
            </div>
          </button>
          {isOpen && <TreeBranchRow>{emps.map(renderEmployeeNode)}</TreeBranchRow>}
        </div>
      );
    };

    const level3Nodes: React.ReactNode[] = [
      ...shopGroups.map((g) => renderShopNode(g.shop, g.employees)),
      ...(nonShopEmployees.length > 0 ? [renderMarketingNode(nonShopEmployees)] : []),
    ];

    return (
      <div key={sup.id} className="flex flex-col items-center">
        {/* Supervisor Box */}
        <button
          type="button"
          onClick={() => toggleSup(sup.id)}
          className={`w-64 rounded-xl border-2 p-3.5 text-left transition shadow-xs cursor-pointer ${
            isSupOpen
              ? 'bg-teal-50/90 border-teal-500 shadow-md ring-2 ring-teal-500/15'
              : 'bg-white border-teal-300 hover:border-teal-500 hover:bg-teal-50/40'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center space-x-2 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-teal-600 text-white text-[9px] font-black uppercase tracking-wider">
                    Supervisor
                  </span>
                  <span className="font-mono text-[10px] font-bold text-teal-800">
                    {sup.supervisorCode}
                  </span>
                </div>
                <p className="font-black text-slate-900 text-xs truncate mt-0.5">{sup.name}</p>
              </div>
            </div>
            {isSupOpen ? (
              <ChevronDown className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
            ) : (
              <ChevronRight className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
            )}
          </div>

          {/* Footer Badge */}
          <div className="mt-3 pt-2 border-t border-teal-200/70 flex items-center justify-between text-[10px]">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-teal-200 text-teal-800 font-bold">
              <Store className="w-3 h-3 text-sky-600" />
              {sup.shops.length} {sup.shops.length === 1 ? 'Shop' : 'Shops'}
            </span>
            <span className="text-teal-700 font-semibold">
              {isSupOpen ? 'Hide Shops' : 'Click for Shops'}
            </span>
          </div>
        </button>

        {/* Level 3: Root branch below Supervisor -> Shops (each Shop branches down to Employees) */}
        {isSupOpen && (
          level3Nodes.length > 0 ? (
            <TreeBranchRow>{level3Nodes}</TreeBranchRow>
          ) : (
            <div className="flex flex-col items-center">
              <div className="w-0.5 h-5 bg-slate-300" />
              <div className="px-3 py-2 rounded-lg bg-white border border-dashed border-slate-300 text-[11px] text-slate-400 italic">
                No shops assigned under {sup.name}
              </div>
            </div>
          )
        )}
      </div>
    );
  };

  const renderManagerNode = (mgr: ManagerNode) => {
    const isMgrOpen = !!expandedManagers[mgr.id] || !!q;
    return (
      <div key={mgr.id} className="flex flex-col items-center">
        <button
          type="button"
          onClick={() => toggleManager(mgr.id)}
          className={`w-72 rounded-xl border-2 p-3.5 text-left transition shadow-xs cursor-pointer ${
            isMgrOpen
              ? 'bg-indigo-50/90 border-indigo-500 shadow-md ring-2 ring-indigo-500/15'
              : 'bg-white border-indigo-300 hover:border-indigo-500 hover:bg-indigo-50/40'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center space-x-2 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                <UserCog className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[9px] font-black uppercase tracking-wider">
                    Manager
                  </span>
                  {mgr.username && (
                    <span className="font-mono text-[10px] font-bold text-indigo-800">
                      @{mgr.username}
                    </span>
                  )}
                </div>
                <p className="font-black text-slate-900 text-xs truncate mt-0.5">{mgr.name}</p>
              </div>
            </div>
            {isMgrOpen ? (
              <ChevronDown className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
            ) : (
              <ChevronRight className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
            )}
          </div>

          <div className="mt-3 pt-2 border-t border-indigo-200/70 flex items-center justify-between text-[10px]">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-indigo-800 font-bold">
                <Store className="w-3 h-3 text-sky-600" />
                {mgr.shops.length} {mgr.shops.length === 1 ? 'Shop' : 'Shops'}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-teal-200 text-teal-800 font-bold">
                <ShieldCheck className="w-3 h-3 text-teal-600" />
                {mgr.supervisors.length} Sup
              </span>
            </div>
            <span className="text-indigo-700 font-semibold">
              {isMgrOpen ? 'Hide' : 'Expand'}
            </span>
          </div>
        </button>

        {isMgrOpen && (
          mgr.supervisors.length > 0 ? (
            <TreeBranchRow>{mgr.supervisors.map(renderSupervisorNode)}</TreeBranchRow>
          ) : (
            <div className="flex flex-col items-center">
              <div className="w-0.5 h-5 bg-slate-300" />
              <div className="px-3 py-2 rounded-lg bg-white border border-dashed border-slate-300 text-[11px] text-slate-400 italic">
                No supervisors assigned under {mgr.name}
              </div>
            </div>
          )
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={() => navigate('/role-management')}
            className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-[#1b357f] transition shadow-2xs cursor-pointer"
            title="Back to Role Management"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center space-x-2">
              <Network className="w-5 h-5 text-[#1b357f]" />
              <h1 className="text-2xl font-black text-slate-900">Role Map</h1>
            </div>
            <p className="text-sm text-slate-500">
              Visual root hierarchy: HR at top → Managers → Supervisors → Shops → Employees.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={loadRoleMap}
            disabled={loading}
            className="flex items-center space-x-1.5 px-3 py-2 text-xs font-bold bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={expandAll}
            className="px-3 py-2 text-xs font-bold bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition cursor-pointer"
          >
            Expand All
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="px-3 py-2 text-xs font-bold bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition cursor-pointer"
          >
            Collapse All
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search HR, Supervisor, Employee name/ID, or Shop…"
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-[#1b357f]"
          />
        </div>
        {hrs.length > 1 && (
          <select
            value={selectedHrId}
            onChange={(e) => setSelectedHrId(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-lg bg-white outline-none focus:ring-2 focus:ring-[#1b357f]"
          >
            <option value="ALL">All HR Roots ({hrs.length})</option>
            {hrs.map((h) => (
              <option key={h.id} value={h.id}>
                HR: {h.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Visual Org-Chart Tree Canvas */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl py-24 flex flex-col items-center justify-center text-slate-500 space-y-2">
          <Loader2 className="w-6 h-6 animate-spin text-[#1b357f]" />
          <span className="text-xs font-medium">Loading Role Map tree…</span>
        </div>
      ) : error ? (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          {error}
        </div>
      ) : filteredHrs.length === 0 && filteredUnassignedManagers.length === 0 && filteredUnassignedSups.length === 0 && filteredUnassignedEmps.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl py-20 text-center text-slate-400 text-xs">
          No matching records found in the Role Map.
        </div>
      ) : (
        <div className="space-y-6">
          {filteredHrs.map((hr) => {
            const isHrOpen = !!expandedHrs[hr.id] || !!q;

            // Level 2 branches directly below HR: Managers, direct Supervisors, and direct Employees
            const level2Nodes: React.ReactNode[] = [
              ...(hr.managers || []).map(renderManagerNode),
              ...hr.supervisors.map(renderSupervisorNode),
              ...hr.directEmployees.map(renderEmployeeNode),
            ];

            return (
              <div
                key={hr.id}
                className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-x-auto"
                style={{
                  backgroundImage: 'radial-gradient(#e2e8f0 1px, transparent 1px)',
                  backgroundSize: '20px 20px',
                }}
              >
                <div className="min-w-max px-8 py-10 flex flex-col items-center">
                  {/* LEVEL 1: ROOT NODE (HR) */}
                  <button
                    type="button"
                    onClick={() => toggleHr(hr.id)}
                    className={`w-80 rounded-2xl border-2 p-4 text-left transition shadow-md cursor-pointer ${
                      isHrOpen
                        ? 'bg-[#1b357f] text-white border-[#1b357f] ring-4 ring-blue-500/15'
                        : 'bg-white text-slate-900 border-[#1b357f] hover:bg-blue-50/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center space-x-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            isHrOpen ? 'bg-white/15 text-white' : 'bg-blue-100 text-[#1b357f]'
                          }`}
                        >
                          <UserCog className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                                isHrOpen ? 'bg-white/20 text-white' : 'bg-blue-100 text-[#1b357f]'
                              }`}
                            >
                              HR · Root
                            </span>
                            {hr.username && (
                              <span
                                className={`font-mono text-[10px] ${
                                  isHrOpen ? 'text-blue-200' : 'text-slate-500'
                                }`}
                              >
                                @{hr.username}
                              </span>
                            )}
                          </div>
                          <p className="font-black text-base truncate mt-0.5">{hr.name}</p>
                        </div>
                      </div>
                      {isHrOpen ? (
                        <ChevronDown className="w-4 h-4 text-white/80 shrink-0 mt-1" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-[#1b357f] shrink-0 mt-1" />
                      )}
                    </div>

                    <p
                      className={`text-[11px] mt-2 truncate ${
                        isHrOpen ? 'text-blue-100' : 'text-slate-500'
                      }`}
                    >
                      {hr.workplaceShop
                        ? `Workplace: ${hr.workplaceShop.shopCode} · ${hr.workplaceShop.name}`
                        : 'Flexible Workplace (Anywhere Attendance)'}
                      {hr.district ? ` · ${hr.district}` : ''}
                    </p>

                    <div className="mt-3 pt-2.5 border-t border-current/15 flex items-center justify-between text-[10px] font-bold">
                      <span>{(hr.managers || []).length} {(hr.managers || []).length === 1 ? 'Manager' : 'Managers'}</span>
                      <span>·</span>
                      <span>{hr.shops.length} {hr.shops.length === 1 ? 'Shop' : 'Shops'}</span>
                      <span>·</span>
                      <span>{hr.totalEmployees} {hr.totalEmployees === 1 ? 'Emp' : 'Emps'}</span>
                    </div>
                  </button>

                  {/* LEVEL 2: HR HANDLING SHOPS + SUPERVISORS (each Supervisor branches down to LEVEL 3: EMPLOYEES) */}
                  {isHrOpen && <TreeBranchRow>{level2Nodes}</TreeBranchRow>}
                </div>
              </div>
            );
          })}

          {/* Unassigned Managers (if any) */}
          {filteredUnassignedManagers.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs overflow-x-auto">
              <p className="text-xs font-black text-slate-700 uppercase tracking-wider mb-4">
                Managers Without Assigned HR ({filteredUnassignedManagers.length})
              </p>
              <div className="flex items-start gap-6 min-w-max">
                {filteredUnassignedManagers.map(renderManagerNode)}
              </div>
            </div>
          )}

          {/* Unassigned Supervisors (if any) */}
          {filteredUnassignedSups.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs overflow-x-auto">
              <p className="text-xs font-black text-slate-700 uppercase tracking-wider mb-4">
                Supervisors Without Assigned HR ({filteredUnassignedSups.length})
              </p>
              <div className="flex items-start gap-6 min-w-max">
                {filteredUnassignedSups.map(renderSupervisorNode)}
              </div>
            </div>
          )}

          {/* Unassigned Employees (if any) */}
          {filteredUnassignedEmps.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
              <p className="text-xs font-black text-slate-700 uppercase tracking-wider mb-4">
                Unassigned Employees ({filteredUnassignedEmps.length})
              </p>
              <div className="flex flex-wrap gap-3">
                {filteredUnassignedEmps.map(renderEmployeeNode)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
