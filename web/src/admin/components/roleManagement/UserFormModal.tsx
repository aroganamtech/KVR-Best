import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Eye,
  EyeOff,
  RefreshCw,
  Copy,
  Download,
  CheckCircle2,
  Loader2,
  ArrowLeft,
  UserPlus,
  MapPin,
  Plus,
  Check,
  Search,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { SearchSelect, SelectOption } from '../ui/SearchSelect';

type RoleKind = '' | 'HR' | 'MANAGER' | 'SUPERVISOR' | 'EMPLOYEE';
type WorkType = '' | 'SHOP' | 'MARKETING';

interface FormState {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  countryCode: string;
  country: string;
  stateCode: string;
  state: string;
  district: string;
  pinCode: string;
  role: RoleKind;
  password: string;
  confirmPassword: string;
  hrUserId: string;
  managerUserId: string;
  shopId: string;
  shopIds: string[];
  assignmentType: WorkType;
  marketingDistrict: string;
  marketingLocationId: string;
  supervisorId: string;
  employeeCode: string;
}

const EMPTY: FormState = {
  firstName: '',
  lastName: '',
  phone: '',
  email: '',
  countryCode: '',
  country: '',
  stateCode: '',
  state: '',
  district: '',
  pinCode: '',
  role: '',
  password: '',
  confirmPassword: '',
  hrUserId: '',
  managerUserId: '',
  shopId: '',
  shopIds: [],
  assignmentType: '',
  marketingDistrict: '',
  marketingLocationId: '',
  supervisorId: '',
  employeeCode: '',
};

interface Opts {
  hrs: { id: string; name: string; username: string }[];
  managers: { id: string; name: string; username: string; hrUserId?: string | null; shops?: any[] }[];
  shops: { id: string; shopCode: string; name: string; country: string; state: string; district: string; pinCode: string; location: string }[];
  marketingLocations: { id: string; name: string; area?: string; district: string; pinCode: string }[];
  districts: string[];
}

interface Props {
  user?: any | null; // present => edit mode
  onClose: () => void;
  onSaved: () => void;
}

