import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { Calendar, Users, MapPin, Clock, Plus, ChevronLeft, ChevronRight, X } from 'lucide-react';

export const Schedules: React.FC = () => {
  const [schedules, setSchedules] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [shops, setShops] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [selectedShopId, setSelectedShopId] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const [formData, setFormData] = useState({
    employeeId: '',
    shopId: '',
    shiftId: '',
    date: new Date().toISOString().split('T')[0],
    position: 'Grocery Section',
    notes: '',
  });

  useEffect(() => {
    fetchData();
  }, [selectedShopId]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const shopParam = selectedShopId ? `?shopId=${selectedShopId}` : '';
      const [schedRes, empRes, shopRes, shiftRes] = await Promise.all([
        api.get(`/schedules/weekly${shopParam}`),
        api.get('/employees?status=ACTIVE'),
        api.get('/shops'),
        api.get('/shifts'),
      ]);

      if (schedRes.data.success) setSchedules(schedRes.data.schedules);
      if (empRes.data.success) {
        setEmployees(empRes.data.employees);
        if (empRes.data.employees.length > 0) {
          setFormData((prev) => ({ ...prev, employeeId: empRes.data.employees[0].id.toString() }));
        }
      }
      if (shopRes.data.success) {
        setShops(shopRes.data.shops);
        if (shopRes.data.shops.length > 0 && !selectedShopId) {
          setFormData((prev) => ({ ...prev, shopId: shopRes.data.shops[0].id.toString() }));
        }
      }
      if (shiftRes.data.success) {
        setShifts(shiftRes.data.shifts);
        if (shiftRes.data.shifts.length > 0) {
          setFormData((prev) => ({ ...prev, shiftId: shiftRes.data.shifts[0].id.toString() }));
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/schedules/weekly', formData);
      setShowModal(false);
      fetchData();
    } catch (error: any) {
      alert(error.response?.data?.message || 'Failed to schedule');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Weekly Staff Schedules & Positions</h1>
          <p className="text-sm text-slate-500">
            Allocate employee positions across store sections (Grocery, Electronics, Rice, Housekeeping).
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center space-x-2 px-4 py-2 bg-sky-600 text-white text-xs font-bold rounded-lg hover:bg-sky-700 shadow-sm shadow-sky-200 transition"
        >
          <Plus className="w-4 h-4" />
          <span>Add Schedule Entry</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between text-xs">
        <div className="flex items-center space-x-2">
          <MapPin className="w-4 h-4 text-sky-600" />
          <span className="font-bold text-slate-700">Filter by Shop:</span>
          <select
            value={selectedShopId}
            onChange={(e) => setSelectedShopId(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded-lg outline-none font-semibold"
          >
            <option value="">All Shops</option>
            {shops.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <span className="text-slate-400 font-semibold">{schedules.length} Assigned Shifts</span>
      </div>

      {/* Schedule Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="p-3.5">Date</th>
                <th className="p-3.5">Employee</th>
                <th className="p-3.5">Position / Section</th>
                <th className="p-3.5">Shift Window</th>
                <th className="p-3.5">Shop Location</th>
                <th className="p-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {schedules.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    No weekly schedule entries found.
                  </td>
                </tr>
              ) : (
                schedules.map((sch) => (
                  <tr key={sch.id} className="hover:bg-slate-50 transition">
                    <td className="p-3.5 font-bold text-slate-900">
                      {new Date(sch.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                    </td>
                    <td className="p-3.5">
                      <p className="font-bold text-slate-800">{sch.employee?.fullName}</p>
                      <p className="text-[11px] text-slate-400">{sch.employee?.employeeCode}</p>
                    </td>
                    <td className="p-3.5">
                      <span className="px-2.5 py-1 bg-sky-50 text-sky-800 font-bold rounded-md border border-sky-200">
                        {sch.position}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <span className="font-semibold text-slate-700">
                        {sch.shift?.name} ({sch.shift?.startTime} - {sch.shift?.endTime})
                      </span>
                    </td>
                    <td className="p-3.5 text-slate-600">{sch.shop?.name}</td>
                    <td className="p-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          sch.status === 'SCHEDULED'
                            ? 'bg-blue-100 text-blue-800'
                            : sch.status === 'REPLACED'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {sch.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Schedule Entry Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 text-xs">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-800">Add Schedule Entry</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateSchedule} className="p-6 space-y-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Employee</label>
                <select
                  value={formData.employeeId}
                  onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none font-semibold"
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.fullName} ({e.employeeCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Shop Location</label>
                <select
                  value={formData.shopId}
                  onChange={(e) => setFormData({ ...formData, shopId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none font-semibold"
                >
                  {shops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Shift</label>
                  <select
                    value={formData.shiftId}
                    onChange={(e) => setFormData({ ...formData, shiftId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none font-semibold"
                  >
                    {shifts.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Assigned Position / Section</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Grocery Section, Electronics Floor, Billing Counter"
                  value={formData.position}
                  onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none"
                />
              </div>

              <div className="pt-4 border-t border-slate-100 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-sky-600 text-white rounded-lg font-bold hover:bg-sky-700"
                >
                  Schedule Staff
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
