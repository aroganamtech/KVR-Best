import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, FileText, CheckCircle2, Clock, ExternalLink } from 'lucide-react';
import { PageHeader, WebsiteGate } from '../../components/website/WebsiteGate';
import { fetchAllJobs, isExpired, friendlyError } from '../../../site/lib/jobsDb';
import { fetchApplications } from '../../../site/lib/applications';

const Stat: React.FC<{ label: string; value: number | string; icon: any; to: string }> = ({ label, value, icon: Icon, to }) => (
  <Link to={to} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-md hover:border-[#1b357f]/30 transition block">
    <div className="flex items-center justify-between">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</p>
      <Icon className="w-5 h-5 text-[#1b357f]" />
    </div>
    <p className="text-3xl font-extrabold text-slate-800 mt-2">{value}</p>
  </Link>
);

const Overview: React.FC = () => {
  const [jobs, setJobs] = useState<any[] | null>(null);
  const [apps, setApps] = useState<any[] | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    fetchAllJobs().then(setJobs).catch((e: any) => { setJobs([]); setErr(friendlyError(e)); });
    fetchApplications().then(setApps).catch((e: any) => { setApps([]); setErr(friendlyError(e)); });
  }, []);

  const live = (jobs || []).filter((j) => j.published && !isExpired(j)).length;
  const expired = (jobs || []).filter((j) => isExpired(j)).length;
  const loading = jobs === null || apps === null;

  return (
    <>
      {err && <div role="alert" className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">{err}</div>}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Stat label="Job openings" value={loading ? '…' : (jobs || []).length} icon={Briefcase} to="/website-edit/jobs" />
        <Stat label="Live on website" value={loading ? '…' : live} icon={CheckCircle2} to="/website-edit/jobs" />
        <Stat label="Expired" value={loading ? '…' : expired} icon={Clock} to="/website-edit/jobs" />
        <Stat label="Applications" value={loading ? '…' : (apps || []).length} icon={FileText} to="/website-edit/applications" />
      </div>
      <div className="mt-6 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm text-sm text-slate-600">
        <p className="font-bold text-slate-800 mb-1">What you can manage here</p>
        <p>
          Job openings and applications shown on the Careers page of the KVR BEST website. Changes are made only when you save them, and they
          update the live Careers page through the website's existing content store.
        </p>
        <a href="https://kvrbest.com/careers" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 mt-3 text-[#1b357f] font-semibold hover:underline">
          View Careers page <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </>
  );
};

export const WebsiteDashboard: React.FC = () => (
  <div className="p-4 sm:p-6">
    <PageHeader title="Website Dashboard" subtitle="Overview of the content managed on the KVR BEST website." />
    <WebsiteGate>{() => <Overview />}</WebsiteGate>
  </div>
);
