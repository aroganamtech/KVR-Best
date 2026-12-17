import { useCallback, useEffect, useState } from 'react';
import { Lock, Plus, LogOut, AlertCircle, Briefcase } from 'lucide-react';
import Seo from '../components/Seo';
import { firebaseReady } from '../lib/firebase';
import { fetchApplications, downloadCv, deleteApplication } from '../lib/applications';
import {
  QUALIFICATIONS, JOB_TYPES, qualificationLabel, isExpired, formatDate, todayStr,
  fetchAllJobs, saveJob, setPublished, deleteJob, watchAuth, adminSignIn, adminSignOut, friendlyError,
} from '../lib/jobsDb';

export default function Admin() {
  const [user, setUser] = useState(undefined); // undefined = checking, null = signed out
  useEffect(() => {
    if (!firebaseReady) return undefined;
    let off = () => {};
    watchAuth(setUser).then((u) => { off = u; });
    return () => off();
  }, []);

  return (
    <section className="section" style={{ minHeight: '70vh' }}>
      <Seo title="Admin" path="/admin" description="Careers administration" noindex />
      <div className="container" style={{ maxWidth: 920 }}>
        {!firebaseReady ? <NotConfigured /> : user === undefined ? <p className="hint">Loading…</p> : user ? <Dashboard user={user} /> : <Login />}
      </div>
    </section>
  );
}

function NotConfigured() {
  return (
    <div className="form-card form" style={{ maxWidth: 560, margin: '0 auto' }}>
      <div className="icon-tile" style={{ margin: 0 }}><AlertCircle size={24} /></div>
      <h1 style={{ fontSize: 28 }}>Firebase is not connected yet</h1>
      <p className="hint">Add the <b>VITE_FIREBASE_*</b> values to <code>client/.env</code> and rebuild. Until then the Careers page shows the built-in sample openings.</p>
    </div>
  );
}

