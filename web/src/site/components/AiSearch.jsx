import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, Sparkles, User, Phone, Mail } from 'lucide-react';
import { askAssistant, SUGGESTIONS } from '../lib/assistant';
import { SITE } from '../data/site';

const WELCOME = {
  role: 'assistant',
  answer: 'Hi! Ask me about KVR Best’s services, industries served, where we operate, clients, certifications or how to get in touch. I answer only from verified information published on this website.',
};

export default function AiSearch() {
  const [msgs, setMsgs] = useState([WELCOME]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef(null);
  const started = useRef(false);

  useEffect(() => {
    // Scroll only the chat box (never the page) and only after the first question.
    if (started.current && bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [msgs, busy]);

  async function send(text) {
    const q = (text ?? input).trim();
    if (!q || busy) return;
    started.current = true;
    setMsgs((m) => [...m, { role: 'user', answer: q }]);
    setInput('');
    setBusy(true);
    try {
      const [r] = await Promise.all([askAssistant(q), new Promise((res) => setTimeout(res, 500))]);
      setMsgs((m) => [...m, { role: 'assistant', ...r }]);
    } catch {
      setMsgs((m) => [...m, { role: 'assistant', answer: `Sorry, something went wrong. Please contact KVR Best on ${SITE.phone} or ${SITE.email}.`, contact: true }]);
    }
    setBusy(false);
  }

  return (
    <div className="ask">
      <div className="ask__body" ref={bodyRef} aria-live="polite">
        {msgs.map((m, i) =>
          m.role === 'user' ? (
            <div className="ask__row ask__row--user" key={i}>
              <div className="ask__bubble ask__bubble--user">{m.answer}</div>
              <span className="ask__av ask__av--user" aria-hidden="true"><User size={18} /></span>
            </div>
          ) : (
            <div className="ask__row" key={i}>
              <span className="ask__av" aria-hidden="true"><Sparkles size={18} /></span>
              <div className="ask__bubble">
                <p>{m.answer}</p>
                {m.bullets && <ul>{m.bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
                {(m.links || m.contact) && (
                  <div className="ask__actions">
                    {m.links?.map((l) => <Link key={l.to} to={l.to}>{l.label} →</Link>)}
                    {m.contact && <a href={SITE.phoneHref}><Phone size={14} /> {SITE.phone}</a>}
                    {m.contact && <a href={`mailto:${SITE.email}`}><Mail size={14} /> {SITE.email}</a>}
                  </div>
                )}
              </div>
            </div>
          )
        )}
        {busy && (
          <div className="ask__row">
            <span className="ask__av" aria-hidden="true"><Sparkles size={18} /></span>
            <div className="ask__bubble ask__typing" aria-label="Typing"><i /><i /><i /></div>
          </div>
        )}
      </div>

      <div className="ask__suggest" role="group" aria-label="Suggested questions">
        {SUGGESTIONS.map((s) => <button type="button" key={s} onClick={() => send(s)} disabled={busy}>{s}</button>)}
      </div>

      <form className="ask__form" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <label htmlFor="ask-input" className="sr-only">Ask a question about KVR Best</label>
        <input
          id="ask-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question, e.g. Where are your services available?"
          maxLength={300}
          autoComplete="off"
        />
        <button type="submit" className="btn btn--primary" disabled={busy || !input.trim()}><Send size={18} /> <span>Ask</span></button>
      </form>
      <p className="ask__note">Demo search: answers come from verified website information. For anything not covered, please contact the KVR Best team.</p>
    </div>
  );
}
