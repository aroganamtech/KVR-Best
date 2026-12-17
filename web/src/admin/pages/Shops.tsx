import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { ShopGeofenceMap } from '../components/map/ShopGeofenceMap';
import { INDIAN_STATES, getDistrictsForState } from '../data/locationData';
import {
  MapPin,
  Map as MapIcon,
  Building2,
  Plus,
  Edit,
  Trash2,
  Radio,
  Clock,
  Phone,
  Users,
  CheckCircle,
  X,
  Compass,
  Layers,
  Calendar,
} from 'lucide-react';

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const WEEK_OPTIONS = ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5'] as const;
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const DAY_LABELS: Record<string, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

interface ShiftScheduleConfig {
  day: {
    days: string[];
    timings: Record<string, { startTime: string; endTime: string }>;
  };
  week: {
    weeks: string[];
    configs: Record<string, { days: string[]; startTime: string; endTime: string; shiftId: string }>;
  };
  month: {
    months: string[];
    fromDate: number;
    toDate: number;
    days: string[];
    startTime: string;
    endTime: string;
  };
}

const buildDefaultShiftSchedule = (existing?: any): ShiftScheduleConfig => {
  const defaultDayTimings: Record<string, { startTime: string; endTime: string }> = {};
  for (const d of WEEK_DAYS) {
    defaultDayTimings[d] = {
      startTime: existing?.day?.timings?.[d]?.startTime || '06:00',
      endTime: existing?.day?.timings?.[d]?.endTime || '14:00',
    };
  }
  const defaultWeekConfigs: Record<string, { days: string[]; startTime: string; endTime: string; shiftId: string }> = {};
  for (const w of WEEK_OPTIONS) {
    defaultWeekConfigs[w] = {
      days: Array.isArray(existing?.week?.configs?.[w]?.days)
        ? existing.week.configs[w].days
        : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      startTime: existing?.week?.configs?.[w]?.startTime || '06:00',
      endTime: existing?.week?.configs?.[w]?.endTime || '14:00',
      shiftId: existing?.week?.configs?.[w]?.shiftId || '',
    };
  }
  return {
    day: {
      days: Array.isArray(existing?.day?.days) ? existing.day.days : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      timings: defaultDayTimings,
    },
    week: {
      weeks: Array.isArray(existing?.week?.weeks) ? existing.week.weeks : ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
      configs: defaultWeekConfigs,
    },
    month: {
      months: Array.isArray(existing?.month?.months) ? existing.month.months : [...MONTH_NAMES],
      fromDate: typeof existing?.month?.fromDate === 'number' ? existing.month.fromDate : 1,
      toDate: typeof existing?.month?.toDate === 'number' ? existing.month.toDate : 31,
      days: Array.isArray(existing?.month?.days) ? existing.month.days : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      startTime: existing?.month?.startTime || '06:00',
      endTime: existing?.month?.endTime || '14:00',
    },
  };
};

const buildDefaultDayTimings = (
  days: string[],
  open = '06:00',
  close = '22:00',
  existing?: Record<string, { openingTime: string; closingTime: string }>
) => {
  const result: Record<string, { openingTime: string; closingTime: string }> = {};
  for (const d of days) {
    result[d] = {
      openingTime: existing?.[d]?.openingTime || open,
      closingTime: existing?.[d]?.closingTime || close,
    };
  }
  return result;
};

const HOURS_12 = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
const MINUTES_STEP = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