function Login() {
  const [v, setV] = useState({ username: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr('');
    try { await adminSignIn(v.username, v.password); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }
  return (
    <form className="form-card form" style={{ maxWidth: 440, margin: '0 auto' }} onSubmit={submit}>
      <div className="icon-tile" style={{ margin: 0 }}><Lock size={24} /></div>
      <div><h1 style={{ fontSize: 30 }}>Administrator sign-in</h1><p className="hint" style={{ marginTop: 6 }}>Manage the job openings shown on the Careers page.</p></div>
      <div className="field"><label htmlFor="ad-u">Username</label><input id="ad-u" type="text" className="input" autoComplete="username" autoCapitalize="none" spellCheck={false} value={v.username} onChange={(e) => setV({ ...v, username: e.target.value })} /></div>
      <div className="field"><label htmlFor="ad-p">Password</label><input id="ad-p" type="password" className="input" autoComplete="current-password" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} /></div>
      {err && <div className="alert alert--err" role="alert"><AlertCircle size={18} /> {err}</div>}
      <button className="btn btn--dark" disabled={busy || !v.username || !v.password}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  );
}

function Dashboard({ user }) {
  const [jobs, setJobs] = useState(null);
  const [err, setErr] = useState('');
  const [editing, setEditing] = useState(null); // job object, {} for new, null for none
  const [confirmId, setConfirmId] = useState('');
  const [tab, setTab] = useState('jobs');

  const load = useCallback(() => fetchAllJobs().then(setJobs).catch((e) => { setJobs([]); setErr(friendlyError(e)); }), []);
  useEffect(() => { load(); }, [load]);
  const act = (fn) => async () => { setErr(''); try { await fn(); await load(); } catch (e) { setErr(friendlyError(e)); } };

  return (
    <>
      <div className="admin-bar">
        <div><span className="eyebrow">Careers admin</span><h1 style={{ fontSize: 34 }}>{tab === 'jobs' ? 'Job openings' : 'Applications'}</h1><p className="hint" style={{ margin: 0 }}>Signed in as {user.username}</p></div>
        <div style={{ display: 'flex', gap: 10 }}>
          {tab === 'jobs' && <button className="btn btn--primary btn--sm" onClick={() => setEditing({})}><Plus size={16} /> Add opening</button>}
          <button className="btn btn--outline btn--sm" onClick={() => adminSignOut()}><LogOut size={16} /> Sign out</button>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }} role="tablist">
        <button role="tab" aria-selected={tab === 'jobs'} className={`btn btn--sm ${tab === 'jobs' ? 'btn--dark' : 'btn--outline'}`} onClick={() => setTab('jobs')}>Job openings</button>
        <button role="tab" aria-selected={tab === 'apps'} className={`btn btn--sm ${tab === 'apps' ? 'btn--dark' : 'btn--outline'}`} onClick={() => setTab('apps')}>Applications</button>
      </div>
      {tab === 'apps' ? <Applications /> : (
        <>
      {err && <div className="alert alert--err" role="alert" style={{ marginBottom: 16 }}><AlertCircle size={18} /> {err}</div>}
      {jobs === null && <p className="hint">Loading…</p>}
      {jobs && jobs.length === 0 && !err && <div className="empty"><div className="icon-tile" style={{ margin: '0 auto 14px' }}><Briefcase size={24} /></div><h3>No openings yet</h3><p className="hint">Click “Add opening” to post your first job.</p></div>}
      {(jobs || []).map((j) => {
        const expired = isExpired(j);
        return (
          <div className="job-row" key={j.id}>
            <div>
              <h3>{j.title}
                {expired ? <span className="pill pill--off">Expired</span> : <span className={`pill ${j.published ? 'pill--on' : 'pill--off'}`}>{j.published ? 'Published' : 'Unpublished'}</span>}
              </h3>
              <p>{[j.role, qualificationLabel(j.qualification) && `Qualification: ${qualificationLabel(j.qualification)}`, j.expiryDate && `Last date: ${formatDate(j.expiryDate)}`].filter(Boolean).join(' · ') || j.description}</p>
            </div>
            <div className="job-row__actions">
              <button className="btn btn--outline btn--sm" onClick={() => setEditing(j)}>Edit</button>
              {j.published
                ? <button className="btn btn--outline btn--sm" onClick={act(() => setPublished(j.id, false))}>Unpublish</button>
                : <button className="btn btn--ok btn--sm" onClick={act(() => setPublished(j.id, true))}>Publish</button>}
              {confirmId === j.id ? (
                <>
                  <button className="btn btn--danger btn--sm" onClick={act(async () => { await deleteJob(j.id); setConfirmId(''); })}>Confirm remove</button>
                  <button className="btn btn--outline btn--sm" onClick={() => setConfirmId('')}>Cancel</button>
                </>
              ) : <button className="btn btn--danger btn--sm" onClick={() => setConfirmId(j.id)}>Remove</button>}
            </div>
          </div>
        );
      })}
        </>
      )}
      {editing && <Editor job={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </>
  );
}

function Editor({ job, onClose, onSaved }) {
  const isNew = !job.id;
  const [v, setV] = useState({
    title: job.title || '', role: job.role || job.department || '', qualification: job.qualification || '', expiryDate: job.expiryDate || '',
    location: job.location || '', type: job.type || '', experience: job.experience || '', description: job.description || '',
    responsibilities: job.responsibilities || '', published: isNew ? true : !!job.published,
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });

  async function save(e) {
    e.preventDefault();
    if (!v.title.trim() || !v.description.trim()) return setErr('Job title and description are required.');
    setBusy(true); setErr('');
    try { await saveJob(job.id, v); onSaved(); } catch (x) { setErr(friendlyError(x)); } finally { setBusy(false); }
  }

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal form" role="dialog" aria-modal="true" aria-labelledby="ed-title" onSubmit={save}>
        <h2 id="ed-title">{isNew ? 'Add opening' : 'Edit opening'}</h2>
        <div className="field"><label htmlFor="ed-t">Job title <span>*</span></label><input id="ed-t" className="input" value={v.title} maxLength={120} onChange={set('title')} /></div>
        <div className="form form--2" style={{ gap: 14 }}>
          <div className="field"><label htmlFor="ed-role">Role</label><input id="ed-role" className="input" value={v.role} maxLength={100} placeholder="e.g. Technical / Operations" onChange={set('role')} /></div>
          <div className="field"><label htmlFor="ed-q">Qualification</label>
            <select id="ed-q" className="select" value={v.qualification} onChange={set('qualification')}>{QUALIFICATIONS.map((q) => <option key={q.value} value={q.value}>{q.label}</option>)}</select></div>
          <div className="field"><label htmlFor="ed-exp">Job expiry date</label><input id="ed-exp" type="date" className="input" min={todayStr()} value={v.expiryDate} onChange={set('expiryDate')} /><small className="hint">Hidden from the website after this date. Leave blank for no expiry.</small></div>
          <div className="field"><label htmlFor="ed-type">Employment type</label>
            <select id="ed-type" className="select" value={v.type} onChange={set('type')}><option value="">Not specified</option>{JOB_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
          <div className="field"><label htmlFor="ed-loc">Location</label><input id="ed-loc" className="input" value={v.location} maxLength={100} onChange={set('location')} /></div>
          <div className="field"><label htmlFor="ed-ex">Experience</label><input id="ed-ex" className="input" value={v.experience} maxLength={60} placeholder="e.g. 1–3 years" onChange={set('experience')} /></div>
        </div>
        <div className="field"><label htmlFor="ed-d">Job description <span>*</span> <small style={{ fontWeight: 500, color: 'var(--muted)' }}>(## heading · - bullet · 1. numbered)</small></label><textarea id="ed-d" className="textarea" style={{ minHeight: 130 }} value={v.description} maxLength={6000} onChange={set('description')} /></div>
        <div className="field"><label htmlFor="ed-r">Responsibilities <small style={{ fontWeight: 500, color: 'var(--muted)' }}>(one per line)</small></label><textarea id="ed-r" className="textarea" style={{ minHeight: 110 }} value={v.responsibilities} maxLength={4000} onChange={set('responsibilities')} /></div>
        <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontWeight: 600 }}><input type="checkbox" checked={v.published} onChange={(e) => setV({ ...v, published: e.target.checked })} /> Published on the Careers page</label>
        {err && <div className="alert alert--err" role="alert"><AlertCircle size={18} /> {err}</div>}
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn--dark" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
          <button type="button" className="btn btn--outline" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

function Applications() {
  const [apps, setApps] = useState(null);
  const [err, setErr] = useState('');
  const [confirmId, setConfirmId] = useState('');
  const load = useCallback(() => fetchApplications().then(setApps).catch((e) => { setApps([]); setErr(friendlyError(e)); }), []);
  useEffect(() => { load(); }, [load]);
  const act = (fn) => async () => { setErr(''); try { await fn(); await load(); } catch (e) { setErr(friendlyError(e)); } };
  const when = (ms) => (ms ? new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
  return (
    <>
      {err && <div className="alert alert--err" role="alert" style={{ marginBottom: 16 }}><AlertCircle size={18} /> {err}</div>}
      {apps === null && <p className="hint">Loading…</p>}
      {apps && apps.length === 0 && !err && <div className="empty"><div className="icon-tile" style={{ margin: '0 auto 14px' }}><Briefcase size={24} /></div><h3>No applications yet</h3><p className="hint">Applications submitted from the Careers page appear here.</p></div>}
      {(apps || []).map((a) => (
        <div className="job-row" key={a.id}>
          <div>
            <h3>{a.name}<span className="pill pill--on">{a.jobTitle}</span></h3>
            <p style={{ display: 'block' }}>{a.email} · {a.phone} · {when(a.createdMs)}</p>
            {a.note && <p>{a.note}</p>}
          </div>
          <div className="job-row__actions">
            {a.hasCv ? <button className="btn btn--outline btn--sm" onClick={act(() => downloadCv(a.id))}>Download CV</button> : <span className="hint">CV sent by e-mail</span>}
            {confirmId === a.id ? (
              <>
                <button className="btn btn--danger btn--sm" onClick={act(async () => { await deleteApplication(a.id); setConfirmId(''); })}>Confirm remove</button>
                <button className="btn btn--outline btn--sm" onClick={() => setConfirmId('')}>Cancel</button>
              </>
            ) : <button className="btn btn--danger btn--sm" onClick={() => setConfirmId(a.id)}>Remove</button>}
          </div>
        </div>
      ))}
    </>
  );
}
