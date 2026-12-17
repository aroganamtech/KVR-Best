import { useState } from 'react';
import { Download, CheckCircle2, Lock } from 'lucide-react';
import Seo from '../components/Seo';
import { PAGE_META } from '../data/seo';
import PageHead from '../components/PageHead';
import Reveal from '../components/Reveal';
import { isEmail, isPhone } from '../lib/useSubmit';

// Frontend-only: the brochure is a static file served with the site (client/public/assets).
const BROCHURE_URL = `${import.meta.env.BASE_URL}assets/KVR-BEST-Company-Brochure.pdf`;

// Defined at module level so React keeps the same <input> between keystrokes
// (a component declared inside Brochure() is re-created on every render and loses focus after each character).
function Field({ id, label, value, onChange, error, type = 'text', auto }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label} <span>*</span></label>
      <input id={id} type={type} className="input" value={value} onChange={onChange} autoComplete={auto} aria-invalid={!!error} />
      {error && <span className="err">{error}</span>}
    </div>
  );
}

export default function Brochure() {
  const empty = { name: '', email: '', mobile: '', company: '' };
  const [v, setV] = useState(empty);
  const [errs, setErrs] = useState({});
  const [url, setUrl] = useState('');
  const [done, setDone] = useState(false);
  const set = (k) => (e) => setV((p) => ({ ...p, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    const er = {};
    if (!v.name.trim()) er.name = 'Please enter your name.';
    if (!isEmail(v.email)) er.email = 'Enter a valid email address.';
    if (!isPhone(v.mobile)) er.mobile = 'Enter a valid mobile number.';
    if (!v.company.trim()) er.company = 'Please enter your company name.';
    setErrs(er);
    if (Object.keys(er).length) return;
    setUrl(BROCHURE_URL);
    setDone(true);
    const a = document.createElement('a'); // starts the download without leaving the page
    a.href = BROCHURE_URL;
    a.download = 'KVR-BEST-Company-Brochure.pdf';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  return (
    <>
      <Seo {...PAGE_META['/brochure']} />
      <PageHead title="Download our brochure" crumb="Brochure Download" intro="Share a few details and download the KVR Best company brochure to learn more about our integrated facility management services." />
      <section className="section">
        <div className="container brochure-grid">
          <Reveal>
            <div className="book" aria-hidden="true">
              <div><small>Company brochure</small><h3 style={{ marginTop: 14 }}>KVR BEST<br />The IFMS Company</h3></div>
              <p>Integrated facility management since 2003.</p>
            </div>
          </Reveal>
          <Reveal delay={120} className="form-card">
            {done ? (
              <div className="success" role="status">
                <div className="ring"><CheckCircle2 size={36} /></div>
                <h3>Thank you — your download is starting</h3>
                <p className="hint" style={{ fontSize: 16 }}>If it doesn’t begin automatically, use the button below.</p>
                <a className="btn btn--primary" href={url}><Download size={18} /> Download brochure</a>
              </div>
            ) : (
              <form className="form form--2" onSubmit={submit} noValidate>
                <div className="field--full"><h2 style={{ fontSize: 28 }}>Your details</h2><p className="hint" style={{ marginTop: 6 }}><Lock size={13} style={{ display: 'inline', verticalAlign: '-2px' }} /> The brochure is released after you submit the form. Fields marked * are required.</p></div>
                <Field id="br-name" label="Full name" value={v.name} onChange={set('name')} error={errs.name} auto="name" />
                <Field id="br-company" label="Company name" value={v.company} onChange={set('company')} error={errs.company} auto="organization" />
                <Field id="br-email" label="Email address" value={v.email} onChange={set('email')} error={errs.email} type="email" auto="email" />
                <Field id="br-mobile" label="Mobile number" value={v.mobile} onChange={set('mobile')} error={errs.mobile} type="tel" auto="tel" />
                <div className="field--full">
                  <button className="btn btn--primary"><Download size={18} /> Submit & download</button>
                </div>
              </form>
            )}
          </Reveal>
        </div>
      </section>
    </>
  );
}