const TimeSelect: React.FC<{
  value: string;
  onChange: (val: string) => void;
}> = ({ value, onChange }) => {
  const [rawH, rawM] = (value || '06:00').split(':');
  const h24 = Math.min(23, Math.max(0, parseInt(rawH || '6', 10) || 0));
  const mNum = Math.min(59, Math.max(0, parseInt(rawM || '0', 10) || 0));
  const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const hStr = String(h12).padStart(2, '0');
  const mStr = String(mNum).padStart(2, '0');

  const emit = (nextH12: string, nextM: string, nextPeriod: 'AM' | 'PM') => {
    let h = parseInt(nextH12, 10) % 12;
    if (nextPeriod === 'PM') h += 12;
    onChange(`${String(h).padStart(2, '0')}:${nextM}`);
  };

  const minuteOptions = MINUTES_STEP.includes(mStr)
    ? MINUTES_STEP
    : [...MINUTES_STEP, mStr].sort();

  return (
    <div className="inline-flex items-center bg-white border border-slate-300 rounded-md px-1.5 py-1 gap-0.5 focus-within:ring-2 focus-within:ring-sky-500 focus-within:border-sky-500 w-full justify-between">
      <div className="flex items-center gap-0.5">
        <select
          value={hStr}
          onChange={(e) => emit(e.target.value, mStr, period)}
          className="bg-transparent text-xs font-semibold text-slate-800 outline-none cursor-pointer pr-0.5"
          aria-label="Hour"
        >
          {HOURS_12.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
        <span className="text-slate-400 font-bold text-xs">:</span>
        <select
          value={mStr}
          onChange={(e) => emit(hStr, e.target.value, period)}
          className="bg-transparent text-xs font-semibold text-slate-800 outline-none cursor-pointer pl-0.5"
          aria-label="Minute"
        >
          {minuteOptions.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        onClick={() => emit(hStr, mStr, period === 'AM' ? 'PM' : 'AM')}
        title="Click to switch AM / PM"
        className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition cursor-pointer select-none ${
          period === 'AM'
            ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
            : 'bg-indigo-100 text-indigo-800 hover:bg-indigo-200'
        }`}
      >
        {period}
      </button>
    </div>
  );
};

export const Shops: React.FC = () => {
  const [shops, setShops] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [availableShifts, setAvailableShifts] = useState<any[]>([]);
  const [selectedShop, setSelectedShop] = useState<any>(null);
  const [showMap, setShowMap] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingShop, setEditingShop] = useState<any>(null);
  const [isCustomArea, setIsCustomArea] = useState(false);
  const [isCustomPin, setIsCustomPin] = useState(false);

  // Test GPS punch simulator state
  const [testLat, setTestLat] = useState('12.9716');
  const [testLng, setTestLng] = useState('80.2435');
  const [geoResult, setGeoResult] = useState<any>(null);

  const [formData, setFormData] = useState({
    name: '',
    vendorId: '',
    address: '',
    country: 'India',
    state: '',
    district: '',
    pinCode: '',
    location: '',
    phone: '',
    latitude: 12.9716,
    longitude: 80.2435,
    geofenceRadius: 100,
    openingTime: '06:00',
    closingTime: '22:00',
    workingDays: [...WEEK_DAYS] as string[],
    dayTimings: buildDefaultDayTimings([...WEEK_DAYS], '06:00', '22:00') as Record<
      string,
      { openingTime: string; closingTime: string }
    >,
    hasShifts: false,
    shiftType: 'DAY',
    shiftSchedule: buildDefaultShiftSchedule(),
    applicableShiftIds: [] as string[],
  });

  useEffect(() => {
    fetchShops();
  }, []);

  const fetchShops = async () => {
    setIsLoading(true);
    try {
      const [shopRes, vendorRes, shiftRes] = await Promise.all([
        api.get('/shops'),
        api.get('/vendors'),
        api.get('/shifts'),
      ]);
      if (shopRes.data.success) {
        setShops(shopRes.data.shops);
        if (shopRes.data.shops.length > 0) {
          setSelectedShop(shopRes.data.shops[0]);
          setTestLat(shopRes.data.shops[0].latitude.toString());
          setTestLng(shopRes.data.shops[0].longitude.toString());
        }
      }
      if (vendorRes.data.success) {
        setVendors(vendorRes.data.vendors);
      }
      if (shiftRes.data.success) {
        setAvailableShifts(shiftRes.data.shifts);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  // Location helper lists derived from current selection
  const districtList = formData.state ? getDistrictsForState(formData.state) : getDistrictsForState('Tamil Nadu');
  const currentDistrictInfo = formData.district
    ? districtList.find((d) => d.name.toLowerCase() === formData.district.toLowerCase()) || null
    : null;
  const areaList = currentDistrictInfo?.areas || [];
  const pinCodeList = Array.from(new Set(areaList.map((a) => a.pinCode))).filter(Boolean);

  const handleStateChange = (newState: string) => {
    setIsCustomArea(false);
    setIsCustomPin(false);
    setFormData({
      ...formData,
      state: newState,
      district: '',
      location: '',
      pinCode: '',
    });
  };

  const handleDistrictChange = (newDistrict: string) => {
    setIsCustomArea(false);
    setIsCustomPin(false);
    setFormData({
      ...formData,
      district: newDistrict,
      location: '',
      pinCode: '',
    });
  };

  const handleAreaChange = (newAreaName: string) => {
    if (!newAreaName) {
      setIsCustomArea(false);
      setFormData({ ...formData, location: '', pinCode: '' });
      return;
    }
    if (newAreaName === '__CUSTOM__') {
      setIsCustomArea(true);
      return;
    }
    setIsCustomArea(false);
    const selectedArea = areaList.find((a) => a.name === newAreaName);
    if (selectedArea) {
      setFormData({
        ...formData,
        location: selectedArea.name,
        pinCode: selectedArea.pinCode,
        latitude: selectedArea.latitude,
        longitude: selectedArea.longitude,
      });
    } else {
      setFormData({ ...formData, location: newAreaName });
    }
  };

  const handlePinCodeChange = (newPin: string) => {
    if (!newPin) {
      setIsCustomPin(false);
      setFormData({ ...formData, pinCode: '' });
      return;
    }
    if (newPin === '__CUSTOM__') {
      setIsCustomPin(true);
      return;
    }
    setIsCustomPin(false);
    setFormData({ ...formData, pinCode: newPin });
  };

  const handleOpenAdd = () => {
    setEditingShop(null);
    setIsCustomArea(false);
    setIsCustomPin(false);
    setFormData({
      name: '',
      vendorId: vendors[0]?.id?.toString() || '',
      address: '',
      country: 'India',
      state: '',
      district: '',
      pinCode: '',
      location: '',
      phone: '',
      latitude: 12.9716,
      longitude: 80.2435,
      geofenceRadius: 100,
      openingTime: '06:00',
      closingTime: '22:00',
      workingDays: [...WEEK_DAYS],
      dayTimings: buildDefaultDayTimings([...WEEK_DAYS], '06:00', '22:00'),
      hasShifts: false,
      shiftType: 'DAY',
      shiftSchedule: buildDefaultShiftSchedule(),
      applicableShiftIds: [],
    });
    setShowModal(true);
  };

  const handleOpenEdit = (shop: any) => {
    setEditingShop(shop);
    const shopState = shop.state || 'Tamil Nadu';
    const shopDistrict = shop.district || 'Chennai';
    const distList = getDistrictsForState(shopState);
    const distInfo =
      distList.find((d) => d.name.toLowerCase() === shopDistrict.toLowerCase()) || distList[0];
    const areas = distInfo?.areas || [];
    const areaMatch = areas.find((a) => a.name.toLowerCase() === (shop.location || '').toLowerCase());
    const pinMatch = areas.some((a) => a.pinCode === shop.pinCode);

    setIsCustomArea(!areaMatch && Boolean(shop.location));
    setIsCustomPin(!pinMatch && Boolean(shop.pinCode));

    const existingDays: string[] =
      Array.isArray(shop.workingDays) && shop.workingDays.length > 0
        ? shop.workingDays
        : [...WEEK_DAYS];
    const open = shop.openingTime || '06:00';
    const close = shop.closingTime || '22:00';

    setFormData({
      name: shop.name,
      vendorId: shop.vendorId?.toString() || '',
      address: shop.address,
      country: shop.country || 'India',
      state: shopState,
      district: shopDistrict,
      pinCode: shop.pinCode || areaMatch?.pinCode || '600001',
      location: shop.location || areaMatch?.name || '',
      phone: shop.phone || '',
      latitude: shop.latitude,
      longitude: shop.longitude,
      geofenceRadius: shop.geofenceRadius,
      openingTime: open,
      closingTime: close,
      workingDays: existingDays,
      dayTimings: buildDefaultDayTimings(existingDays, open, close, shop.dayTimings || undefined),
      hasShifts: Boolean(shop.hasShifts),
      shiftType: shop.shiftType || 'DAY',
      shiftSchedule: buildDefaultShiftSchedule(shop.shiftSchedule),
      applicableShiftIds: shop.applicableShiftIds || [],
    });
    setShowModal(true);
  };

  const toggleWorkingDay = (day: string) => {
    setFormData((prev) => {
      const exists = prev.workingDays.includes(day);
      const nextDays = exists
        ? prev.workingDays.filter((d) => d !== day)
        : WEEK_DAYS.filter((d) => prev.workingDays.includes(d) || d === day);
      const nextTimings = { ...prev.dayTimings };
      if (!exists && !nextTimings[day]) {
        nextTimings[day] = {
          openingTime: prev.openingTime || '06:00',
          closingTime: prev.closingTime || '22:00',
        };
      }
      const first = nextDays[0];
      return {
        ...prev,
        workingDays: nextDays,
        dayTimings: nextTimings,
        openingTime: first ? nextTimings[first]?.openingTime || prev.openingTime : prev.openingTime,
        closingTime: first ? nextTimings[first]?.closingTime || prev.closingTime : prev.closingTime,
      };
    });
  };

  const setPresetWorkingDays = (days: string[]) => {
    setFormData((prev) => {
      const nextTimings = buildDefaultDayTimings(
        days,
        prev.openingTime || '06:00',
        prev.closingTime || '22:00',
        prev.dayTimings
      );
      const first = days[0];
      return {
        ...prev,
        workingDays: days,
        dayTimings: nextTimings,
        openingTime: first ? nextTimings[first]?.openingTime || prev.openingTime : prev.openingTime,
        closingTime: first ? nextTimings[first]?.closingTime || prev.closingTime : prev.closingTime,
      };
    });
  };

  const updateDayTiming = (day: string, field: 'openingTime' | 'closingTime', value: string) => {
    setFormData((prev) => {
      const current = prev.dayTimings[day] || {
        openingTime: prev.openingTime || '06:00',
        closingTime: prev.closingTime || '22:00',
      };
      const nextTimings = {
        ...prev.dayTimings,
        [day]: { ...current, [field]: value },
      };
      const isFirst = prev.workingDays[0] === day;
      return {
        ...prev,
        dayTimings: nextTimings,
        ...(isFirst ? { [field]: value } : {}),
      };
    });
  };

  const applyFirstDayToAll = () => {
    setFormData((prev) => {
      const first = prev.workingDays[0];
      if (!first) return prev;
      const base = prev.dayTimings[first] || {
        openingTime: prev.openingTime || '06:00',
        closingTime: prev.closingTime || '22:00',
      };
      const nextTimings = { ...prev.dayTimings };
      for (const d of prev.workingDays) {
        nextTimings[d] = { ...base };
      }
      return {
        ...prev,
        dayTimings: nextTimings,
        openingTime: base.openingTime,
        closingTime: base.closingTime,
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingShop) {
        await api.put(`/shops/${editingShop.id}`, formData);
      } else {
        await api.post('/shops', formData);
      }
      setShowModal(false);
      fetchShops();
    } catch (error: any) {
      alert(error.response?.data?.message || 'Operation failed');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to deactivate this shop?')) return;
    try {
      await api.delete(`/shops/${id}`);
      fetchShops();
    } catch (e) {
      alert('Failed to delete shop');
    }
  };

  const handleTestGPS = async () => {
    if (!selectedShop) return;
    try {
      const res = await api.post('/attendance/validate-gps', {
        shopId: selectedShop.id,
        latitude: parseFloat(testLat),
        longitude: parseFloat(testLng),
      });
      setGeoResult(res.data);
    } catch (e: any) {
      setGeoResult(e.response?.data || { error: 'Validation failed' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Shop Locations & GPS Geofences</h1>
          <p className="text-sm text-slate-500">
            Define shop coordinates, configure virtual boundary radiuses, and view live active staff.
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={() => setShowMap(!showMap)}
            className={`flex items-center space-x-2 px-3.5 py-2 text-xs font-bold rounded-lg border transition shadow-xs cursor-pointer ${
              showMap
                ? 'bg-sky-50 text-sky-700 border-sky-300 hover:bg-sky-100'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-sky-700'
            }`}
          >
            <MapIcon className="w-4 h-4 text-sky-600" />
            <span>{showMap ? 'Hide Map View' : 'Show Map View'}</span>
          </button>

          <button
            onClick={handleOpenAdd}
            className="flex items-center space-x-2 px-4 py-2 bg-sky-600 text-white text-xs font-bold rounded-lg hover:bg-sky-700 shadow-sm shadow-sky-200 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Shop</span>
          </button>
        </div>
      </div>

      {/* Interactive Map Section (Shown on click) */}
      {showMap && (
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Radio className="w-4 h-4 text-sky-600 animate-pulse" />
              <h3 className="font-bold text-sm text-slate-800">
                Interactive Geofence Map View ({shops.length} Registered Shops)
              </h3>
            </div>
            <div className="flex items-center space-x-2">
              {selectedShop && (
                <span className="text-xs font-semibold text-sky-700 bg-sky-50 px-2.5 py-1 rounded-full border border-sky-200">
                  Focused: {selectedShop.name} ({selectedShop.geofenceRadius}m radius)
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowMap(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                title="Hide Map View"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <ShopGeofenceMap
            shops={shops}
            selectedShop={selectedShop}
            userLocation={testLat && testLng ? { lat: parseFloat(testLat), lng: parseFloat(testLng) } : null}
          />

          {/* GPS Geofence Simulator Bar */}
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center space-x-2 text-slate-700">
              <Compass className="w-4 h-4 text-sky-600" />
              <span className="font-bold">Test Coordinate Against Geofence:</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                step="any"
                value={testLat}
                onChange={(e) => setTestLat(e.target.value)}
                placeholder="Latitude"
                className="px-2.5 py-1 border border-slate-300 rounded text-xs w-28"
              />
              <input
                type="number"
                step="any"
                value={testLng}
                onChange={(e) => setTestLng(e.target.value)}
                placeholder="Longitude"
                className="px-2.5 py-1 border border-slate-300 rounded text-xs w-28"
              />
              <button
                onClick={handleTestGPS}
                className="px-3 py-1 bg-sky-600 text-white font-bold rounded hover:bg-sky-700 transition"
              >
                Verify Distance
              </button>
            </div>
            {geoResult && (
              <div
                className={`px-3 py-1 rounded font-bold text-xs ${
                  geoResult.isWithinGeofence
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-rose-100 text-rose-800 border border-rose-300'
                }`}
              >
                {geoResult.isWithinGeofence ? '✓ INSIDE GEOFENCE' : '✗ OUTSIDE GEOFENCE'} ({Math.round(geoResult.distanceMeters || 0)}m away)
              </div>
            )}
          </div>
        </div>
      )}

      {/* Shop Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {shops.map((shop) => {
          const isSelected = selectedShop?.id === shop.id;
          return (
            <div
              key={shop.id}
              onClick={() => {
                setSelectedShop(shop);
                setTestLat(shop.latitude.toString());
                setTestLng(shop.longitude.toString());
                setShowMap(true);
              }}
              className={`p-5 rounded-xl border transition cursor-pointer bg-white overflow-hidden ${
                isSelected
                  ? 'border-sky-500 shadow-md ring-2 ring-sky-500/20'
                  : 'border-slate-200 shadow-xs hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{shop.shopCode}</span>
                  <h3 className="font-bold text-slate-900 text-sm mt-0.5">{shop.name}</h3>
                  <p className="text-xs text-slate-500 mt-1 flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                    <span className="break-words leading-snug min-w-0">{shop.address}</span>
                  </p>
                </div>
                <span className="px-2 py-0.5 text-xs font-bold bg-sky-50 text-sky-700 rounded-full border border-sky-200 whitespace-nowrap">
                  {shop.geofenceRadius}m
                </span>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <p className="text-slate-400 text-[10px] uppercase font-bold">Hours & Shifts</p>
                  <p className="font-semibold text-slate-700 flex items-center gap-1 mt-0.5">
                    <Clock className="w-3 h-3 text-slate-400" />
                    {shop.openingTime} - {shop.closingTime}
                  </p>
                  {Array.isArray(shop.workingDays) && shop.workingDays.length > 0 && (
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      {shop.workingDays.length === 7 ? 'All Days (Mon–Sun)' : shop.workingDays.join(', ')}
                    </p>
                  )}
                  {shop.hasShifts && (
                    <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-bold text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded border border-sky-100">
                      <Layers className="w-2.5 h-2.5 text-sky-600" />
                      {shop.shiftType === 'WEEK' ? 'Week Shift' : shop.shiftType === 'MONTH' ? 'Month Shift' : 'Day Shift'}
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-slate-400 text-[10px] uppercase font-bold">Active Staff</p>
                  <p className="font-semibold text-slate-700 flex items-center gap-1 mt-0.5">
                    <Users className="w-3 h-3 text-sky-600" />
                    {shop.activeEmployeesCount || 0} Employees
                  </p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-[11px] text-slate-400">
                  {shop.latitude.toFixed(4)}, {shop.longitude.toFixed(4)}
                </span>
                <div className="space-x-1" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => handleOpenEdit(shop)}
                    className="p-1.5 text-slate-500 hover:text-sky-700 rounded transition"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(shop.id)}
                    className="p-1.5 text-slate-500 hover:text-rose-700 rounded transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Shop Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
              <h3 className="font-bold text-slate-800">
                {editingShop ? 'Edit Shop Location & Geofence' : 'Register New Shop'}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 text-xs">
              <div className="p-6 space-y-4 overflow-y-auto flex-1">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Shop Name / Branch</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Associated Vendor</label>
                <select
                  value={formData.vendorId}
                  onChange={(e) => setFormData({ ...formData, vendorId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="">Independent / Self</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Full Address</label>
                <input
                  type="text"
                  required
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">State</label>
                  <select
                    value={formData.state}
                    onChange={(e) => handleStateChange(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500 bg-white cursor-pointer font-medium"
                  >
                    <option value="">Select State</option>
                    {INDIAN_STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">District</label>
                  <select
                    value={formData.district}
                    onChange={(e) => handleDistrictChange(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500 bg-white cursor-pointer font-medium"
                  >
                    <option value="">Select District</option>
                    {districtList.map((d) => (
                      <option key={d.name} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">PIN Code</label>
                  <select
                    value={isCustomPin ? '__CUSTOM__' : formData.pinCode}
                    onChange={(e) => handlePinCodeChange(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500 bg-white cursor-pointer font-medium"
                  >
                    <option value="">Select PIN Code</option>
                    {pinCodeList.map((pin) => (
                      <option key={pin} value={pin}>
                        {pin}
                      </option>
                    ))}
                    <option value="__CUSTOM__">Other / Custom PIN...</option>
                  </select>
                  {isCustomPin && (
                    <input
                      type="text"
                      maxLength={6}
                      placeholder="Enter 6-digit PIN code"
                      value={formData.pinCode}
                      onChange={(e) => setFormData({ ...formData, pinCode: e.target.value })}
                      className="mt-1.5 w-full px-3 py-1.5 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500 text-xs"
                    />
                  )}
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Area / Location</label>
                  <select
                    value={isCustomArea ? '__CUSTOM__' : formData.location}
                    onChange={(e) => handleAreaChange(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500 bg-white cursor-pointer font-medium"
                  >
                    <option value="">Select Area / Location</option>
                    {areaList.map((a) => (
                      <option key={a.name} value={a.name}>
                        {a.name} ({a.pinCode})
                      </option>
                    ))}
                    <option value="__CUSTOM__">Other / Custom Area...</option>
                  </select>
                  {isCustomArea && (
                    <input
                      type="text"
                      placeholder="Enter custom area name"
                      value={formData.location}
                      onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                      className="mt-1.5 w-full px-3 py-1.5 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500 text-xs"
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={formData.latitude}
                    onChange={(e) => setFormData({ ...formData, latitude: parseFloat(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={formData.longitude}
                    onChange={(e) => setFormData({ ...formData, longitude: parseFloat(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700">Geofence Radius (meters)</label>
                  <span className="font-black text-sky-700">{formData.geofenceRadius} m</span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="500"
                  step="10"
                  value={formData.geofenceRadius}
                  onChange={(e) => setFormData({ ...formData, geofenceRadius: parseInt(e.target.value) })}
                  className="w-full accent-sky-600"
                />
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Employees outside this boundary cannot punch attendance. Recommended: 80 - 150m.
                </p>
              </div>

              {/* Operating Days & Per-Day Timings */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <Calendar className="w-4 h-4 text-sky-600 shrink-0" />
                    <div>
                      <span className="font-bold text-xs text-slate-800">Select Working Days</span>
                      <p className="text-[10px] text-slate-400">
                        Choose active days to configure Opening & Closing Time for each day.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-1.5 text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setPresetWorkingDays([...WEEK_DAYS])}
                      className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 hover:border-sky-400 hover:text-sky-700 transition cursor-pointer"
                    >
                      All Days
                    </button>
                    <button
                      type="button"
                      onClick={() => setPresetWorkingDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'])}
                      className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 hover:border-sky-400 hover:text-sky-700 transition cursor-pointer"
                    >
                      Mon–Sat
                    </button>
                    <button
                      type="button"
                      onClick={() => setPresetWorkingDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri'])}
                      className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 hover:border-sky-400 hover:text-sky-700 transition cursor-pointer"
                    >
                      Mon–Fri
                    </button>
                  </div>
                </div>

                {/* Day Toggle Buttons */}
                <div className="grid grid-cols-7 gap-1.5">
                  {WEEK_DAYS.map((day) => {
                    const active = formData.workingDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleWorkingDay(day)}
                        className={`py-2 rounded-lg text-xs font-bold border transition cursor-pointer select-none ${
                          active
                            ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                            : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:text-slate-700'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>

                {/* Per-Day Opening & Closing Time */}
                {formData.workingDays.length === 0 ? (
                  <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    Select at least one working day above to set Opening & Closing times.
                  </p>
                ) : (
                  <div className="pt-2 border-t border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-700">
                        Opening & Closing Time ({formData.workingDays.length}{' '}
                        {formData.workingDays.length === 1 ? 'day' : 'days'} selected)
                      </span>
                      {formData.workingDays.length > 1 && (
                        <button
                          type="button"
                          onClick={applyFirstDayToAll}
                          className="text-[11px] font-bold text-sky-600 hover:text-sky-800 cursor-pointer"
                        >
                          Apply {formData.workingDays[0]} time to all
                        </button>
                      )}
                    </div>

                    <div className="space-y-2 max-h-52 overflow-y-auto pr-0.5">
                      {formData.workingDays.map((day) => {
                        const timing = formData.dayTimings[day] || {
                          openingTime: formData.openingTime || '06:00',
                          closingTime: formData.closingTime || '22:00',
                        };
                        return (
                          <div
                            key={day}
                            className="grid grid-cols-12 items-center gap-2 bg-white p-2 rounded-lg border border-slate-200"
                          >
                            <div className="col-span-3">
                              <span className="inline-block px-2 py-1 rounded-md bg-sky-50 text-sky-800 font-bold text-[11px] border border-sky-100">
                                {DAY_LABELS[day] || day}
                              </span>
                            </div>
                            <div className="col-span-4">
                              <label className="block text-[9px] font-bold uppercase text-slate-400 mb-0.5">
                                Opening Time
                              </label>
                              <TimeSelect
                                value={timing.openingTime}
                                onChange={(val) => updateDayTiming(day, 'openingTime', val)}
                              />
                            </div>
                            <div className="col-span-5">
                              <label className="block text-[9px] font-bold uppercase text-slate-400 mb-0.5">
                                Closing Time
                              </label>
                              <TimeSelect
                                value={timing.closingTime}
                                onChange={(val) => updateDayTiming(day, 'closingTime', val)}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Shift Configuration Area */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Layers className="w-4 h-4 text-sky-600 shrink-0" />
                    <div>
                      <span className="font-bold text-xs text-slate-800">Does this shop operate in Shifts?</span>
                      <p className="text-[10px] text-slate-400">Select Yes if staff rotate between day, weekly or monthly shifts.</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-1 bg-white p-1 rounded-lg border border-slate-200 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, hasShifts: false })}
                      className={`px-3 py-1 text-xs font-bold rounded transition cursor-pointer ${
                        !formData.hasShifts
                          ? 'bg-slate-200 text-slate-800 shadow-2xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      No
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, hasShifts: true })}
                      className={`px-3 py-1 text-xs font-bold rounded transition cursor-pointer ${
                        formData.hasShifts
                          ? 'bg-sky-600 text-white shadow-2xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Yes (Has Shift)
                    </button>
                  </div>
                </div>

                {formData.hasShifts && (
                  <div className="pt-3 border-t border-slate-200 space-y-3">
                    <div>
                      <label className="block font-bold text-xs text-slate-700 mb-1.5">
                        Shift Rotation / Schedule Period
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { id: 'DAY', label: 'Day Shift', desc: 'Daily Shift Rotation' },
                          { id: 'WEEK', label: 'Week Shift', desc: 'Weekly Shift Rotation' },
                          { id: 'MONTH', label: 'Month Shift', desc: 'Monthly Shift Rotation' },
                        ].map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setFormData({ ...formData, shiftType: item.id })}
                            className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
                              formData.shiftType === item.id
                                ? 'bg-sky-50 border-sky-400 text-sky-900 ring-2 ring-sky-400/20'
                                : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                            }`}
                          >
                            <p className="font-bold text-xs">{item.label}</p>
                            <p className="text-[10px] text-slate-400 leading-tight mt-0.5">{item.desc}</p>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Dynamic Schedule Configuration Based on Selected Shift Type */}
                    {formData.shiftType === 'DAY' && (
                      <div className="p-3 bg-white rounded-lg border border-sky-200 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-xs text-slate-800">Day Shift — Select Days & Timings</span>
                          <div className="flex items-center space-x-1.5 text-[10px] font-bold">
                            <button
                              type="button"
                              onClick={() =>
                                setFormData((prev) => ({
                                  ...prev,
                                  shiftSchedule: {
                                    ...prev.shiftSchedule,
                                    day: { ...prev.shiftSchedule.day, days: [...WEEK_DAYS] },
                                  },
                                }))
                              }
                              className="px-2 py-0.5 rounded bg-slate-50 border border-slate-200 text-slate-600 hover:border-sky-400 hover:text-sky-700 cursor-pointer"
                            >
                              All Days
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setFormData((prev) => ({
                                  ...prev,
                                  shiftSchedule: {
                                    ...prev.shiftSchedule,
                                    day: {
                                      ...prev.shiftSchedule.day,
                                      days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
                                    },
                                  },
                                }))
                              }
                              className="px-2 py-0.5 rounded bg-slate-50 border border-slate-200 text-slate-600 hover:border-sky-400 hover:text-sky-700 cursor-pointer"
                            >
                              Mon–Sat
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-7 gap-1">
                          {WEEK_DAYS.map((day) => {
                            const active = formData.shiftSchedule.day.days.includes(day);
                            return (
                              <button
                                key={day}
                                type="button"
                                onClick={() =>
                                  setFormData((prev) => {
                                    const curr = prev.shiftSchedule.day.days;
                                    const nextDays = curr.includes(day)
                                      ? curr.filter((d) => d !== day)
                                      : WEEK_DAYS.filter((d) => curr.includes(d) || d === day);
                                    return {
                                      ...prev,
                                      shiftSchedule: {
                                        ...prev.shiftSchedule,
                                        day: { ...prev.shiftSchedule.day, days: nextDays },
                                      },
                                    };
                                  })
                                }
                                className={`py-1.5 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                                  active
                                    ? 'bg-sky-600 text-white border-sky-600'
                                    : 'bg-slate-50 text-slate-500 border-slate-200 hover:border-slate-300'
                                }`}
                              >
                                {day}
                              </button>
                            );
                          })}
                        </div>

                        {formData.shiftSchedule.day.days.length === 0 ? (
                          <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
                            Select at least one day to set shift start and end times.
                          </p>
                        ) : (
                          <div className="space-y-1.5 pt-1">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold text-slate-500 uppercase">
                                Shift Time per Selected Day
                              </span>
                              {formData.shiftSchedule.day.days.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setFormData((prev) => {
                                      const first = prev.shiftSchedule.day.days[0];
                                      const base = prev.shiftSchedule.day.timings[first] || {
                                        startTime: '06:00',
                                        endTime: '14:00',
                                      };
                                      const nextTimings = { ...prev.shiftSchedule.day.timings };
                                      for (const d of prev.shiftSchedule.day.days) {
                                        nextTimings[d] = { ...base };
                                      }
                                      return {
                                        ...prev,
                                        shiftSchedule: {
                                          ...prev.shiftSchedule,
                                          day: { ...prev.shiftSchedule.day, timings: nextTimings },
                                        },
                                      };
                                    })
                                  }
                                  className="text-[10px] font-bold text-sky-600 hover:text-sky-800 cursor-pointer"
                                >
                                  Apply {formData.shiftSchedule.day.days[0]} time to all
                                </button>
                              )}
                            </div>

                            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                              {formData.shiftSchedule.day.days.map((day) => {
                                const t = formData.shiftSchedule.day.timings[day] || {
                                  startTime: '06:00',
                                  endTime: '14:00',
                                };
                                return (
                                  <div
                                    key={day}
                                    className="grid grid-cols-12 items-center gap-2 bg-slate-50 p-1.5 rounded-lg border border-slate-200"
                                  >
                                    <div className="col-span-3">
                                      <span className="inline-block px-2 py-0.5 rounded bg-sky-100 text-sky-800 font-bold text-[11px]">
                                        {DAY_LABELS[day] || day}
                                      </span>
                                    </div>
                                    <div className="col-span-4">
                                      <label className="block text-[9px] font-bold uppercase text-slate-400">Start</label>
                                      <TimeSelect
                                        value={t.startTime}
                                        onChange={(val) =>
                                          setFormData((prev) => ({
                                            ...prev,
                                            shiftSchedule: {
                                              ...prev.shiftSchedule,
                                              day: {
                                                ...prev.shiftSchedule.day,
                                                timings: {
                                                  ...prev.shiftSchedule.day.timings,
                                                  [day]: { ...t, startTime: val },
                                                },
                                              },
                                            },
                                          }))
                                        }
                                      />
                                    </div>
                                    <div className="col-span-5">
                                      <label className="block text-[9px] font-bold uppercase text-slate-400">End</label>
                                      <TimeSelect
                                        value={t.endTime}
                                        onChange={(val) =>
                                          setFormData((prev) => ({
                                            ...prev,
                                            shiftSchedule: {
                                              ...prev.shiftSchedule,
                                              day: {
                                                ...prev.shiftSchedule.day,
                                                timings: {
                                                  ...prev.shiftSchedule.day.timings,
                                                  [day]: { ...t, endTime: val },
                                                },
                                              },
                                            },
                                          }))
                                        }
                                      />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {formData.shiftType === 'WEEK' && (
                      <div className="p-3 bg-white rounded-lg border border-sky-200 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-xs text-slate-800">Week Shift — Select Weeks & Schedule</span>
                          <button
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                shiftSchedule: {
                                  ...prev.shiftSchedule,
                                  week: { ...prev.shiftSchedule.week, weeks: [...WEEK_OPTIONS] },
                                },
                              }))
                            }
                            className="px-2 py-0.5 rounded bg-slate-50 border border-slate-200 text-[10px] font-bold text-slate-600 hover:border-sky-400 hover:text-sky-700 cursor-pointer"
                          >
                            All Weeks
                          </button>
                        </div>

                        <div className="grid grid-cols-5 gap-1.5">
                          {WEEK_OPTIONS.map((wk) => {
                            const active = formData.shiftSchedule.week.weeks.includes(wk);
                            return (
                              <button
                                key={wk}
                                type="button"
                                onClick={() =>
                                  setFormData((prev) => {
                                    const curr = prev.shiftSchedule.week.weeks;
                                    const nextWeeks = curr.includes(wk)
                                      ? curr.filter((w) => w !== wk)
                                      : WEEK_OPTIONS.filter((w) => curr.includes(w) || w === wk);
                                    return {
                                      ...prev,
                                      shiftSchedule: {
                                        ...prev.shiftSchedule,
                                        week: { ...prev.shiftSchedule.week, weeks: nextWeeks },
                                      },
                                    };
                                  })
                                }
                                className={`py-1.5 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                                  active
                                    ? 'bg-sky-600 text-white border-sky-600'
                                    : 'bg-slate-50 text-slate-500 border-slate-200 hover:border-slate-300'
                                }`}
                              >
                                {wk}
                              </button>
                            );
                          })}
                        </div>

                        {formData.shiftSchedule.week.weeks.length === 0 ? (
                          <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
                            Select at least one week above to configure weekly shift timings.
                          </p>
                        ) : (
                          <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5 pt-1">
                            {formData.shiftSchedule.week.weeks.map((wk) => {
                              const cfg = formData.shiftSchedule.week.configs[wk] || {
                                days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
                                startTime: '06:00',
                                endTime: '14:00',
                                shiftId: '',
                              };
                              return (
                                <div
                                  key={wk}
                                  className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 space-y-2"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 font-bold text-[11px]">
                                      {wk}
                                    </span>
                                    {availableShifts.length > 0 && (
                                      <select
                                        value={cfg.shiftId}
                                        onChange={(e) => {
                                          const sId = e.target.value;
                                          const matched = availableShifts.find((s) => s.id === sId);
                                          setFormData((prev) => ({
                                            ...prev,
                                            shiftSchedule: {
                                              ...prev.shiftSchedule,
                                              week: {
                                                ...prev.shiftSchedule.week,
                                                configs: {
                                                  ...prev.shiftSchedule.week.configs,
                                                  [wk]: {
                                                    ...cfg,
                                                    shiftId: sId,
                                                    startTime: matched?.startTime || cfg.startTime,
                                                    endTime: matched?.endTime || cfg.endTime,
                                                  },
                                                },
                                              },
                                            },
                                          }));
                                        }}
                                        className="px-2 py-1 border border-slate-300 rounded bg-white text-[11px] font-medium"
                                      >
                                        <option value="">Custom Shift Time</option>
                                        {availableShifts.map((s) => (
                                          <option key={s.id} value={s.id}>
                                            {s.name} ({s.startTime} - {s.endTime})
                                          </option>
                                        ))}
                                      </select>
                                    )}
                                  </div>

                                  {/* Days in this Week */}
                                  <div className="grid grid-cols-7 gap-1">
                                    {WEEK_DAYS.map((day) => {
                                      const on = cfg.days.includes(day);
                                      return (
                                        <button
                                          key={day}
                                          type="button"
                                          onClick={() => {
                                            const nextDays = on
                                              ? cfg.days.filter((d) => d !== day)
                                              : WEEK_DAYS.filter((d) => cfg.days.includes(d) || d === day);
                                            setFormData((prev) => ({
                                              ...prev,
                                              shiftSchedule: {
                                                ...prev.shiftSchedule,
                                                week: {
                                                  ...prev.shiftSchedule.week,
                                                  configs: {
                                                    ...prev.shiftSchedule.week.configs,
                                                    [wk]: { ...cfg, days: nextDays },
                                                  },
                                                },
                                              },
                                            }));
                                          }}
                                          className={`py-1 rounded text-[10px] font-bold border transition cursor-pointer ${
                                            on
                                              ? 'bg-sky-600 text-white border-sky-600'
                                              : 'bg-white text-slate-400 border-slate-200 hover:border-slate-300'
                                          }`}
                                        >
                                          {day}
                                        </button>
                                      );
                                    })}
                                  </div>

                                  {/* Start & End Time for this Week */}
                                  <div className="grid grid-cols-2 gap-2">
                                    <div>
                                      <label className="block text-[9px] font-bold uppercase text-slate-400 mb-0.5">
                                        Start Time
                                      </label>
                                      <TimeSelect
                                        value={cfg.startTime}
                                        onChange={(val) =>
                                          setFormData((prev) => ({
                                            ...prev,
                                            shiftSchedule: {
                                              ...prev.shiftSchedule,
                                              week: {
                                                ...prev.shiftSchedule.week,
                                                configs: {
                                                  ...prev.shiftSchedule.week.configs,
                                                  [wk]: { ...cfg, startTime: val },
                                                },
                                              },
                                            },
                                          }))
                                        }
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[9px] font-bold uppercase text-slate-400 mb-0.5">
                                        End Time
                                      </label>
                                      <TimeSelect
                                        value={cfg.endTime}
                                        onChange={(val) =>
                                          setFormData((prev) => ({
                                            ...prev,
                                            shiftSchedule: {
                                              ...prev.shiftSchedule,
                                              week: {
                                                ...prev.shiftSchedule.week,
                                                configs: {
                                                  ...prev.shiftSchedule.week.configs,
                                                  [wk]: { ...cfg, endTime: val },
                                                },
                                              },
                                            },
                                          }))
                                        }
                                      />
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {formData.shiftType === 'MONTH' && (
                      <div className="p-3 bg-white rounded-lg border border-sky-200 space-y-3">
                        {/* 1. Months Selection */}
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="font-bold text-xs text-slate-800">
                              Select Months ({formData.shiftSchedule.month.months.length} selected)
                            </span>
                            <div className="space-x-2 text-[10px] font-bold">
                              <button
                                type="button"
                                onClick={() =>
                                  setFormData((prev) => ({
                                    ...prev,
                                    shiftSchedule: {
                                      ...prev.shiftSchedule,
                                      month: { ...prev.shiftSchedule.month, months: [...MONTH_NAMES] },
                                    },
                                  }))
                                }
                                className="text-sky-600 hover:text-sky-800 cursor-pointer"
                              >
                                All Months
                              </button>
                              <span className="text-slate-300">·</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setFormData((prev) => ({
                                    ...prev,
                                    shiftSchedule: {
                                      ...prev.shiftSchedule,
                                      month: { ...prev.shiftSchedule.month, months: [] },
                                    },
                                  }))
                                }
                                className="text-slate-500 hover:text-slate-700 cursor-pointer"
                              >
                                Clear
                              </button>
                            </div>
                          </div>
                          <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                            {MONTH_NAMES.map((m) => {
                              const active = formData.shiftSchedule.month.months.includes(m);
                              return (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() =>
                                    setFormData((prev) => {
                                      const curr = prev.shiftSchedule.month.months;
                                      const nextMonths = curr.includes(m)
                                        ? curr.filter((x) => x !== m)
                                        : MONTH_NAMES.filter((x) => curr.includes(x) || x === m);
                                      return {
                                        ...prev,
                                        shiftSchedule: {
                                          ...prev.shiftSchedule,
                                          month: { ...prev.shiftSchedule.month, months: nextMonths },
                                        },
                                      };
                                    })
                                  }
                                  className={`py-1.5 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                                    active
                                      ? 'bg-sky-600 text-white border-sky-600'
                                      : 'bg-slate-50 text-slate-500 border-slate-200 hover:border-slate-300'
                                  }`}
                                >
                                  {m}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* 2. Date Range of Month (1 - 31) */}
                        <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-100">
                          <div>
                            <label className="block font-bold text-[11px] text-slate-700 mb-1">
                              From Date (Day of Month)
                            </label>
                            <select
                              value={formData.shiftSchedule.month.fromDate}
                              onChange={(e) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  shiftSchedule: {
                                    ...prev.shiftSchedule,
                                    month: { ...prev.shiftSchedule.month, fromDate: parseInt(e.target.value, 10) },
                                  },
                                }))
                              }
                              className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white text-xs font-medium"
                            >
                              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                                <option key={d} value={d}>
                                  Day {d}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block font-bold text-[11px] text-slate-700 mb-1">
                              To Date (Day of Month)
                            </label>
                            <select
                              value={formData.shiftSchedule.month.toDate}
                              onChange={(e) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  shiftSchedule: {
                                    ...prev.shiftSchedule,
                                    month: { ...prev.shiftSchedule.month, toDate: parseInt(e.target.value, 10) },
                                  },
                                }))
                              }
                              className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white text-xs font-medium"
                            >
                              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                                <option key={d} value={d}>
                                  Day {d}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* 3. Active Days of Week */}
                        <div className="pt-1 border-t border-slate-100">
                          <label className="block font-bold text-[11px] text-slate-700 mb-1.5">
                            Active Days in Month
                          </label>
                          <div className="grid grid-cols-7 gap-1">
                            {WEEK_DAYS.map((day) => {
                              const active = formData.shiftSchedule.month.days.includes(day);
                              return (
                                <button
                                  key={day}
                                  type="button"
                                  onClick={() =>
                                    setFormData((prev) => {
                                      const curr = prev.shiftSchedule.month.days;
                                      const nextDays = curr.includes(day)
                                        ? curr.filter((d) => d !== day)
                                        : WEEK_DAYS.filter((d) => curr.includes(d) || d === day);
                                      return {
                                        ...prev,
                                        shiftSchedule: {
                                          ...prev.shiftSchedule,
                                          month: { ...prev.shiftSchedule.month, days: nextDays },
                                        },
                                      };
                                    })
                                  }
                                  className={`py-1.5 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                                    active
                                      ? 'bg-sky-600 text-white border-sky-600'
                                      : 'bg-slate-50 text-slate-500 border-slate-200 hover:border-slate-300'
                                  }`}
                                >
                                  {day}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* 4. Shift Time */}
                        <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-100">
                          <div>
                            <label className="block font-bold text-[11px] text-slate-700 mb-1">
                              Shift Start Time
                            </label>
                            <TimeSelect
                              value={formData.shiftSchedule.month.startTime}
                              onChange={(val) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  shiftSchedule: {
                                    ...prev.shiftSchedule,
                                    month: { ...prev.shiftSchedule.month, startTime: val },
                                  },
                                }))
                              }
                            />
                          </div>
                          <div>
                            <label className="block font-bold text-[11px] text-slate-700 mb-1">
                              Shift End Time
                            </label>
                            <TimeSelect
                              value={formData.shiftSchedule.month.endTime}
                              onChange={(val) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  shiftSchedule: {
                                    ...prev.shiftSchedule,
                                    month: { ...prev.shiftSchedule.month, endTime: val },
                                  },
                                }))
                              }
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex justify-end space-x-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 font-bold rounded-lg hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-sky-600 text-white font-bold rounded-lg hover:bg-sky-700 transition shadow-sm shadow-sky-200 cursor-pointer"
                >
                  {editingShop ? 'Save Changes' : 'Register Shop'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