const NAME_RX = /^[A-Za-z][A-Za-z .'-]{0,49}$/;
const GMAIL_RX = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;
const PHONE_10_RX = /^\d{10}$/;
const PASS_RX = /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/;

/** Turns an API failure into something actionable instead of a generic message. */
const apiMsg = (e: any, what: string) => {
  if (!e?.response) return `Could not load ${what}: cannot reach the API (is the backend running on port 5000 and restarted after the update?)`;
  const m = e.response.data?.message;
  if (e.response.status === 404) return `Could not load ${what}: backend is running old code — restart "npm run dev" in web/backend.`;
  return `Could not load ${what}: ${m || 'HTTP ' + e.response.status}`;
};

const inputCls = (err?: string) =>
  `w-full px-3 py-2 text-sm border rounded-lg outline-none focus:ring-2 focus:ring-[#1b357f] transition ${
    err ? 'border-rose-400' : 'border-slate-300'
  }`;

const Field: React.FC<{ label: string; required?: boolean; error?: string; hint?: string; name?: string; children: React.ReactNode }> = ({
  label,
  required,
  error,
  hint,
  name,
  children,
}) => (
  <div data-field={name}>
    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
      {label} {required && <span className="text-rose-500">*</span>}
    </label>
    {children}
    {error ? <p className="mt-1 text-[11px] text-rose-600">{error}</p> : hint ? <p className="mt-1 text-[11px] text-slate-400">{hint}</p> : null}
  </div>
);

const SectionTitle: React.FC<{ n: number; title: string }> = ({ n, title }) => (
  <div className="flex items-center space-x-2 pt-2">
    <span className="w-5 h-5 rounded-full bg-[#1b357f] text-white text-[11px] font-bold flex items-center justify-center">{n}</span>
    <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">{title}</h3>
    <div className="flex-1 h-px bg-slate-200" />
  </div>
);

const ShopCard: React.FC<{ shop?: Opts['shops'][number] }> = ({ shop }) =>
  shop ? (
    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs bg-sky-50 border border-sky-100 rounded-lg p-3">
      <p><span className="text-slate-500">Shop ID:</span> <b>{shop.shopCode}</b></p>
      <p><span className="text-slate-500">Shop Name:</span> <b>{shop.name}</b></p>
      <p><span className="text-slate-500">Country:</span> <b>{shop.country || '—'}</b></p>
      <p><span className="text-slate-500">State:</span> <b>{shop.state || '—'}</b></p>
      <p><span className="text-slate-500">District:</span> <b>{shop.district || '—'}</b></p>
      <p><span className="text-slate-500">PIN Code:</span> <b>{shop.pinCode || '—'}</b></p>
      <p className="col-span-2"><span className="text-slate-500">Location:</span> <b>{shop.location || '—'}</b></p>
    </div>
  ) : null;

const MultiShopSelect: React.FC<{
  options: Opts['shops'];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  error?: string;
  placeholder?: string;
}> = ({ options, selectedIds, onChange, error, placeholder = 'Search & select shops to assign…' }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const q = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!q) return options;
    return options.filter((s) =>
      `${s.shopCode} ${s.name} ${s.district || ''} ${s.pinCode || ''}`.toLowerCase().includes(q)
    );
  }, [options, q]);

  const toggle = (id: string) => {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  const selectAll = () => {
    const allIds = filtered.map((s) => s.id);
    const merged = Array.from(new Set([...selectedIds, ...allIds]));
    onChange(merged);
  };

  const deselectFiltered = () => {
    const filteredSet = new Set(filtered.map((s) => s.id));
    onChange(selectedIds.filter((id) => !filteredSet.has(id)));
  };

  return (
    <div ref={boxRef} className="relative" data-field="shopIds">
      <div
        onClick={() => setOpen(true)}
        className={`w-full min-h-[42px] px-3 py-2 text-xs bg-white border rounded-lg cursor-pointer transition flex flex-wrap items-center gap-1.5 ${
          error ? 'border-rose-400 focus-within:ring-2 focus-within:ring-rose-200' : 'border-slate-300 focus-within:ring-2 focus-within:ring-[#1b357f]'
        }`}
      >
        {selectedIds.length === 0 && !query && (
          <span className="text-slate-400 select-none">{placeholder}</span>
        )}

        {/* Selected pill tags */}
        {selectedIds.map((id) => {
          const shop = options.find((s) => s.id === id);
          if (!shop) return null;
          return (
            <span
              key={id}
              className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#1b357f]/10 text-[#1b357f] font-semibold rounded text-[11px]"
            >
              <span className="font-mono">{shop.shopCode}</span> · {shop.name}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggle(id);
                }}
                className="hover:text-rose-600 rounded"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          );
        })}

        {/* Search input inline */}
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={selectedIds.length > 0 ? 'Type to filter more shops…' : ''}
          className="flex-1 min-w-[120px] bg-transparent outline-none text-slate-800 placeholder:text-slate-400 text-xs py-0.5"
        />

        <div className="ml-auto flex items-center gap-1 text-slate-400 pl-1">
          <Search className="w-3.5 h-3.5" />
        </div>
      </div>

      {error && <p className="mt-1 text-[11px] text-rose-600">{error}</p>}

      {/* Dropdown menu */}
      {open && (
        <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden text-xs">
          <div className="p-2 border-b border-slate-100 bg-slate-50 flex items-center justify-between text-[11px]">
            <span className="text-slate-500 font-medium">
              Showing {filtered.length} of {options.length} shops
            </span>
            <div className="space-x-2">
              <button
                type="button"
                onClick={selectAll}
                className="text-[#1b357f] hover:underline font-semibold"
              >
                Select All
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={deselectFiltered}
                className="text-slate-500 hover:text-slate-800 font-medium"
              >
                Deselect
              </button>
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <div className="p-4 text-center text-slate-400 italic">No shops match &ldquo;{query}&rdquo;</div>
            ) : (
              filtered.map((shop) => {
                const isChecked = selectedIds.includes(shop.id);
                return (
                  <div
                    key={shop.id}
                    onClick={() => toggle(shop.id)}
                    className={`flex items-start gap-2.5 p-2.5 cursor-pointer hover:bg-slate-50 transition ${
                      isChecked ? 'bg-sky-50/60' : ''
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => {}}
                      className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#1b357f] focus:ring-[#1b357f]"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sky-700 text-[11px]">{shop.shopCode}</span>
                        <span className="font-semibold text-slate-800 truncate">{shop.name}</span>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-0.5 truncate">
                        {[shop.district, shop.state, shop.pinCode].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const UserFormModal: React.FC<Props> = ({ user, onClose, onSaved }) => {
  const { user: currentUser } = useAuth();
  const editing = !!user;
  const [step, setStep] = useState<'form' | 'summary' | 'success'>('form');
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [creds, setCreds] = useState<{ username: string; password: string; employeeCode?: string } | null>(null);
  const [preview, setPreview] = useState<{ username: string; password: string; employeeCode?: string } | null>(null);
  const [copied, setCopied] = useState('');
  const bodyRef = useRef<HTMLDivElement>(null);

  const [opts, setOpts] = useState<Opts>({ hrs: [], managers: [], shops: [], marketingLocations: [], districts: [] });
  const [countries, setCountries] = useState<any[]>([]);
  const [states, setStates] = useState<any[]>([]);
  const [districts, setDistricts] = useState<any[]>([]);
  const [pins, setPins] = useState<any[]>([]);
  const [pinManual, setPinManual] = useState(false);
  const [assignHrShop, setAssignHrShop] = useState(false);
  const [supervisors, setSupervisors] = useState<any[]>([]);
  const [loading, setLoading] = useState({ countries: false, states: false, districts: false, pins: false, sups: false });
  const [addLoc, setAddLoc] = useState<{ open: boolean; name: string; area: string; pinCode: string; busy: boolean; error: string }>({
    open: false, name: '', area: '', pinCode: '', busy: false, error: '',
  });

  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));
  // Live "already exists" warnings (name / phone / email), checked against existing accounts while typing.
  const [dup, setDup] = useState<{ name?: string; phone?: string; email?: string }>({});
  const dupQuery = () => ({
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    phone: form.phone.replace(/\D/g, '').slice(0, 10),
    email: form.email.trim().toLowerCase(),
    excludeId: user?.id || undefined,
  });
  const fetchDup = async () => {
    const q = dupQuery();
    const params: Record<string, string> = {};
    if (PHONE_10_RX.test(q.phone)) params.phone = q.phone;
    if (GMAIL_RX.test(q.email)) params.email = q.email;
    if (q.excludeId) params.excludeId = q.excludeId;
    if (!params.phone && !params.email) return {};
    const r = await api.get('/role-management/users/check', { params });
    return (r.data?.duplicates || {}) as { name?: string; phone?: string; email?: string };
  };
  useEffect(() => {
    if (step !== 'form') return undefined;
    const t = setTimeout(() => { fetchDup().then(setDup).catch(() => { /* the save step re-checks on the server */ }); }, 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.firstName, form.lastName, form.phone, form.email, step]);

  const setErr = (k: string) => setErrors((e) => { const n = { ...e }; delete n[k]; return n; });

  const loadOptions = async () => {
    const r = await api.get('/role-management/options');
    setOpts({
      hrs: r.data.hrs || [],
      managers: r.data.managers || [],
      shops: r.data.shops || [],
      marketingLocations: r.data.marketingLocations || [],
      districts: r.data.districts || [],
    });
  };

  // -------- initial load (+ edit prefill)
  useEffect(() => {
    loadOptions().catch((e) => setServerError(apiMsg(e, 'HR / shop lists')));
    setLoading((l) => ({ ...l, countries: true }));
    api
      .get('/role-management/geo/countries')
      .then((r) => setCountries(r.data.countries))
      .catch((e) => setServerError(apiMsg(e, 'countries')))
      .finally(() => setLoading((l) => ({ ...l, countries: false })));

    if (!user && currentUser?.role === 'MANAGER') {
      setForm((prev) => ({
        ...prev,
        hrUserId: prev.hrUserId || (currentUser as any).hrUserId || '',
        managerUserId: prev.managerUserId || currentUser.id || '',
      }));
    }

    if (user) {
      const [first, ...rest] = String(user.name || '').split(' ');
      const isSup = user.role === 'SUPERVISOR';
      const cleanPhone = String(user.phone || '').replace(/\D/g, '').slice(-10);
      const userShopIds = (user.shops || []).map((s: any) => s.id || s);
      const hasShop = !!user.shops?.[0]?.id;
      if (user.role === 'HR' && hasShop) {
        setAssignHrShop(true);
      }
      setForm({
        ...EMPTY,
        firstName: user.firstName || first || '',
        lastName: user.lastName || rest.join(' ') || '',
        phone: cleanPhone,
        email: user.email || '',
        country: user.country || '',
        state: user.state || '',
        district: user.district || '',
        pinCode: user.pinCode || '',
        role: user.role === 'HR' ? 'HR' : user.role === 'MANAGER' ? 'MANAGER' : isSup ? 'SUPERVISOR' : 'EMPLOYEE',
        hrUserId: user.assignedHr?.id || '',
        managerUserId: user.assignedManager?.id || '',
        shopId: userShopIds[0] || user.shops?.[0]?.id || '',
        shopIds: userShopIds,
        assignmentType: user.assignmentType || '',
        marketingDistrict: user.assignmentDistrict || '',
        marketingLocationId: user.marketingLocation?.id || '',
        supervisorId: user.supervisor?.id || '',
      });
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    const [first, ...rest] = String(user.name || '').split(' ');
    const isSup = user.role === 'SUPERVISOR';
    const cleanPhone = String(user.phone || '').replace(/\D/g, '').slice(-10);
    const userShopIds = (user.shops || []).map((s: any) => s.id || s);
    const hasShop = !!user.shops?.[0]?.id;
    if (user.role === 'HR' && hasShop) {
      setAssignHrShop(true);
    }
    setForm((prev) => ({
      ...prev,
      firstName: user.firstName || first || prev.firstName,
      lastName: user.lastName || rest.join(' ') || prev.lastName,
      phone: cleanPhone || prev.phone,
      email: user.email || prev.email,
      country: user.country || prev.country,
      state: user.state || prev.state,
      district: user.district || prev.district,
      pinCode: user.pinCode || prev.pinCode,
      role: user.role === 'HR' ? 'HR' : user.role === 'MANAGER' ? 'MANAGER' : isSup ? 'SUPERVISOR' : 'EMPLOYEE',
      hrUserId: user.assignedHr?.id || prev.hrUserId,
      managerUserId: user.assignedManager?.id || prev.managerUserId,
      shopId: userShopIds[0] || user.shops?.[0]?.id || prev.shopId,
      shopIds: userShopIds.length > 0 ? userShopIds : prev.shopIds,
      assignmentType: user.assignmentType || prev.assignmentType,
      marketingDistrict: user.assignmentDistrict || prev.marketingDistrict,
      marketingLocationId: user.marketingLocation?.id || prev.marketingLocationId,
      supervisorId: user.supervisor?.id || prev.supervisorId,
    }));
  }, [user]);

  // default country for new accounts + resolve codes in edit mode
  useEffect(() => {
    if (!countries.length) return;
    if (!form.countryCode) {
      const wanted = form.country ? countries.find((c) => c.name.toLowerCase() === form.country.toLowerCase()) : editing ? undefined : countries.find((c) => c.code === 'IN');
      if (wanted) set({ countryCode: wanted.code, country: wanted.name });
    }
  }, [countries]);

  useEffect(() => {
    if (!form.countryCode) { setStates([]); return; }
    setLoading((l) => ({ ...l, states: true }));
    api
      .get('/role-management/geo/states', { params: { country: form.countryCode } })
      .then((r) => setStates(r.data.states))
      .catch(() => setStates([]))
      .finally(() => setLoading((l) => ({ ...l, states: false })));
  }, [form.countryCode]);

  useEffect(() => {
    if (states.length && form.state && !form.stateCode) {
      const s = states.find((x) => x.name.toLowerCase() === form.state.toLowerCase());
      if (s) set({ stateCode: s.code });
    }
  }, [states]);

  useEffect(() => {
    if (!form.countryCode || !form.stateCode) { setDistricts([]); return; }
    setLoading((l) => ({ ...l, districts: true }));
    api
      .get('/role-management/geo/districts', { params: { country: form.countryCode, state: form.stateCode } })
      .then((r) => setDistricts(r.data.districts))
      .catch(() => setDistricts([]))
      .finally(() => setLoading((l) => ({ ...l, districts: false })));
  }, [form.countryCode, form.stateCode]);

  useEffect(() => {
    setPins([]);
    setPinManual(false);
    if (!form.district || form.country.toLowerCase() !== 'india') { setPinManual(!!form.district); return; }
    setLoading((l) => ({ ...l, pins: true }));
    api
      .get('/role-management/geo/pincodes', { params: { district: form.district, state: form.state } })
      .then((r) => {
        setPins(r.data.pinCodes);
        setPinManual(!!r.data.manualEntry || r.data.pinCodes.length === 0);
      })
      .catch(() => setPinManual(true))
      .finally(() => setLoading((l) => ({ ...l, pins: false })));
  }, [form.district, form.state, form.country]);

  // -------- credentials preview (create mode)
  const loadPreview = async (role: RoleKind, workType?: string) => {
    if (!role || editing) return;
    try {
      const r = await api.get('/role-management/next-credentials', {
        params: { role, ...(role === 'EMPLOYEE' && workType ? { workType } : {}) },
      });
      setPreview(r.data.credentials);
      set({ password: r.data.credentials.password, confirmPassword: r.data.credentials.password });
    } catch {
      setPreview(null);
    }
  };

  // -------- supervisors list for the chosen Manager / shop / district
  useEffect(() => {
    const isEmp = form.role === 'EMPLOYEE';
    const ready =
      isEmp && form.managerUserId && ((form.assignmentType === 'SHOP' && form.shopId) || (form.assignmentType === 'MARKETING' && (form.shopId || form.marketingDistrict)));
    if (!ready) { setSupervisors([]); return; }
    setLoading((l) => ({ ...l, sups: true }));
    api
      .get('/role-management/supervisors', {
        params: {
          managerUserId: form.managerUserId,
          shopId: form.shopId || undefined,
          district: form.assignmentType === 'MARKETING' && !form.shopId ? form.marketingDistrict : undefined,
        },
      })
      .then((r) => {
        setSupervisors(r.data.supervisors);
        if (form.supervisorId && !r.data.supervisors.some((s: any) => s.id === form.supervisorId)) set({ supervisorId: '' });
      })
      .catch(() => setSupervisors([]))
      .finally(() => setLoading((l) => ({ ...l, sups: false })));
  }, [form.role, form.assignmentType, form.managerUserId, form.shopId, form.marketingDistrict]);

  // -------- derived option lists
  const countryOpts: SelectOption[] = useMemo(() => countries.map((c) => ({ value: c.code, label: c.name, sub: `+${c.phoneCode}` })), [countries]);
  const stateOpts: SelectOption[] = useMemo(() => states.map((s) => ({ value: s.code, label: s.name })), [states]);
  const districtOpts: SelectOption[] = useMemo(() => districts.map((d) => ({ value: d.name, label: d.name })), [districts]);
  const pinOpts: SelectOption[] = useMemo(() => pins.map((p) => ({ value: p.pinCode, label: p.pinCode, sub: p.areas.slice(0, 3).join(', ') })), [pins]);
  const hrOpts: SelectOption[] = opts.hrs.map((h) => ({ value: h.id, label: `HR – ${h.name}`, sub: h.username }));
  const managerOpts: SelectOption[] = opts.managers
    .filter((m) => form.role === 'EMPLOYEE' || !form.hrUserId || !m.hrUserId || m.hrUserId === form.hrUserId)
    .map((m) => ({ value: m.id, label: `Manager – ${m.name}`, sub: m.username }));
  const shopOpts = (district?: string): SelectOption[] =>
    opts.shops
      .filter((s) => !district || (s.district || '').toLowerCase() === district.toLowerCase())
      .map((s) => ({ value: s.id, label: `${s.shopCode} · ${s.name}`, sub: [s.district, s.pinCode].filter(Boolean).join(' · ') }));
  const supOpts: SelectOption[] = supervisors.map((s) => ({ value: s.id, label: `${s.name} (${s.code})`, sub: s.shops.map((x: any) => x.name).join(', ') }));
  const locOpts: SelectOption[] = opts.marketingLocations
    .filter((l) => form.marketingDistrict && l.district.toLowerCase() === form.marketingDistrict.toLowerCase())
    .map((l) => ({ value: l.id, label: l.name, sub: [l.area, l.pinCode, l.district].filter(Boolean).join(' · ') }));
  const selectedShop = opts.shops.find((s) => s.id === form.shopId);
  const selectedShops = opts.shops.filter((s) => form.shopIds.includes(s.id));

  // -------- handlers keeping dependent dropdowns consistent
  const onCountry = (code: string, o?: SelectOption) => {
    set({ countryCode: code, country: o?.label || '', stateCode: '', state: '', district: '', pinCode: '' });
    setErr('country');
  };
  const onState = (code: string, o?: SelectOption) => { set({ stateCode: code, state: o?.label || '', district: '', pinCode: '' }); setErr('state'); };
  const onDistrict = (v: string) => { set({ district: v, pinCode: '' }); setErr('district'); };
  const onRole = (role: RoleKind) => {
    const defaultWorkType: WorkType = role === 'EMPLOYEE' ? 'SHOP' : '';
    set({
      role,
      hrUserId: '',
      managerUserId: '',
      shopId: '',
      shopIds: [],
      assignmentType: defaultWorkType,
      marketingDistrict: '',
      marketingLocationId: '',
      supervisorId: '',
      employeeCode: '',
    });
    setAssignHrShop(false);
    setPreview(null);
    loadPreview(role, defaultWorkType);
  };
  const onWorkType = (t: WorkType) => {
    set({
      assignmentType: t,
      shopId: '',
      marketingDistrict: '',
      marketingLocationId: '',
      supervisorId: '',
      hrUserId: form.hrUserId,
      employeeCode: '',
    });
    if (form.role === 'EMPLOYEE') {
      loadPreview('EMPLOYEE', t);
    }
  };

  const addLocation = async () => {
    setAddLoc((a) => ({ ...a, busy: true, error: '' }));
    try {
      const r = await api.post('/role-management/marketing-locations', {
        name: addLoc.name, area: addLoc.area, pinCode: addLoc.pinCode, district: form.marketingDistrict, state: form.state,
      });
      await loadOptions();
      set({ marketingLocationId: r.data.location.id });
      setAddLoc({ open: false, name: '', area: '', pinCode: '', busy: false, error: '' });
    } catch (e: any) {
      setAddLoc((a) => ({ ...a, busy: false, error: e.response?.data?.message || 'Could not add location' }));
    }
  };

  // -------- validation
  const validate = (): Record<string, string> => {
    const e: Record<string, string> = {};
    if (!form.firstName.trim()) e.firstName = 'First name is required';
    else if (!NAME_RX.test(form.firstName.trim())) e.firstName = 'Letters only';
    if (!form.lastName.trim()) e.lastName = 'Last name / initial is required';
    else if (!NAME_RX.test(form.lastName.trim())) e.lastName = 'Letters only';
    const phone = form.phone.replace(/\D/g, '');
    if (!phone) e.phone = 'Phone number is required';
    else if (!PHONE_10_RX.test(phone)) e.phone = 'Phone number must be exactly 10 digits';
    const email = form.email.trim();
    if (!email) e.email = 'Email is required';
    else if (!GMAIL_RX.test(email)) e.email = 'Email must be a valid @gmail.com address (e.g. name@gmail.com)';
    if (!e.lastName && !e.firstName && dup.name) e.lastName = dup.name;
    if (!e.phone && dup.phone) e.phone = dup.phone;
    if (!e.email && dup.email) e.email = dup.email;
    if (!form.country) e.country = 'Select a country';
    if (!form.state) e.state = 'Select a state';
    if (!form.district) e.district = 'Select a district';
    if (!form.pinCode) e.pinCode = 'Select or enter a PIN code';
    else if (form.country.toLowerCase() === 'india' && !/^[1-9]\d{5}$/.test(form.pinCode)) e.pinCode = 'Enter a valid 6-digit PIN code';
    if (!form.role) e.role = 'Select a role';
    if (!editing && form.employeeCode.trim() && !/^[A-Za-z0-9][A-Za-z0-9_-]{2,19}$/.test(form.employeeCode.trim())) {
      e.employeeCode = 'Use 3-20 letters, numbers, - or _';
    }

    if (form.role === 'HR') {
      if (assignHrShop && !form.shopId) e.shopId = 'Select a workplace / branch shop for HR attendance';
    }
    if (form.role === 'MANAGER') {
      if (!form.hrUserId) e.hrUserId = 'Select the HR this manager works under';
    }
    if (form.role === 'SUPERVISOR') {
      if (!form.hrUserId) e.hrUserId = 'Select the HR this supervisor works under';
      if (!form.shopIds || form.shopIds.length === 0) e.shopIds = 'Select at least one shop for this supervisor';
    }
    if (form.role === 'EMPLOYEE') {
      if (!form.assignmentType) e.assignmentType = 'Select Shop or Marketing';
      if (form.assignmentType === 'SHOP' && !form.shopId) e.shopId = 'Select a shop';
      if (form.assignmentType === 'MARKETING') {
        if (!form.marketingDistrict) e.marketingDistrict = 'Select a district';
        if (!form.marketingLocationId) e.marketingLocationId = 'Select a marketing location';
      }
      if (form.assignmentType) {
        if (!form.managerUserId) e.managerUserId = 'Select a manager';
        if (!form.supervisorId) e.supervisorId = 'Select a supervisor';
      }
    }
    if (!editing && form.role) {
      if (!form.password) e.password = 'Password is required';
      else if (!PASS_RX.test(form.password)) e.password = 'At least 8 characters with letters and numbers';
      if (form.password !== form.confirmPassword) e.confirmPassword = 'Passwords do not match';
    }
    return e;
  };

  const scrollToFirstError = (errs: Record<string, string>) => {
    const FIELD_ORDER = [
      'firstName',
      'lastName',
      'phone',
      'email',
      'country',
      'state',
      'district',
      'pinCode',
      'role',
      'assignmentType',
      'shopIds',
      'shopId',
      'marketingDistrict',
      'marketingLocationId',
      'hrUserId',
      'managerUserId',
      'supervisorId',
      'password',
      'confirmPassword',
    ];

    const firstErrKey = FIELD_ORDER.find((k) => errs[k]) || Object.keys(errs)[0];
    if (!firstErrKey || !bodyRef.current) return;

    setTimeout(() => {
      const el = bodyRef.current?.querySelector(`[data-field="${firstErrKey}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const focusable = el.querySelector<HTMLInputElement | HTMLSelectElement | HTMLButtonElement>(
          'input:not([type="hidden"]), select, button'
        );
        if (focusable) {
          focusable.focus({ preventScroll: true });
        }
      }
    }, 60);
  };

  const goReview = async () => {
    setServerError('');
    let fresh = dup;
    try { fresh = await fetchDup(); setDup(fresh); } catch { /* the server re-checks when saving */ }
    const e = validate();
    if (fresh.name && !e.firstName && !e.lastName) e.lastName = fresh.name;
    if (fresh.phone && !e.phone) e.phone = fresh.phone;
    if (fresh.email && !e.email) e.email = fresh.email;
    setErrors(e);
    if (Object.keys(e).length) {
      setServerError(
        fresh.name || fresh.phone || fresh.email
          ? [fresh.name, fresh.phone, fresh.email].filter(Boolean).join(' · ')
          : 'Please correct the highlighted fields.'
      );
      scrollToFirstError(e);
      return;
    }
    setStep('summary');
  };

  const payload = () => ({
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    phone: form.phone.replace(/\D/g, '').slice(0, 10),
    email: form.email.trim().toLowerCase(),
    country: form.country,
    state: form.state,
    district: form.district,
    pinCode: form.pinCode,
    role: form.role,
    password: editing ? undefined : form.password,
    confirmPassword: editing ? undefined : form.confirmPassword,
    hrUserId: form.hrUserId || undefined,
    managerUserId: form.managerUserId || undefined,
    shopId: form.shopId || null,
    shopIds: form.role === 'SUPERVISOR' || form.role === 'MANAGER' ? form.shopIds : undefined,
    assignmentType: form.assignmentType || undefined,
    marketingDistrict: form.marketingDistrict || undefined,
    marketingLocationId: form.marketingLocationId || undefined,
    supervisorId: form.supervisorId || undefined,
    employeeCode: editing ? undefined : form.employeeCode.trim().toUpperCase() || undefined,
  });

  const shownCode = preview?.employeeCode;

  const submit = async () => {
    setSubmitting(true);
    setServerError('');
    try {
      if (editing) {
        await api.put(`/role-management/users/${user.id}`, payload());
        onSaved();
        onClose();
        return;
      }
      const r = await api.post('/role-management/users', payload());
      setCreds(r.data.credentials);
      setStep('success');
      onSaved();
    } catch (e: any) {
      const d = e.response?.data;
      const f: Record<string, string> = { ...(d?.fields || (d?.field ? { [d.field]: d.message } : {})) };
      if (f.name) { f.lastName = f.name; delete f.name; setDup((x) => ({ ...x, name: d.fields.name })); }
      if (f.phone && d?.fields) setDup((x) => ({ ...x, phone: f.phone }));
      if (f.email && d?.fields) setDup((x) => ({ ...x, email: f.email }));
      setErrors(f);
      setServerError(d?.message || 'Could not save the account');
      setStep('form');
    } finally {
      setSubmitting(false);
    }
  };

  const copy = async (label: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(label); setTimeout(() => setCopied(''), 1500); } catch { /* clipboard blocked */ }
  };

  const download = () => {
    if (!creds) return;
    const body = [
      'KVR Geo Attendance - Account Credentials',
      '----------------------------------------',
      `Name:      ${form.firstName} ${form.lastName}`,
      `Role:      ${form.role === 'EMPLOYEE' ? (form.assignmentType === 'MARKETING' ? 'Employee (Marketing)' : 'Employee (Shop)') : form.role}`,
      creds.employeeCode ? `Employee ID: ${creds.employeeCode}` : null,
      `Username:  ${creds.username}`,
      `Password:  ${creds.password}`,
      '',
      'This is a temporary password. You must change it at first login.',
    ].filter((l) => l !== null).join('\r\n');
    const url = URL.createObjectURL(new Blob([body], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `credentials-${creds.username}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const roleLabel =
    form.role === 'HR'
      ? 'HR'
      : form.role === 'MANAGER'
        ? 'Manager'
        : form.role === 'SUPERVISOR'
          ? 'Supervisor'
          : form.role === 'EMPLOYEE'
            ? 'Employee'
            : '';
  const hrName = opts.hrs.find((h) => h.id === form.hrUserId)?.name;
  const managerName = opts.managers.find((m) => m.id === form.managerUserId)?.name || user?.assignedManager?.name;
  const supName = supervisors.find((s) => s.id === form.supervisorId)?.name || user?.supervisor?.fullName;
  const locName = opts.marketingLocations.find((l) => l.id === form.marketingLocationId);

  const Row: React.FC<{ k: string; v?: string | null }> = ({ k, v }) => (
    <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100 text-sm">
      <span className="text-slate-500">{k}</span>
      <span className="font-semibold text-slate-900 text-right break-all">{v || '—'}</span>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-start sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-3xl max-h-screen sm:max-h-[92vh] sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h2 className="text-lg font-black text-slate-900">
              {step === 'success' ? 'Account Created' : editing ? `Edit ${roleLabel || 'User'}` : 'Add Role / Create User'}
            </h2>
            {step !== 'success' && (
              <p className="text-xs text-slate-500">
                {step === 'form' ? (editing ? 'Update profile and assignments. Role and username cannot be changed.' : 'Only the Super Admin can create accounts and assign roles.') : 'Review the account summary before creating.'}
              </p>
            )}
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-slate-500 hover:bg-slate-200" aria-label="Close"><X className="w-5 h-5" /></button>
        </div>

        {/* Body */}
        <div ref={bodyRef} className="flex-1 overflow-y-auto p-5 space-y-5">
          {serverError && step === 'form' && (
            <div className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">{serverError}</div>
          )}

          {step === 'form' && (
            <>
              <SectionTitle n={1} title="Personal Information" />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="First Name" required error={errors.firstName} name="firstName">
                  <input autoComplete="off" value={form.firstName} onChange={(e) => { set({ firstName: e.target.value }); setErr('firstName'); }} className={inputCls(errors.firstName || dup.name)} />
                </Field>
                <Field label="Last Name / Initial" required error={errors.lastName || dup.name} name="lastName">
                  <input autoComplete="off" value={form.lastName} onChange={(e) => { set({ lastName: e.target.value }); setErr('lastName'); }} className={inputCls(errors.lastName || dup.name)} />
                </Field>
                <Field label="Phone Number" required error={errors.phone || dup.phone} hint="10-digit mobile number" name="phone">
                  <input
                    type="tel"
                    maxLength={10}
                    value={form.phone}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                      set({ phone: val });
                      setErr('phone');
                    }}
                    className={inputCls(errors.phone || dup.phone)}
                    inputMode="numeric"
                  />
                </Field>
                <Field label="Email ID" required error={errors.email || dup.email} hint="Must end with @gmail.com" name="email">
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => {
                      set({ email: e.target.value });
                      setErr('email');
                    }}
                    className={inputCls(errors.email || dup.email)}
                  />
                </Field>
                <SearchSelect name="country" label="Country" required value={form.countryCode} options={countryOpts} onChange={onCountry} loading={loading.countries} error={errors.country} placeholder="Search country" />
                <SearchSelect name="state" label="State" required value={form.stateCode} options={stateOpts} onChange={onState} disabled={!form.countryCode} loading={loading.states} error={errors.state} placeholder={form.countryCode ? 'Search state' : 'Select a country first'} />
                <SearchSelect name="district" label="District" required value={form.district} options={districtOpts} onChange={(v) => onDistrict(v)} disabled={!form.stateCode} loading={loading.districts} error={errors.district} placeholder={form.stateCode ? 'Search district' : 'Select a state first'} />
                <SearchSelect
                  name="pinCode"
                  label="PIN Code" required value={form.pinCode} options={pinOpts}
                  onChange={(v) => { set({ pinCode: v }); setErr('pinCode'); }}
                  disabled={!form.district} loading={loading.pins} error={errors.pinCode}
                  allowCustom={pinManual} placeholder={form.district ? 'Search or select PIN code' : 'Select a district first'}
                  hint={pinManual && form.district ? 'PIN list unavailable for this district — type the PIN code.' : undefined}
                  emptyText="No PIN codes found"
                />
              </div>

              <SectionTitle n={2} title="Select Role" />
              <Field label="Role" required error={errors.role} name="role">
                <select
                  value={form.role}
                  disabled={editing}
                  onChange={(e) => { onRole(e.target.value as RoleKind); setErr('role'); }}
                  className={`${inputCls(errors.role)} bg-white disabled:bg-slate-50 disabled:text-slate-500`}
                >
                  <option value="">Select role…</option>
                  <option value="HR">HR</option>
                  <option value="MANAGER">Manager</option>
                  <option value="SUPERVISOR">Supervisor</option>
                  <option value="EMPLOYEE">Employee</option>
                </select>
              </Field>

              {form.role === 'EMPLOYEE' && (
                <Field label="Select Department / Work Type" required error={errors.assignmentType} name="assignmentType">
                  <select
                    value={form.assignmentType}
                    disabled={editing}
                    onChange={(e) => { onWorkType(e.target.value as WorkType); setErr('assignmentType'); }}
                    className={`${inputCls(errors.assignmentType)} bg-white disabled:bg-slate-50 disabled:text-slate-500`}
                  >
                    <option value="">Select…</option>
                    <option value="SHOP">Shop</option>
                    <option value="MARKETING">Marketing</option>
                  </select>
                </Field>
              )}

              {form.role && !editing && (
                <Field
                  label="Employee ID"
                  error={errors.employeeCode}
                  hint={
                    form.role === 'EMPLOYEE'
                      ? 'Auto-generated (EMP + first letter of Work Type + sequence, e.g. EMPS001 / EMPM001) - type here to customize'
                      : 'Auto-generated - type here to use your own Employee ID'
                  }
                  name="employeeCode"
                >
                  <input
                    value={form.employeeCode || shownCode || ''}
                    onChange={(e) => { set({ employeeCode: e.target.value.toUpperCase().replace(/\s+/g, '') }); setErr('employeeCode'); }}
                    placeholder={shownCode || (form.role === 'EMPLOYEE' ? 'e.g. EMPS001' : 'e.g. SUP001')}
                    maxLength={20}
                    className={`${inputCls(errors.employeeCode)} font-mono ${form.employeeCode ? '' : 'text-slate-500'}`}
                  />
                </Field>
              )}

              {/* ---------------- HR ---------------- */}
              {form.role === 'HR' && (
                <>
                  <SectionTitle n={3} title="HR Workplace Assignment (Optional)" />
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                    <label className="flex items-start gap-3 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={assignHrShop}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setAssignHrShop(checked);
                          if (!checked) {
                            set({ shopId: '' });
                            setErr('shopId');
                          }
                        }}
                        className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#1b357f] focus:ring-[#1b357f]"
                      />
                      <div className="flex-1">
                        <span className="text-xs font-bold text-slate-800">Assign a workplace / branch shop to this HR</span>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Workplace shop is optional. HR can record duty attendance from anywhere (in or out of location). Check this box only if you want to link a specific branch or head office shop.
                        </p>
                      </div>
                    </label>

                    {assignHrShop && (
                      <div className="pt-3 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-4">
                        <SearchSelect
                          name="shopId"
                          label="Assigned Workplace / Branch Shop"
                          required
                          value={form.shopId}
                          options={shopOpts()}
                          onChange={(v) => { set({ shopId: v }); setErr('shopId'); }}
                          error={errors.shopId}
                          placeholder="Select HR Workplace / Head Office branch"
                          hint="Optional workplace tag. HR can record duty attendance from anywhere."
                        />
                      </div>
                    )}
                  </div>
                  {assignHrShop && <ShopCard shop={selectedShop} />}
                </>
              )}

              {/* ---------------- MANAGER ---------------- */}
              {form.role === 'MANAGER' && (
                <>
                  <SectionTitle n={3} title="Manager Assignment" />
                  <div className="space-y-4">
                    <SearchSelect
                      name="hrUserId"
                      label="Assign Under HR"
                      required
                      value={form.hrUserId}
                      options={hrOpts}
                      onChange={(v) => { set({ hrUserId: v }); setErr('hrUserId'); }}
                      error={errors.hrUserId}
                      placeholder="Select HR"
                      emptyText="No active HR accounts — create an HR first"
                    />

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                          Assigned Shops (Optional)
                          <span className="ml-2 font-normal text-slate-400 lowercase text-[11px]">
                            ({form.shopIds.length} {form.shopIds.length === 1 ? 'shop' : 'shops'} selected - manager can handle &amp; assign multiple shops)
                          </span>
                        </label>
                        {form.shopIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => { set({ shopIds: [], shopId: '' }); setErr('shopIds'); }}
                            className="text-[11px] text-rose-600 hover:text-rose-700 font-semibold cursor-pointer"
                          >
                            Clear All
                          </button>
                        )}
                      </div>

                      <MultiShopSelect
                        options={opts.shops}
                        selectedIds={form.shopIds}
                        onChange={(ids) => {
                          set({ shopIds: ids, shopId: ids[0] || '' });
                          setErr('shopIds');
                        }}
                        error={errors.shopIds}
                        placeholder="Search & select shops handled by this manager…"
                      />
                    </div>
                  </div>
                </>
              )}

              {/* ---------------- SUPERVISOR ---------------- */}
              {form.role === 'SUPERVISOR' && (
                <>
                  <SectionTitle n={3} title="Supervisor Assignment" />
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <SearchSelect
                        name="hrUserId"
                        label="Assign Under HR"
                        required
                        value={form.hrUserId}
                        options={hrOpts}
                        onChange={(v) => { set({ hrUserId: v, managerUserId: '' }); setErr('hrUserId'); }}
                        error={errors.hrUserId}
                        placeholder="Select HR"
                        emptyText="No active HR accounts — create an HR first"
                      />
                      <SearchSelect
                        name="managerUserId"
                        label="Assign Under Manager (Optional)"
                        value={form.managerUserId}
                        options={managerOpts}
                        onChange={(v) => { set({ managerUserId: v }); setErr('managerUserId'); }}
                        error={errors.managerUserId}
                        placeholder={form.hrUserId ? 'Select Manager (optional)' : 'Select HR first or pick Manager'}
                        emptyText="No active Managers under this HR"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                          Assigned Shops <span className="text-rose-500">*</span>
                          <span className="ml-2 font-normal text-slate-400 lowercase text-[11px]">
                            ({form.shopIds.length} {form.shopIds.length === 1 ? 'shop' : 'shops'} selected - supervisor can handle multiple shops)
                          </span>
                        </label>
                        {form.shopIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => { set({ shopIds: [], shopId: '' }); setErr('shopIds'); }}
                            className="text-[11px] text-rose-600 hover:text-rose-700 font-semibold cursor-pointer"
                          >
                            Clear All
                          </button>
                        )}
                      </div>

                      <MultiShopSelect
                        options={opts.shops}
                        selectedIds={form.shopIds}
                        onChange={(ids) => {
                          set({ shopIds: ids, shopId: ids[0] || '' });
                          setErr('shopIds');
                        }}
                        error={errors.shopIds}
                      />
                    </div>

                    {selectedShops.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                          Selected Shops ({selectedShops.length})
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                          {selectedShops.map((s) => (
                            <div key={s.id} className="relative group text-xs bg-sky-50 border border-sky-200 rounded-lg p-2.5 flex items-start justify-between">
                              <div>
                                <span className="font-mono font-bold text-sky-800 text-[11px]">{s.shopCode}</span>
                                <p className="font-semibold text-slate-800 text-xs mt-0.5">{s.name}</p>
                                <p className="text-[10px] text-slate-500 mt-0.5">{[s.district, s.state, s.pinCode].filter(Boolean).join(' · ')}</p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = form.shopIds.filter((id) => id !== s.id);
                                  set({ shopIds: next, shopId: next[0] || '' });
                                  setErr('shopIds');
                                }}
                                className="text-slate-400 hover:text-rose-600 p-1 rounded hover:bg-white transition"
                                title="Remove shop"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  {editing && <p className="text-[11px] text-amber-700">Changing the HR also moves this supervisor’s employees under the new HR.</p>}
                </>
              )}

              {/* ---------------- EMPLOYEE ---------------- */}
              {form.role === 'EMPLOYEE' && (
                <>
                  <SectionTitle n={3} title="Employee Assignment" />

                  {form.assignmentType === 'SHOP' && (
                    <>
                      <SearchSelect name="shopId" label="Select Shop" required value={form.shopId} options={shopOpts()} onChange={(v) => { set({ shopId: v, supervisorId: '' }); setErr('shopId'); }} error={errors.shopId} placeholder="Select shop" />
                      <ShopCard shop={selectedShop} />
                    </>
                  )}

                  {form.assignmentType === 'MARKETING' && (
                    <div className="space-y-4">
                      <SearchSelect name="marketingDistrict" label="Select District" required value={form.marketingDistrict} options={opts.districts.map((d) => ({ value: d, label: d }))} onChange={(v) => { set({ marketingDistrict: v, marketingLocationId: '', shopId: '', supervisorId: '' }); setErr('marketingDistrict'); }} error={errors.marketingDistrict} placeholder="Select district" emptyText="No districts yet — add shops or locations first" />
                      <SearchSelect name="marketingLocationId" label="Select Marketing Location" required value={form.marketingLocationId} options={locOpts} onChange={(v) => { set({ marketingLocationId: v }); setErr('marketingLocationId'); }} disabled={!form.marketingDistrict} error={errors.marketingLocationId} placeholder={form.marketingDistrict ? 'Search by name, area or PIN' : 'Select a district first'} emptyText="No locations in this district" />
                      {form.marketingDistrict && !addLoc.open && (
                        <button type="button" onClick={() => setAddLoc((a) => ({ ...a, open: true }))} className="text-xs font-bold text-[#1b357f] flex items-center space-x-1 hover:underline">
                          <Plus className="w-3.5 h-3.5" /><span>Add a new marketing location in {form.marketingDistrict}</span>
                        </button>
                      )}
                      {addLoc.open && (
                        <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input value={addLoc.name} onChange={(e) => setAddLoc((a) => ({ ...a, name: e.target.value }))} placeholder="Location name" className={inputCls()} />
                            <input value={addLoc.area} onChange={(e) => setAddLoc((a) => ({ ...a, area: e.target.value }))} placeholder="Area" className={inputCls()} />
                            <input value={addLoc.pinCode} onChange={(e) => setAddLoc((a) => ({ ...a, pinCode: e.target.value }))} placeholder="PIN code" inputMode="numeric" className={inputCls()} />
                          </div>
                          {addLoc.error && <p className="text-[11px] text-rose-600">{addLoc.error}</p>}
                          <div className="flex space-x-2">
                            <button type="button" disabled={addLoc.busy} onClick={addLocation} className="px-3 py-1.5 text-xs font-bold bg-[#1b357f] text-white rounded-lg disabled:opacity-60">{addLoc.busy ? 'Saving…' : 'Save location'}</button>
                            <button type="button" onClick={() => setAddLoc({ open: false, name: '', area: '', pinCode: '', busy: false, error: '' })} className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-lg">Cancel</button>
                          </div>
                        </div>
                      )}
                      <SearchSelect name="shopId" label="Shop / Territory (optional)" value={form.shopId} options={shopOpts(form.marketingDistrict)} onChange={(v) => { set({ shopId: v, supervisorId: '' }); }} disabled={!form.marketingDistrict} placeholder="Shops in this district" emptyText="No shops in this district" />
                      <ShopCard shop={selectedShop} />
                    </div>
                  )}

                  {form.assignmentType && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <SearchSelect
                        name="managerUserId"
                        label="Assign Manager"
                        required
                        value={form.managerUserId}
                        options={managerOpts}
                        onChange={(v) => {
                          const mgr = opts.managers.find((m) => m.id === v);
                          set({ managerUserId: v, hrUserId: mgr?.hrUserId || '', supervisorId: '' });
                          setErr('managerUserId');
                        }}
                        error={errors.managerUserId}
                        placeholder="Select Manager"
                        emptyText="No active Manager accounts — create a Manager first"
                      />
                      <SearchSelect
                        name="supervisorId"
                        label="Assign Supervisor"
                        required
                        value={form.supervisorId}
                        options={supOpts}
                        onChange={(v) => { set({ supervisorId: v }); setErr('supervisorId'); }}
                        disabled={!form.managerUserId || (form.assignmentType === 'SHOP' ? !form.shopId : !(form.shopId || form.marketingDistrict))}
                        loading={loading.sups}
                        error={errors.supervisorId}
                        placeholder={form.managerUserId ? 'Select supervisor' : 'Select a manager first'}
                        emptyText="No supervisor under this Manager for the selected shop / location"
                        hint="Only supervisors under the selected Manager (and shop / district) are listed."
                      />
                    </div>
                  )}
                </>
              )}

              {/* ---------------- CREDENTIALS ---------------- */}
              {form.role && !editing && (
                <>
                  <SectionTitle n={form.role === 'HR' ? 3 : 4} title="Login Credentials" />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Field label="Username" hint={form.role === 'EMPLOYEE' ? `Auto-generated · Employee ID ${shownCode || '…'}` : 'Auto-generated and unique'}>
                      <div className="flex space-x-2">
                        <input readOnly value={preview?.username || '…'} className={`${inputCls()} bg-slate-50 font-mono`} />
                        <button type="button" onClick={() => loadPreview(form.role, form.assignmentType)} className="px-3 py-2 text-xs font-bold border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap flex items-center space-x-1"><RefreshCw className="w-3.5 h-3.5" /><span>Generate</span></button>
                      </div>
                    </Field>
                    <Field label="Password" required error={errors.password} hint="Temporary password — the user must change it at first login" name="password">
                      <div className="flex space-x-2">
                        <div className="relative flex-1">
                          <input type={showPwd ? 'text' : 'password'} value={form.password} onChange={(e) => { set({ password: e.target.value }); setErr('password'); }} className={`${inputCls(errors.password)} pr-9 font-mono`} />
                          <button type="button" onClick={() => setShowPwd((s) => !s)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700" aria-label="Show or hide password">{showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
                        </div>
                        <button type="button" onClick={() => preview && set({ password: preview.password, confirmPassword: preview.password })} className="px-3 py-2 text-xs font-bold border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap flex items-center space-x-1"><RefreshCw className="w-3.5 h-3.5" /><span>Generate</span></button>
                      </div>
                    </Field>
                    <Field label="Confirm Password" required error={errors.confirmPassword} name="confirmPassword">
                      <input type={showPwd ? 'text' : 'password'} value={form.confirmPassword} onChange={(e) => { set({ confirmPassword: e.target.value }); setErr('confirmPassword'); }} className={`${inputCls(errors.confirmPassword)} font-mono`} />
                    </Field>
                  </div>
                </>
              )}
            </>
          )}

          {step === 'summary' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-xs font-black text-slate-500 uppercase tracking-wider mb-1">Personal Information</h3>
                <Row k="Name" v={`${form.firstName} ${form.lastName}`} />
                <Row k="Phone Number" v={form.phone} />
                <Row k="Email" v={form.email} />
                <Row k="Country" v={form.country} />
                <Row k="State" v={form.state} />
                <Row k="District" v={form.district} />
                <Row k="PIN Code" v={form.pinCode} />
              </div>
              <div>
                <h3 className="text-xs font-black text-slate-500 uppercase tracking-wider mb-1">Account Information</h3>
                <Row k="Role" v={roleLabel} />
                {!editing && <Row k="Username" v={preview?.username} />}
                {!editing && shownCode && <Row k="Employee ID" v={shownCode} />}
                {!editing && <Row k="Password" v={showPwd ? form.password : '•'.repeat(Math.max(8, form.password.length))} />}
                {form.role === 'HR' && (
                  <Row
                    k="Workplace (Attendance)"
                    v={selectedShop ? `${selectedShop.shopCode} · ${selectedShop.name}` : 'Flexible / Anywhere (No specific shop assigned)'}
                  />
                )}
                {(form.role === 'MANAGER' || form.role === 'SUPERVISOR') && <Row k="Assigned HR" v={hrName || user?.assignedHr?.name} />}
                {(form.role === 'SUPERVISOR' || form.role === 'EMPLOYEE') && managerName && (
                  <Row k="Assigned Manager" v={managerName} />
                )}
                {(form.role === 'SUPERVISOR' || form.role === 'MANAGER') && (
                  <Row
                    k="Assigned Shop(s)"
                    v={
                      selectedShops.length > 0
                        ? selectedShops.map((s) => `${s.shopCode} · ${s.name}`).join(', ')
                        : selectedShop
                        ? `${selectedShop.shopCode} · ${selectedShop.name}`
                        : form.role === 'MANAGER'
                        ? 'All / Flexible'
                        : undefined
                    }
                  />
                )}
                {form.role === 'EMPLOYEE' && <Row k="Work Type" v={form.assignmentType === 'SHOP' ? 'Shop' : 'Marketing'} />}
                {form.role === 'EMPLOYEE' && <Row k="Supervisor" v={supName} />}
                {form.role === 'EMPLOYEE' && form.assignmentType === 'SHOP' && <Row k="Shop" v={selectedShop ? `${selectedShop.shopCode} · ${selectedShop.name}` : undefined} />}
                {form.role === 'EMPLOYEE' && form.assignmentType === 'MARKETING' && (
                  <>
                    <Row k="Marketing District" v={form.marketingDistrict} />
                    <Row k="Marketing Location" v={locName ? `${locName.name} (${locName.pinCode})` : undefined} />
                    <Row k="Shop / Territory" v={selectedShop ? `${selectedShop.shopCode} · ${selectedShop.name}` : 'Not applicable'} />
                  </>
                )}
              </div>
              {!editing && (
                <button type="button" onClick={() => setShowPwd((s) => !s)} className="text-xs font-bold text-[#1b357f] flex items-center space-x-1">
                  {showPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}<span>{showPwd ? 'Hide' : 'Show'} password</span>
                </button>
              )}
            </div>
          )}

          {step === 'success' && creds && (
            <div className="space-y-4 text-center">
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 flex items-center justify-center"><CheckCircle2 className="w-8 h-8 text-emerald-600" /></div>
              <h3 className="text-xl font-black text-slate-900">Account Created Successfully!</h3>
              <p className="text-sm text-slate-500">Share these temporary credentials with {form.firstName}. They are shown only now.</p>
              <div className="text-left bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 max-w-md mx-auto">
                {creds.employeeCode && <div className="flex justify-between text-sm"><span className="text-slate-500">Employee ID</span><b className="font-mono">{creds.employeeCode}</b></div>}
                <div className="flex items-center justify-between gap-2 text-sm">
                  <div><p className="text-slate-500 text-xs">Username</p><b className="font-mono">{creds.username}</b></div>
                  <button onClick={() => copy('u', creds.username)} className="px-2.5 py-1.5 text-xs font-bold border border-slate-300 rounded-lg hover:bg-white flex items-center space-x-1">{copied === 'u' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}<span>{copied === 'u' ? 'Copied' : 'Copy Username'}</span></button>
                </div>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <div><p className="text-slate-500 text-xs">Password</p><b className="font-mono">{showPwd ? creds.password : '•'.repeat(creds.password.length)}</b> <button onClick={() => setShowPwd((s) => !s)} className="ml-1 text-slate-400 hover:text-slate-700 align-middle">{showPwd ? <EyeOff className="w-3.5 h-3.5 inline" /> : <Eye className="w-3.5 h-3.5 inline" />}</button></div>
                  <button onClick={() => copy('p', creds.password)} className="px-2.5 py-1.5 text-xs font-bold border border-slate-300 rounded-lg hover:bg-white flex items-center space-x-1">{copied === 'p' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}<span>{copied === 'p' ? 'Copied' : 'Copy Password'}</span></button>
                </div>
              </div>
              <button onClick={download} className="inline-flex items-center space-x-2 px-4 py-2 text-sm font-bold border border-slate-300 rounded-lg hover:bg-slate-50"><Download className="w-4 h-4" /><span>Download Credentials</span></button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end space-x-2">
          {step === 'form' && (
            <>
              <button onClick={onClose} className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200 rounded-lg">Cancel</button>
              <button onClick={goReview} className="px-5 py-2 text-sm font-bold bg-[#1b357f] text-white rounded-lg hover:opacity-95 flex items-center space-x-2"><MapPin className="w-4 h-4" /><span>Review Summary</span></button>
            </>
          )}
          {step === 'summary' && (
            <>
              <button onClick={() => setStep('form')} className="px-4 py-2 text-sm font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-white flex items-center space-x-2"><ArrowLeft className="w-4 h-4" /><span>Back to Edit</span></button>
              <button onClick={submit} disabled={submitting} className="px-5 py-2 text-sm font-bold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-60 flex items-center space-x-2">
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}<span>{editing ? 'Save Changes' : 'Create Account'}</span>
              </button>
            </>
          )}
          {step === 'success' && <button onClick={onClose} className="px-5 py-2 text-sm font-bold bg-[#1b357f] text-white rounded-lg">Done</button>}
        </div>
      </div>
    </div>
  );
};
