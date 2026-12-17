import { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { isEmail, isPhone } from '../lib/useSubmit';
import { DEPARTMENTS } from '../data/site';

// Frontend-only demo: the form is validated in the browser and nothing is sent or stored.
// Backend / e-mail integration will replace the success step in submit() later.
const EMPTY = { department: '', name: '', email: '', phone: '', message: '' };

export default function ContactForm() {
  const [v, setV] = useState(EMPTY);
  const [sent, setSent] = useState(false);
  const [errs, setErrs] = useState({});
  const set = (k) => (e) => setV((p) => ({ ...p, [k]: e.target.value }));

  function submit(e) {
    e.preventDefault();
    const er = {};
    if (!v.name.trim()) er.name = 'Please enter your name.';
    if (!isEmail(v.email)) er.email = 'Enter a valid email address.';
    if (v.phone && !isPhone(v.phone)) er.phone = 'Enter a valid phone number.';
    if (!v.message.trim()) er.message = 'Tell us how we can help.';
    setErrs(er);
    if (Object.keys(er).length) return;
    setSent(true);
    setV(EMPTY);
  }

  if (sent)
    return (
      <div className="success" role="status">
        <div className="ring"><CheckCircle2 size={36} /></div>
        <h3>Thank you for contacting KVR BEST!</h3>
        <p className="hint" style={{ fontSize: 16 }}>Your enquiry has been submitted successfully.</p>
        <button className="btn btn--outline btn--sm" onClick={() => { setSent(false); setErrs({}); }}>Send another message</button>
      </div>
    );

  return (
    <form className="form form--2" onSubmit={submit} noValidate>
      <div className="field field--full">
        <label htmlFor="cf-dept">Who would you like to reach?</label>
        <select id="cf-dept" className="select" value={v.department} onChange={set('department')}>
          <option value="">General Enquiry</option>
          {DEPARTMENTS.filter((d) => d !== 'General Enquiry').map((d) => <option key={d}>{d}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="cf-name">Full name <span>*</span></label>
        <input id="cf-name" className="input" value={v.name} onChange={set('name')} autoComplete="name" aria-invalid={!!errs.name} />
        {errs.name && <span className="err">{errs.name}</span>}
      </div>
      <div className="field">
        <label htmlFor="cf-email">Email <span>*</span></label>
        <input id="cf-email" type="email" className="input" value={v.email} onChange={set('email')} autoComplete="email" aria-invalid={!!errs.email} />
        {errs.email && <span className="err">{errs.email}</span>}
      </div>
      <div className="field field--full">
        <label htmlFor="cf-phone">Phone</label>
        <input id="cf-phone" type="tel" className="input" value={v.phone} onChange={set('phone')} autoComplete="tel" aria-invalid={!!errs.phone} />
        {errs.phone && <span className="err">{errs.phone}</span>}
      </div>
      <div className="field field--full">
        <label htmlFor="cf-msg">How can we help? <span>*</span></label>
        <textarea id="cf-msg" className="textarea" value={v.message} onChange={set('message')} aria-invalid={!!errs.message} />
        {errs.message && <span className="err">{errs.message}</span>}
      </div>
      <div className="field--full">
        <button className="btn btn--dark">
          <Send size={16} /> Submit now
        </button>
      </div>
    </form>
  );
}
