import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Briefcase } from 'lucide-react';
import { PageHeader, WebsiteGate } from '../../components/website/WebsiteGate';
import { fetchApplications, downloadCv, deleteApplication } from '../../../site/lib/applications';
import { friendlyError } from '../../../site/lib/jobsDb';

const btn = 'px-3 py-1.5 rounded-lg text-xs font-bold border transition';

const List: React.FC = () => {
  const [apps, setApps] = useState<any[] | null>(null);
  const [err, setErr] = useState('');
  const [confirmId, setConfirmId] = useState('');
  const load = useCallback(
    () => fetchApplications().then(setApps).catch((e: any) => { setApps([]); setErr(friendlyError(e)); }),
    []
  );
  useEffect(() => { load(); }, [load]);
  const act = (fn: () => Promise<any>) => async () => {
    setErr('');
    try { await fn(); await load(); } catch (e: any) { setErr(friendlyError(e)); }
  };
  const when = (ms: number) =>
    ms ? new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

  return (
    <>
      {err && <div role="alert" className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg flex items-center gap-2"><AlertCircle className="w-4 h-4" /> {err}</div>}
      {apps === null && <p className="text-sm text-slate-500">Loading…</p>}
      {apps && apps.length === 0 && !err && (
        <div className="text-center bg-white border border-dashed border-slate-300 rounded-2xl p-10">
          <Briefcase className="w-8 h-8 mx-auto text-slate-400 mb-2" />
          <h3 className="font-bold text-slate-800">No applications yet</h3>
          <p className="text-sm text-slate-500">Applications submitted from the Careers page appear here.</p>
        </div>
      )}
      <div className="space-y-3">
        {(apps || []).map((a) => (
          <div key={a.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-bold text-slate-800 flex items-center gap-2 flex-wrap">
                {a.name}
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">{a.jobTitle}</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">{a.email} · {a.phone} · {when(a.createdMs)}</p>
              {a.note && <p className="text-sm text-slate-600 mt-1">{a.note}</p>}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {a.hasCv ? (
                <button className={`${btn} border-slate-300 text-slate-700 hover:bg-slate-50`} onClick={act(() => downloadCv(a.id))}>Download CV</button>
              ) : (
                <span className="text-xs text-slate-500">CV sent by e-mail</span>
              )}
              {confirmId === a.id ? (
                <>
                  <button className={`${btn} border-red-600 bg-red-600 text-white hover:bg-red-700`} onClick={act(async () => { await deleteApplication(a.id); setConfirmId(''); })}>Confirm remove</button>
                  <button className={`${btn} border-slate-300 text-slate-700 hover:bg-slate-50`} onClick={() => setConfirmId('')}>Cancel</button>
                </>
              ) : (
                <button className={`${btn} border-red-300 text-red-600 hover:bg-red-50`} onClick={() => setConfirmId(a.id)}>Remove</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </>
  );
};

export const WebsiteApplications: React.FC = () => (
  <div className="p-4 sm:p-6">
    <PageHeader title="Applications" subtitle="Applications submitted from the Careers page." />
    <WebsiteGate>{() => <List />}</WebsiteGate>
  </div>
);
