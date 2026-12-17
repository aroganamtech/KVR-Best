import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { Clock, Plus, Edit, Trash2, Moon, Sun, Sunrise, X } from 'lucide-react';

export const Shifts: React.FC = () => {
  const [shifts, setShifts] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingShift, setEditingShift] = useState<any>(null);
  const [formData, setFormData] = useState({
    name: '',
    startTime: '06:00',
    endTime: '14:00',
    isOvernight: false,
    gracePeriodMinutes: 15,
    description: '',
  });

  useEffect(() => {
    fetchShifts();
  }, []);

  const fetchShifts = async () => {
    try {
      const res = await api.get('/shifts');
      if (res.data.success) setShifts(res.data.shifts);
    } catch (e) {
      console.error(e);
    }
  };

  const handleOpenAdd = () => {
    setEditingShift(null);
    setFormData({
      name: '',
      startTime: '06:00',
      endTime: '14:00',
      isOvernight: false,
      gracePeriodMinutes: 15,
      description: '',
    });
    setShowModal(true);
  };

  const handleOpenEdit = (s: any) => {
    setEditingShift(s);
    setFormData({
      name: s.name,
      startTime: s.startTime,
      endTime: s.endTime,
      isOvernight: s.isOvernight,
      gracePeriodMinutes: s.gracePeriodMinutes,
      description: s.description || '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingShift) {
        await api.put(`/shifts/${editingShift.id}`, formData);
      } else {
        await api.post('/shifts', formData);
      }
      setShowModal(false);
      fetchShifts();
    } catch (error: any) {
      alert(error.response?.data?.message || 'Operation failed');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this shift?')) return;
    try {
      await api.delete(`/shifts/${id}`);
      fetchShifts();
    } catch (e) {
      alert('Delete failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Shift Configurations</h1>
          <p className="text-sm text-slate-500">
            Configure working hours, overnight shifts, and late arrival grace period thresholds.
          </p>
        </div>
        <button
          onClick={handleOpenAdd}
          className="flex items-center space-x-2 px-4 py-2 bg-sky-600 text-white text-xs font-bold rounded-lg hover:bg-sky-700 shadow-sm shadow-sky-200 transition"
        >
          <Plus className="w-4 h-4" />
          <span>Add Custom Shift</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {shifts.map((s) => (
          <div key={s.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-400 uppercase">{s.shiftCode}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  s.isOvernight ? 'bg-indigo-100 text-indigo-800' : 'bg-sky-100 text-sky-800'
                }`}
              >
                {s.isOvernight ? 'Overnight Shift' : 'Standard Shift'}
              </span>
            </div>

            <div className="flex items-center space-x-3">
              <div className="p-3 bg-sky-50 rounded-xl text-sky-700">
                {s.isOvernight ? <Moon className="w-6 h-6" /> : <Sun className="w-6 h-6" />}
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-base">{s.name}</h3>
                <p className="text-sm font-black text-sky-700 mt-0.5">
                  {s.startTime} – {s.endTime}
                </p>
              </div>
            </div>

            <p className="text-slate-500 text-[11px] leading-relaxed">{s.description || 'No description'}</p>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-slate-500">
              <span>Grace buffer: <strong className="text-slate-700">{s.gracePeriodMinutes} mins</strong></span>
              <div className="space-x-1">
                <button onClick={() => handleOpenEdit(s)} className="p-1 hover:text-sky-700">
                  <Edit className="w-4 h-4" />
                </button>
                <button onClick={() => handleDelete(s.id)} className="p-1 hover:text-rose-700">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 text-xs">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-800">{editingShift ? 'Edit Shift' : 'Create New Shift'}</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Shift Name</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Morning Shift"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Start Time</label>
                  <input
                    type="time"
                    required
                    value={formData.startTime}
                    onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">End Time</label>
                  <input
                    type="time"
                    required
                    value={formData.endTime}
                    onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Grace Period (Mins)</label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    value={formData.gracePeriodMinutes}
                    onChange={(e) => setFormData({ ...formData, gracePeriodMinutes: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div className="flex items-center pt-5">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.isOvernight}
                      onChange={(e) => setFormData({ ...formData, isOvernight: e.target.checked })}
                      className="w-4 h-4 accent-sky-600 rounded"
                    />
                    <span className="font-bold text-slate-700">Overnight Shift</span>
                  </label>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-sky-500"
                ></textarea>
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
                  Save Shift
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
