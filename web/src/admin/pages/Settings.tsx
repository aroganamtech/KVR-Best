import React, { useState, useEffect, useMemo } from 'react';
import api from '../services/api';
import {
  Save,
  Radio,
  ShieldCheck,
  Clock,
  Palette,
  RotateCcw,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';

interface SettingsForm {
  GEOFENCE_DEFAULT_RADIUS: string;
  ALLOW_MOCK_LOCATION: string; // 'false' = mock locations blocked (strict), 'true' = allowed
  MAX_GPS_ACCURACY_THRESHOLD: string;
  TRAVEL_BUFFER_MINUTES: string;
}

const DEFAULT_SETTINGS: SettingsForm = {
  GEOFENCE_DEFAULT_RADIUS: '100',
  ALLOW_MOCK_LOCATION: 'false',
  MAX_GPS_ACCURACY_THRESHOLD: '30',
  TRAVEL_BUFFER_MINUTES: '15',
};

export const Settings: React.FC = () => {
  const [form, setForm] = useState<SettingsForm>(DEFAULT_SETTINGS);
  const [savedForm, setSavedForm] = useState<SettingsForm>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [alert, setAlert] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const mapRowsToForm = (rows: any[]): SettingsForm => {
    const get = (k: keyof SettingsForm) => {
      const hit = rows.find((s) => s.key === k);
      return hit && hit.value !== undefined && hit.value !== null && String(hit.value).trim() !== ''
        ? String(hit.value)
        : DEFAULT_SETTINGS[k];
    };
    return {
      GEOFENCE_DEFAULT_RADIUS: get('GEOFENCE_DEFAULT_RADIUS'),
      ALLOW_MOCK_LOCATION: get('ALLOW_MOCK_LOCATION') === 'true' ? 'true' : 'false',
      MAX_GPS_ACCURACY_THRESHOLD: get('MAX_GPS_ACCURACY_THRESHOLD'),
      TRAVEL_BUFFER_MINUTES: get('TRAVEL_BUFFER_MINUTES'),
    };
  };

  const fetchSettings = async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/settings');
      if (res.data.success) {
        const loaded = mapRowsToForm(res.data.settings || []);
        setForm(loaded);
        setSavedForm(loaded);
      }
    } catch (e: any) {
      setAlert({
        type: 'error',
        text: e?.response?.data?.message || 'Failed to load system settings.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const hasChanges = useMemo(
    () =>
      form.GEOFENCE_DEFAULT_RADIUS !== savedForm.GEOFENCE_DEFAULT_RADIUS ||
      form.ALLOW_MOCK_LOCATION !== savedForm.ALLOW_MOCK_LOCATION ||
      form.MAX_GPS_ACCURACY_THRESHOLD !== savedForm.MAX_GPS_ACCURACY_THRESHOLD ||
      form.TRAVEL_BUFFER_MINUTES !== savedForm.TRAVEL_BUFFER_MINUTES,
    [form, savedForm]
  );

  const persistSettings = async (target: SettingsForm, successLabel: string) => {
    const radius = Number(target.GEOFENCE_DEFAULT_RADIUS);
    const accuracy = Number(target.MAX_GPS_ACCURACY_THRESHOLD);
    const buffer = Number(target.TRAVEL_BUFFER_MINUTES);

    if (!Number.isFinite(radius) || radius < 10 || radius > 5000) {
      setAlert({ type: 'error', text: 'Default Shop Geofence Radius must be between 10 and 5000 meters.' });
      return;
    }
    if (!Number.isFinite(accuracy) || accuracy < 5 || accuracy > 500) {
      setAlert({ type: 'error', text: 'Maximum GPS Accuracy Threshold must be between 5 and 500 meters.' });
      return;
    }
    if (!Number.isFinite(buffer) || buffer < 0 || buffer > 240) {
      setAlert({ type: 'error', text: 'Grace Travel Buffer must be between 0 and 240 minutes.' });
      return;
    }

    setIsSaving(true);
    setAlert(null);
    try {
      const res = await api.put('/settings/bulk', { settings: target });
      if (res.data.success) {
        const updated = mapRowsToForm(res.data.settings || []);
        setForm(updated);
        setSavedForm(updated);
        setAlert({ type: 'success', text: successLabel });
      }
    } catch (e: any) {
      // Fallback to sequential POST if hosted backend hasn't restarted yet
      try {
        for (const [key, value] of Object.entries(target)) {
          await api.post('/settings', { key, value });
        }
        setForm(target);
        setSavedForm(target);
        setAlert({ type: 'success', text: successLabel });
      } catch (err: any) {
        setAlert({
          type: 'error',
          text: err?.response?.data?.message || e?.response?.data?.message || 'Failed to save settings.',
        });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = () => persistSettings(form, 'System & geofence settings saved successfully!');

  const handleResetDefaults = () => {
    if (!window.confirm('Reset GPS geofence and travel buffer settings to recommended defaults?')) return;
    persistSettings(DEFAULT_SETTINGS, 'Settings restored to system defaults.');
  };

  const blockMockEnabled = form.ALLOW_MOCK_LOCATION === 'false';

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">System & Geofence Settings</h1>
          <p className="text-sm text-slate-500">
            Configure organization-wide GPS parameters, mock-location security, and field visit travel buffers.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={handleResetDefaults}
            disabled={isLoading || isSaving}
            className="flex items-center space-x-1.5 px-3 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 transition shadow-xs cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isLoading || isSaving || !hasChanges}
            className={`flex items-center space-x-2 px-4 py-2 text-xs font-bold rounded-lg shadow-xs transition cursor-pointer disabled:opacity-50 ${
              hasChanges
                ? 'bg-[#1b357f] hover:bg-[#142963] text-white'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>{hasChanges ? 'Save Settings' : 'Saved'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Status Banner */}
      {alert && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-semibold ${
            alert.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center space-x-2">
            {alert.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{alert.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setAlert(null)}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="space-y-4 text-xs">
        {isLoading ? (
          <div className="bg-white p-10 rounded-xl border border-slate-200 flex flex-col items-center justify-center text-slate-500 space-y-2">
            <Loader2 className="w-5 h-5 animate-spin text-[#1b357f]" />
            <span className="text-xs font-medium">Loading system settings…</span>
          </div>
        ) : (
          <>
            {/* GPS Geofence Rules */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                  <Radio className="w-4 h-4 text-sky-600" />
                  GPS Geofence Engine Parameters
                </h3>
                {hasChanges && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                    Unsaved changes
                  </span>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-b border-slate-100">
                  <div>
                    <p className="font-bold text-slate-700">Default Shop Geofence Radius (meters)</p>
                    <p className="text-[11px] text-slate-400">
                      Default perimeter applied to newly registered shops (recommended: 80 – 150m)
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="number"
                      min={10}
                      max={5000}
                      value={form.GEOFENCE_DEFAULT_RADIUS}
                      onChange={(e) => setForm({ ...form, GEOFENCE_DEFAULT_RADIUS: e.target.value })}
                      className="w-24 px-3 py-1.5 border border-slate-300 rounded-lg text-right font-bold text-sky-700 outline-none focus:ring-2 focus:ring-[#1b357f]"
                    />
                    <span className="text-[11px] font-semibold text-slate-400">m</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-b border-slate-100">
                  <div>
                    <p className="font-bold text-slate-700 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Prevent Mock Locations / Fake GPS Apps</span>
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Enforce strict hardware GPS signal validation on mobile devices
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        ALLOW_MOCK_LOCATION: blockMockEnabled ? 'true' : 'false',
                      })
                    }
                    className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-lg font-bold text-xs border transition cursor-pointer ${
                      blockMockEnabled
                        ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                        : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        blockMockEnabled ? 'bg-white' : 'bg-slate-400'
                      }`}
                    />
                    <span>{blockMockEnabled ? 'Enabled (Fake GPS Blocked)' : 'Disabled (Mock Allowed)'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <div>
                    <p className="font-bold text-slate-700">Maximum GPS Accuracy Threshold (meters)</p>
                    <p className="text-[11px] text-slate-400">
                      Rejects mobile punch if GPS accuracy reading is worse than this threshold
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="number"
                      min={5}
                      max={500}
                      value={form.MAX_GPS_ACCURACY_THRESHOLD}
                      onChange={(e) => setForm({ ...form, MAX_GPS_ACCURACY_THRESHOLD: e.target.value })}
                      className="w-24 px-3 py-1.5 border border-slate-300 rounded-lg text-right font-bold text-sky-700 outline-none focus:ring-2 focus:ring-[#1b357f]"
                    />
                    <span className="text-[11px] font-semibold text-slate-400">m</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Marketing Travel Buffer */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
              <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                <Clock className="w-4 h-4 text-sky-600" />
                Field Visit Travel Monitoring
              </h3>

              <div className="flex flex-wrap items-center justify-between gap-3 py-2">
                <div>
                  <p className="font-bold text-slate-700">Grace Travel Buffer (Minutes)</p>
                  <p className="text-[11px] text-slate-400">
                    Grace period added to scheduled arrival time before alerting supervisor of field delay
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    type="number"
                    min={0}
                    max={240}
                    value={form.TRAVEL_BUFFER_MINUTES}
                    onChange={(e) => setForm({ ...form, TRAVEL_BUFFER_MINUTES: e.target.value })}
                    className="w-24 px-3 py-1.5 border border-slate-300 rounded-lg text-right font-bold text-sky-700 outline-none focus:ring-2 focus:ring-[#1b357f]"
                  />
                  <span className="text-[11px] font-semibold text-slate-400">min</span>
                </div>
              </div>
            </div>

            {/* Brand Identity */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
              <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                <Palette className="w-4 h-4 text-sky-600" />
                Application Visual Identity Theme
              </h3>

              <div className="flex flex-wrap items-center gap-6">
                <div className="flex items-center space-x-2">
                  <span className="w-6 h-6 rounded-full bg-[#1b357f] inline-block border border-slate-300"></span>
                  <span className="font-semibold text-slate-700 text-xs">KVR Cobalt Navy (#1B357F)</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="w-6 h-6 rounded-full bg-[#00acd2] inline-block border border-slate-300"></span>
                  <span className="font-semibold text-slate-700 text-xs">Electric Cyan (#00ACD2)</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="w-6 h-6 rounded-full bg-[#8e978f] inline-block border border-slate-300"></span>
                  <span className="font-semibold text-slate-700 text-xs">IFMS Metallic Grey (#8E978F)</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="w-6 h-6 rounded-full bg-[#10b981] inline-block border border-slate-300"></span>
                  <span className="font-semibold text-slate-700 text-xs">GPS Verified Green (#10B981)</span>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
