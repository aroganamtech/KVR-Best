import React, { useState, useEffect } from 'react';
import api from '../services/api';
import {
  Briefcase,
  MapPin,
  Clock,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Navigation,
  FileText,
  Plus,
  X,
} from 'lucide-react';

export const Marketing: React.FC = () => {
  const [visits, setVisits] = useState<any[]>([]);
  const [executives, setExecutives] = useState<any[]>([]);
  const [shops, setShops] = useState<any[]>([]);
  const [selectedVisit, setSelectedVisit] = useState<any>(null);
  const [showModal, setShowModal] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const [formData, setFormData] = useState({
    employeeId: '',
    shopId: '',
    scheduledDate: new Date().toISOString().split('T')[0],
    scheduledStartTime: '10:00',
    scheduledEndTime: '11:00',
    visitOrder: 1,
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [visitRes, execRes, shopRes] = await Promise.all([
        api.get('/marketing/visits'),
        api.get('/employees?type=MARKETING_EXECUTIVE'),
        api.get('/shops'),
      ]);

      if (visitRes.data.success) setVisits(visitRes.data.visits);
      if (execRes.data.success) {
        setExecutives(execRes.data.employees);
        if (execRes.data.employees.length > 0) {
          setFormData((prev) => ({ ...prev, employeeId: execRes.data.employees[0].id.toString() }));
        }
      }
      if (shopRes.data.success) {
        setShops(shopRes.data.shops);
        if (shopRes.data.shops.length > 0) {
          setFormData((prev) => ({ ...prev, shopId: shopRes.data.shops[0].id.toString() }));
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/marketing/visits', formData);
      setShowModal(false);
      fetchData();
    } catch (error: any) {
      alert(error.response?.data?.message || 'Failed to schedule field visit');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Marketing Executive Field Visits</h1>
          <p className="text-sm text-slate-500">
            Multi-shop daily routing, GPS check-ins, travel buffer monitoring, and visit stock remarks.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center space-x-2 px-4 py-2 bg-sky-600 text-white text-xs font-bold rounded-lg hover:bg-sky-700 shadow-sm shadow-sky-200 transition"
        >
          <Plus className="w-4 h-4" />
          <span>Schedule Shop Visit</span>
        </button>
      </div>

      {/* Visits Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="p-3.5">Executive</th>
                <th className="p-3.5">Target Shop</th>
                <th className="p-3.5">Scheduled Slot</th>
                <th className="p-3.5">GPS Arrival</th>
                <th className="p-3.5">Status & Delay</th>
                <th className="p-3.5">Field Remarks & Competitor Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visits.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    No field visits scheduled.
                  </td>
                </tr>
              ) : (
                visits.map((v) => {
                  const remark = v.remarks[0];
                  return (
                    <tr key={v.id} className="hover:bg-slate-50 transition">
                      <td className="p-3.5">
                        <div className="flex items-center space-x-2.5">
                          <div className="w-7 h-7 rounded-full bg-purple-100 text-purple-800 font-bold flex items-center justify-center text-xs">
                            {v.employee?.fullName.charAt(0)}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900">{v.employee?.fullName}</p>
                            <p className="text-[11px] text-slate-400">{v.employee?.employeeCode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5">
                        <p className="font-bold text-slate-800">{v.shop?.name}</p>
                        <p className="text-[11px] text-slate-400 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-sky-600" />
                          {v.shop?.address}
                        </p>
                      </td>
                      <td className="p-3.5">
                        <span className="font-semibold text-slate-700">
                          {v.scheduledStartTime} - {v.scheduledEndTime}
                        </span>
                        <p className="text-[10px] text-slate-400">
                          {new Date(v.scheduledDate).toLocaleDateString()} · Slot #{v.visitOrder}
                        </p>
                      </td>
                      <td className="p-3.5">
                        {v.checkInTime ? (
                          <div>
                            <p className="font-bold text-emerald-800">
                              {new Date(v.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                            <span className="text-[10px] text-slate-400">Verified at Geofence</span>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Not Checked In</span>
                        )}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            v.status === 'COMPLETED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : v.status === 'IN_PROGRESS'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {v.status}
                        </span>
                        {v.isDelayed && (
                          <p className="text-[10px] text-rose-600 font-bold flex items-center gap-1 mt-1">
                            <AlertTriangle className="w-3 h-3 text-rose-600" />
                            {v.delayMinutes}m Arrival Delay
                          </p>
                        )}
                      </td>
                      <td className="p-3.5 max-w-sm">
                        {remark ? (
                          <div className="space-y-1">
                            <p className="font-medium text-slate-800 text-[11px]">{remark.remarks}</p>
                            {remark.stockIssues && (
                              <p className="text-[10px] text-amber-700 bg-amber-50 p-1 rounded">
                                <span className="font-bold">Stock:</span> {remark.stockIssues}
                              </p>
                            )}
                            {remark.competitorNotes && (
                              <p className="text-[10px] text-blue-700 bg-blue-50 p-1 rounded">
                                <span className="font-bold">Competitor:</span> {remark.competitorNotes}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Awaiting visit remarks</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Schedule Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 text-xs">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-800">Schedule Field Visit</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateVisit} className="p-6 space-y-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Marketing Executive</label>
                <select
                  value={formData.employeeId}
                  onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500 font-semibold"
                >
                  {executives.map((exec) => (
                    <option key={exec.id} value={exec.id}>
                      {exec.fullName} ({exec.employeeCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Destination Shop</label>
                <select
                  value={formData.shopId}
                  onChange={(e) => setFormData({ ...formData, shopId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500 font-semibold"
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
                  <label className="block font-bold text-slate-700 mb-1">Visit Date</label>
                  <input
                    type="date"
                    required
                    value={formData.scheduledDate}
                    onChange={(e) => setFormData({ ...formData, scheduledDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Routing Order</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={formData.visitOrder}
                    onChange={(e) => setFormData({ ...formData, visitOrder: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Start Time</label>
                  <input
                    type="time"
                    required
                    value={formData.scheduledStartTime}
                    onChange={(e) => setFormData({ ...formData, scheduledStartTime: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">End Time</label>
                  <input
                    type="time"
                    required
                    value={formData.scheduledEndTime}
                    onChange={(e) => setFormData({ ...formData, scheduledEndTime: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 font-bold rounded-lg hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-sky-600 text-white font-bold rounded-lg hover:bg-sky-700 transition shadow-sm shadow-sky-200"
                >
                  Schedule Visit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
