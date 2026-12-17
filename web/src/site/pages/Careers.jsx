import { useEffect, useRef, useState } from 'react';
import { Briefcase, X, Upload, FileText, CheckCircle2, AlertCircle, Mail, Phone, Send, MapPin, Clock, Layers, GraduationCap, UserCheck, BookOpen, CalendarClock } from 'lucide-react';
import Seo from '../components/Seo';
import { PAGE_META } from '../data/seo';
import PageHead from '../components/PageHead';
import Reveal from '../components/Reveal';
import SmartImg from '../components/SmartImg';
import JobDescription, { jobSummary } from '../components/JobDescription';
import { isEmail, isPhone } from '../lib/useSubmit';
import { SITE, IMAGES } from '../data/site';
import { FALLBACK_JOBS } from '../data/jobs';
import { firebaseReady } from '../lib/firebase';
import { submitApplication, MAX_CV_BYTES, MAX_CV_LABEL } from '../lib/applications';
import { fetchPublicJobs, qualificationLabel, formatDate, asBullets } from '../lib/jobsDb';

const OK_EXT = ['pdf', 'doc', 'docx'];

export default function Careers() {
  // Jobs come from Firebase Firestore (managed at /admin). Without Firebase config the demo jobs are shown.
  const [jobs, setJobs] = useState(firebaseReady ? null : FALLBACK_JOBS);
  useEffect(() => {
    if (!firebaseReady) return;
    const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 12000));
    Promise.race([fetchPublicJobs(), timeout]).then(setJobs).catch(() => setJobs([]));
  }, []);
  const [applying, setApplying] = useState(null);
  const [viewing, setViewing] = useState(null);

  return (
    <>
      <Seo {...PAGE_META['/careers']} />
      <PageHead title="Careers" intro="Join a growing team of 5,500+ professionals delivering facility services across India. We are always looking for capable, committed people." />

      <section className="section">
        <div className="container">
          <Reveal className="split split--center career-intro">
            <div>
              <span className="eyebrow">Why KVR Best</span>
              <h2 className="h2">Grow your career with a team that keeps businesses running</h2>
              <p className="lead">If you share the drive for excellence that KVR Best – The IFMS Company stands for, explore the openings below and apply with your CV.</p>
            </div>
            <SmartImg className="photo" src={IMAGES.career} alt="Colleagues reviewing documents together" width="505" height="322" loading="lazy" fallback={<div className="photo photo--fallback" aria-hidden="true" />} />
          </Reveal>
          <Reveal className="section-head section-head--row">
            <div>
              <span className="eyebrow">Come work with us</span>
              <h2 className="h2" style={{ marginBottom: 0 }}>Current openings</h2>
            </div>
            {jobs && jobs.length > 0 && <span className="tag tag--teal" style={{ margin: 0 }}>{jobs.length} open role{jobs.length > 1 ? 's' : ''}</span>}
          </Reveal>

          {jobs === null && <p className="hint">Loading current openings…</p>}

          {jobs && jobs.length === 0 && (
            <div className="empty">
              <div className="icon-tile" style={{ margin: '0 auto 16px' }}><Briefcase size={26} /></div>
              <h3>No openings are published right now</h3>
              <p className="hint" style={{ fontSize: 16 }}>Share your profile at <a href={`mailto:${SITE.careerEmail}`} style={{ color: 'var(--teal)', fontWeight: 700 }}>{SITE.careerEmail}</a> and we’ll keep it on file.</p>
            </div>
          )}

          <div className="jobs">
            {(jobs || []).map((j, i) => (
              <Reveal key={j.id} delay={(i % 2) * 80} className="card card--hover job">
                <div className="job__head">
                  <div className="icon-tile" style={{ margin: 0 }}><Briefcase size={24} /></div>
                  <JobMeta job={j} />
                </div>
                <h3>{j.title}</h3>
                <p className="job__desc">{jobSummary(j.description)}</p>
                <div className="job__foot">
                  <button className="btn btn--outline btn--sm" onClick={() => setViewing(j)}>View Details</button>
                  <button className="btn btn--dark btn--sm" onClick={() => setApplying(j)}>Apply Now</button>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal className="card" style={{ marginTop: 40, background: 'var(--amber-soft)', borderColor: '#f3d9ab' }}>
            <h3>Recruitment queries?</h3>
            <p style={{ color: '#6b4a12', marginBottom: 14 }}>Have a question about career opportunities at KVR BEST? Send us your queries, share your resume, or contact us to learn more about joining our team.</p>
            <p style={{ margin: '0 0 16px' }}><a href={`mailto:${SITE.email}`} className="btn btn--primary" style={{ display: 'inline-flex', gap: 10, alignItems: 'center' }}><Mail size={18} /> {SITE.email}</a></p>
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', fontWeight: 700 }}>
              <a href={SITE.phoneHref} style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><Phone size={18} /> {SITE.phone} <small style={{ fontWeight: 500 }}>(Mon–Sat)</small></a>
            </div>
          </Reveal>
        </div>
      </section>

      {viewing && <JobModal job={viewing} onClose={() => setViewing(null)} onApply={() => { setApplying(viewing); setViewing(null); }} />}
      {applying && <ApplyModal job={applying} onClose={() => setApplying(null)} />}
    </>
  );
}

function JobMeta({ job }) {
  const items = [[Layers, job.role || job.department], [MapPin, job.location], [Clock, job.type], [GraduationCap, job.experience],
    [BookOpen, qualificationLabel(job.qualification) && `Qualification: ${qualificationLabel(job.qualification)}`],
    [CalendarClock, job.expiryDate && `Apply by ${formatDate(job.expiryDate)}`]].filter(([, v]) => v);
  if (!items.length) return null;
  return <ul className="job__meta">{items.map(([I, v]) => <li key={v}><I size={14} /> {v}</li>)}</ul>;
}

function JobModal({ job, onClose, onApply }) {
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal modal--wide" role="dialog" aria-modal="true" aria-labelledby="jd-title">
        <button className="modal__close" onClick={onClose} aria-label="Close"><X size={20} /></button>
        <span className="eyebrow">Job description</span>
        <h2 id="jd-title">{job.title}</h2>
        <JobMeta job={job} />
        {job.reportsTo && <p className="job__reports"><UserCheck size={16} /> Reporting to: <b>{job.reportsTo}</b></p>}
        <JobDescription text={job.description} />
        {job.responsibilities && <><h3 className="jd__h" style={{ marginTop: 18 }}>Responsibilities</h3><JobDescription text={asBullets(job.responsibilities)} /></>}
        <div className="modal__foot">
          <button className="btn btn--dark" onClick={onApply}>Apply for this role</button>
          <button className="btn btn--outline" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

function ApplyModal({ job, onClose }) {
  const [v, setV] = useState({ name: '', email: '', phone: '', note: '' });
  const [file, setFile] = useState(null);
  const [errs, setErrs] = useState({});
  const [status, setStatus] = useState('idle');
  const firstRef = useRef(null);
  const hp = useRef(null);
  const [submitErr, setSubmitErr] = useState('');
  const set = (k) => (e) => setV((p) => ({ ...p, [k]: e.target.value }));

  useEffect(() => {
    firstRef.current?.focus();
    const esc = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [onClose]);

  function pick(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    const ext = f.name.split('.').pop().toLowerCase();
    if (!OK_EXT.includes(ext)) { setErrs((p) => ({ ...p, cv: 'Please upload a PDF, DOC or DOCX file.' })); setFile(null); return; }
    if (f.size > MAX_CV_BYTES) { setErrs((p) => ({ ...p, cv: `File is too large — maximum ${MAX_CV_LABEL}.` })); setFile(null); return; }
    setErrs((p) => ({ ...p, cv: '' }));
    setFile(f);
  }

  async function submit(e) {
    e.preventDefault();
    const er = {};
    if (!v.name.trim()) er.name = 'Please enter your name.';
    if (!isEmail(v.email)) er.email = 'Enter a valid email address.';
    if (!isPhone(v.phone)) er.phone = 'Enter a valid phone number.';
    if (!file) er.cv = errs.cv || 'Please attach your CV.';
    setErrs(er);
    if (Object.keys(er).length) return;
    if (hp.current?.value) return; // spam trap
    if (!firebaseReady) { setStatus('done'); return; } // no Firebase configured: demo behaviour
    setStatus('sending'); setSubmitErr('');
    try { await submitApplication(job, v, file); setStatus('done'); }
    catch (x) { setStatus('idle'); setSubmitErr(x.message || 'Something went wrong. Please try again.'); }
  }

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="apply-title">
        <button className="modal__close" onClick={onClose} aria-label="Close"><X size={20} /></button>
        {status === 'done' ? (
          <div className="success" role="status">
            <div className="ring"><CheckCircle2 size={36} /></div>
            <h3>Application submitted</h3>
            <p className="hint" style={{ fontSize: 16 }}>Thank you, {v.name.split(' ')[0]}. Your application for <b>{job.title}</b> has been received.</p>
            <button className="btn btn--dark" onClick={onClose}>Done</button>
          </div>
        ) : (
          <>
            <h2 id="apply-title">Apply: {job.title}</h2>
            <p className="sub">Enter your contact details and attach your CV.</p>
            <form className="form" onSubmit={submit} noValidate>
              <div className="field">
                <label htmlFor="ap-name">Full Name <span>*</span></label>
                <input id="ap-name" ref={firstRef} className="input" value={v.name} onChange={set('name')} autoComplete="name" aria-invalid={!!errs.name} />
                {errs.name && <span className="err">{errs.name}</span>}
              </div>
              <div className="form form--2" style={{ gap: 18 }}>
                <div className="field">
                  <label htmlFor="ap-email">Email <span>*</span></label>
                  <input id="ap-email" type="email" className="input" value={v.email} onChange={set('email')} autoComplete="email" aria-invalid={!!errs.email} />
                  {errs.email && <span className="err">{errs.email}</span>}
                </div>
                <div className="field">
                  <label htmlFor="ap-phone">Phone Number <span>*</span></label>
                  <input id="ap-phone" type="tel" className="input" value={v.phone} onChange={set('phone')} autoComplete="tel" aria-invalid={!!errs.phone} />
                  {errs.phone && <span className="err">{errs.phone}</span>}
                </div>
              </div>
              <div className="field">
                <label htmlFor="ap-cv">Resume Upload <span>*</span></label>
                <label className="file" htmlFor="ap-cv" style={{ position: 'relative' }}>
                  <input id="ap-cv" type="file" accept=".pdf,.doc,.docx" onChange={pick} />
                  {file ? <FileText size={26} color="var(--teal)" /> : <Upload size={26} color="var(--teal)" />}
                  <span><b>{file ? file.name : 'Choose a file to upload'}</b><small>{file ? `${(file.size / 1024).toFixed(0)} KB` : `PDF, DOC or DOCX · up to ${MAX_CV_LABEL}`}</small></span>
                </label>
                {errs.cv && <span className="err">{errs.cv}</span>}
              </div>
              <div className="field">
                <label htmlFor="ap-note">Note to recruiter <small style={{ fontWeight: 500, color: 'var(--muted)' }}>(optional)</small></label>
                <textarea id="ap-note" className="textarea" style={{ minHeight: 80 }} value={v.note} onChange={set('note')} maxLength={1500} />
              </div>
              <input ref={hp} type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: '-9999px', height: 0, width: 0, opacity: 0 }} />
              {submitErr && <div className="alert alert--err" role="alert"><AlertCircle size={18} /> {submitErr}</div>}
              <button className="btn btn--dark" disabled={status === 'sending'}><Send size={16} /> {status === 'sending' ? 'Submitting…' : 'Submit Application'}</button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
