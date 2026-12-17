import React, { useCallback, useEffect, useState } from 'react';
import { Plus, AlertCircle, Briefcase } from 'lucide-react';
import { PageHeader, WebsiteGate } from '../../components/website/WebsiteGate';
import {
  QUALIFICATIONS, JOB_TYPES, qualificationLabel, isExpired, formatDate, todayStr,
  fetchAllJobs, saveJob, setPublished, deleteJob, friendlyError,
} from '../../../site/lib/jobsDb';

const input = 'w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-[#1b357f] outline-none bg-white';
const btn = 'px-3 py-1.5 rounded-lg text-xs font-bold border transition';
const Label: React.FC<{ htmlFor: string; children: React.ReactNode }> = ({ htmlFor, children }) => (
  <label htmlFor={htmlFor} className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">{children}</label>
);

const JobList: React.FC = () => {
  const [jobs, setJobs] = useState<any[] | null>(null);
  const [err, setErr] = useState('');
  const [editing, setEditing] = useState<any>(null); // job object, {} for new, null for none
  const [confirmId, setConfirmId] = useState('');

  const load = useCallback(
    () => fetchAllJobs().then(setJobs).catch((e: any) => { setJobs([]); setErr(friendlyError(e)); }),
    []
  );
  useEffect(() => { load(); }, [load]);
  const act = (fn: () => Promise<any>) => async () => {
    setErr('');
    try { await fn(); await load(); } catch (e: any) { setErr(friendlyError(e)); }
  };

  return (
    <>
      <div className="flex justify-end mb-4">
        <button onClick={() => setEditing({})} className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1b357f] hover:bg-[#152a65] text-white text-sm font-bold rounded-lg transition">
          <Plus className="w-4 h-4" /> Add opening
        </button>
      </div>
      {err && <div role="alert" className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg flex items-center gap-2"><AlertCircle className="w-4 h-4" /> {err}</div>}
      {jobs === null && <p className="text-sm text-slate-500">Loading…</p>}
      {jobs && jobs.length === 0 && !err && (
        <div className="text-center bg-white border border-dashed border-slate-300 rounded-2xl p-10">
          <Briefcase className="w-8 h-8 mx-auto text-slate-400 mb-2" />
          <h3 className="font-bold text-slate-800">No openings yet</h3>
          <p className="text-sm text-slate-500">Click “Add opening” to post your first job.</p>
        </div>
      )}
      <div className="space-y-3">
        {(jobs || []).map((j) => {
          const expired = isExpired(j);
          const meta = [j.role, qualificationLabel(j.qualification) && `Qualification: ${qualificationLabel(j.qualification)}`, j.expiryDate && `Last date: ${formatDate(j.expiryDate)}`]
            .filter(Boolean).join(' · ') || j.description;
          return (
            <div key={j.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-bold text-slate-800 flex items-center gap-2 flex-wrap">
                  {j.title}
                  {expired ? (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">Expired</span>
                  ) : (
                    <span className={`text-[10px] px-2 py-0.5 rounded-full ${j.published ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                      {j.published ? 'Published' : 'Unpublished'}
                    </span>
                  )}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 truncate">{meta}</p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button className={`${btn} border-slate-300 text-slate-700 hover:bg-slate-50`} onClick={() => setEditing(j)}>Edit</button>
                {j.published ? (
                  <button className={`${btn} border-slate-300 text-slate-700 hover:bg-slate-50`} onClick={act(() => setPublished(j.id, false))}>Unpublish</button>
                ) : (
                  <button className={`${btn} border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700`} onClick={act(() => setPublished(j.id, true))}>Publish</button>
                )}
                {confirmId === j.id ? (
                  <>
                    <button className={`${btn} border-red-600 bg-red-600 text-white hover:bg-red-700`} onClick={act(async () => { await deleteJob(j.id); setConfirmId(''); })}>Confirm remove</button>
                    <button className={`${btn} border-slate-300 text-slate-700 hover:bg-slate-50`} onClick={() => setConfirmId('')}>Cancel</button>
                  </>
                ) : (
                  <button className={`${btn} border-red-300 text-red-600 hover:bg-red-50`} onClick={() => setConfirmId(j.id)}>Remove</button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {editing && <Editor job={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </>
  );
};

const Editor: React.FC<{ job: any; onClose: () => void; onSaved: () => void }> = ({ job, onClose, onSaved }) => {
  const isNew = !job.id;
  const [v, setV] = useState<any>({
    title: job.title || '', role: job.role || job.department || '', qualification: job.qualification || '', expiryDate: job.expiryDate || '',
    location: job.location || '', type: job.type || '', experience: job.experience || '', description: job.description || '',
    responsibilities: job.responsibilities || '', published: isNew ? true : !!job.published,
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: React.ChangeEvent<any>) => setV({ ...v, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!v.title.trim() || !v.description.trim()) return setErr('Job title and description are required.');
    setBusy(true);
    setErr('');
    try { await saveJob(job.id, v); onSaved(); } catch (x: any) { setErr(friendlyError(x)); } finally { setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-start justify-center overflow-y-auto p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form onSubmit={save} role="dialog" aria-modal="true" aria-labelledby="ed-title" className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl p-6 my-6 space-y-4">
        <h2 id="ed-title" className="text-xl font-extrabold text-slate-800">{isNew ? 'Add opening' : 'Edit opening'}</h2>
        <div><Label htmlFor="ed-t">Job title *</Label><input id="ed-t" className={input} value={v.title} maxLength={120} onChange={set('title')} /></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><Label htmlFor="ed-role">Role</Label><input id="ed-role" className={input} value={v.role} maxLength={100} placeholder="e.g. Technical / Operations" onChange={set('role')} /></div>
          <div><Label htmlFor="ed-q">Qualification</Label>
            <select id="ed-q" className={input} value={v.qualification} onChange={set('qualification')}>{QUALIFICATIONS.map((q: any) => <option key={q.value} value={q.value}>{q.label}</option>)}</select></div>
          <div><Label htmlFor="ed-exp">Job expiry date</Label><input id="ed-exp" type="date" className={input} min={todayStr()} value={v.expiryDate} onChange={set('expiryDate')} />
            <p className="text-[11px] text-slate-500 mt-1">Hidden from the website after this date. Leave blank for no expiry.</p></div>
          <div><Label htmlFor="ed-type">Employment type</Label>
            <select id="ed-type" className={input} value={v.type} onChange={set('type')}><option value="">Not specified</option>{JOB_TYPES.map((t: string) => <option key={t}>{t}</option>)}</select></div>
          <div><Label htmlFor="ed-loc">Location</Label><input id="ed-loc" className={input} value={v.location} maxLength={100} onChange={set('location')} /></div>
          <div><Label htmlFor="ed-ex">Experience</Label><input id="ed-ex" className={input} value={v.experience} maxLength={60} placeholder="e.g. 1–3 years" onChange={set('experience')} /></div>
        </div>
        <div><Label htmlFor="ed-d">Job description * <span className="normal-case font-medium text-slate-400">(## heading · - bullet · 1. numbered)</span></Label>
          <textarea id="ed-d" className={`${input} min-h-[130px]`} value={v.description} maxLength={6000} onChange={set('description')} /></div>
        <div><Label htmlFor="ed-r">Responsibilities <span className="normal-case font-medium text-slate-400">(one per line)</span></Label>
          <textarea id="ed-r" className={`${input} min-h-[110px]`} value={v.responsibilities} maxLength={4000} onChange={set('responsibilities')} /></div>
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <input type="checkbox" checked={v.published} onChange={(e) => setV({ ...v, published: e.target.checked })} /> Published on the Careers page
        </label>
        {err && <div role="alert" className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg flex items-center gap-2"><AlertCircle className="w-4 h-4" /> {err}</div>}
        <div className="flex gap-2">
          <button disabled={busy} className="px-5 py-2 bg-[#1b357f] hover:bg-[#152a65] disabled:opacity-60 text-white text-sm font-bold rounded-lg">{busy ? 'Saving…' : 'Save'}</button>
          <button type="button" onClick={onClose} className="px-5 py-2 border border-slate-300 text-slate-700 text-sm font-bold rounded-lg hover:bg-slate-50">Cancel</button>
        </div>
      </form>
    </div>
  );
};

export const WebsiteJobs: React.FC = () => (
  <div className="p-4 sm:p-6">
    <PageHeader title="Job Openings" subtitle="Manage the openings shown on the Careers page of the website." />
    <WebsiteGate>{() => <JobList />}</WebsiteGate>
  </div>
);
