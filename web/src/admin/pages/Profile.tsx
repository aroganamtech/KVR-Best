import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Trash2,
  Mail,
  Phone,
  Shield,
  MapPin,
  AtSign,
  User as UserIcon,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { ChangePasswordCard } from '../components/settings/ChangePasswordCard';

/** Resize an uploaded image file to max 512x512 JPEG data URI for fast storage & loading. */
function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxDim = 512;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas not supported'));
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const Profile: React.FC = () => {
  const { user, updateUser, refreshUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [alert, setAlert] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    refreshUser();
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setAlert({ type: 'error', text: 'Please select a valid image file (JPG, PNG, or WebP).' });
      return;
    }

    setUploading(true);
    setAlert(null);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      const res = await api.put('/auth/profile-photo', { avatarUrl: dataUrl });
      if (res.data?.success) {
        updateUser({ avatarUrl: res.data.avatarUrl });
        setAlert({ type: 'success', text: 'Profile photo updated successfully!' });
      } else {
        setAlert({ type: 'error', text: res.data?.message || 'Failed to update profile photo.' });
      }
    } catch (err: any) {
      setAlert({
        type: 'error',
        text: err?.response?.data?.message || err?.message || 'Could not upload profile photo.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!window.confirm('Remove your profile photo?')) return;
    setUploading(true);
    setAlert(null);
    try {
      const res = await api.put('/auth/profile-photo', { avatarUrl: null });
      if (res.data?.success) {
        updateUser({ avatarUrl: null });
        setAlert({ type: 'success', text: 'Profile photo removed.' });
      }
    } catch (err: any) {
      setAlert({
        type: 'error',
        text: err?.response?.data?.message || 'Could not remove profile photo.',
      });
    } finally {
      setUploading(false);
    }
  };

  const locationText = [user?.district, user?.state, user?.country].filter(Boolean).join(', ');
  const hasPhoto = Boolean(user?.avatarUrl);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-black text-slate-900">My Profile</h1>
        <p className="text-sm text-slate-500">
          View your administrator account details, update your profile photo, and manage security credentials.
        </p>
      </div>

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

      {/* Hero Profile Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Clean Gradient Header Bar — Everything Vertically Centered */}
        <div className="bg-gradient-to-r from-[#1b357f] via-[#2445a0] to-[#00acd2] px-6 py-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center space-x-4 min-w-0">
            <div className="relative shrink-0">
              <div className="w-20 h-20 rounded-full bg-white p-1 shadow-md flex items-center justify-center overflow-hidden">
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-blue-50 text-[#1b357f] font-black text-2xl flex items-center justify-center">
                    {(user?.name || 'A').charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                title="Upload profile photo"
                className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#1b357f] hover:bg-[#142963] text-white border-2 border-white shadow-sm flex items-center justify-center transition cursor-pointer disabled:opacity-60"
              >
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <div className="min-w-0">
              <h2 className="text-xl font-black text-white truncate">{user?.name || 'Administrator'}</h2>
              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20 text-white border border-white/30 backdrop-blur-xs">
                  {user?.roleDisplayName || user?.role}
                </span>
                {user?.username && (
                  <span className="text-xs font-mono text-blue-100">@{user.username}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center space-x-1.5 px-3.5 py-2 bg-white text-[#1b357f] hover:bg-blue-50 text-xs font-bold rounded-lg shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{hasPhoto ? 'Change Photo' : 'Add Photo'}</span>
            </button>
            {hasPhoto && (
              <button
                type="button"
                disabled={uploading}
                onClick={handleRemovePhoto}
                className="flex items-center space-x-1.5 px-3 py-2 bg-white/15 border border-white/30 text-white hover:bg-rose-500/90 hover:border-rose-400 text-xs font-bold rounded-lg transition cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            )}
          </div>
        </div>

        {/* Account Info Grid */}
        <div className="p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start space-x-3">
              <div className="w-8 h-8 rounded-lg bg-blue-100 text-[#1b357f] flex items-center justify-center shrink-0">
                <UserIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Full Name</p>
                <p className="font-bold text-slate-800 truncate mt-0.5">{user?.name || '—'}</p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start space-x-3">
              <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                <Mail className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Email Address</p>
                <p className="font-bold text-slate-800 truncate mt-0.5">{user?.email || '—'}</p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start space-x-3">
              <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                <AtSign className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">System Username</p>
                <p className="font-bold font-mono text-slate-800 truncate mt-0.5">{user?.username || '—'}</p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start space-x-3">
              <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                <Shield className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Access Role</p>
                <p className="font-bold text-slate-800 truncate mt-0.5">{user?.roleDisplayName || user?.role}</p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start space-x-3">
              <div className="w-8 h-8 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                <Phone className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Phone Number</p>
                <p className="font-bold text-slate-800 truncate mt-0.5">{user?.phone || 'Not set'}</p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start space-x-3">
              <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Location</p>
                <p className="font-bold text-slate-800 truncate mt-0.5">{locationText || 'Headquarters'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Password Security Card */}
      <ChangePasswordCard />
    </div>
  );
};
