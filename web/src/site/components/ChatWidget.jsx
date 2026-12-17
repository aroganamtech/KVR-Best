import { useEffect, useRef, useState } from 'react';
import { X, Send } from 'lucide-react';
import BotIcon from './BotIcon';
import { answerFromKB, GREETING } from '../data/kb';

// Chat is powered by the KVR Best n8n workflow (webhook). The popup design is unchanged.
// Override the address with VITE_CHAT_WEBHOOK_URL in client/.env.production if needed.
const WEBHOOK_URL =
  (import.meta.env.VITE_CHAT_WEBHOOK_URL || '').trim() ||
  'https://aroganam2026.app.n8n.cloud/webhook/kvrbest-chat';

const HELLO = 'Hello! I can answer questions about KVR Best’s services, clients, certifications and careers — or pass your requirement to our team. What would you like to know?';
const HANDOVER = "I don't have approved information on that, so I'd rather not guess. Please call +91 96667 77043 or email reachus@kvrbest.com and our team will help you directly.";

// Used only when the chat server cannot be reached.
function offlineReply(text) {
  const t = text.trim();
  if (GREETING.test(t) && t.split(/\s+/).length <= 4) return HELLO;
  return answerFromKB(t) || HANDOVER;
}

// A per-browser id so the workflow can follow one visitor's conversation. Not a phone number.
function getVisitorId() {
  try {
    let id = localStorage.getItem('kvrbest_chat_id');
    if (!id) {
      id = 'web_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem('kvrbest_chat_id', id);
    }
    return id;
  } catch {
    return 'web_' + Date.now().toString(36);
  }
}

const clean = (t) => String(t == null ? '' : t).replace(/\*\*/g, '');

// Turns the workflow's answer into { text, options }.
function parseAnswer(data) {
  if (data && data.list && Array.isArray(data.list.sections)) {
    const rows = data.list.sections.flatMap((s) => s.rows || []);
    return { text: clean(data.list.body || data.text), options: rows };
  }
  if (data && Array.isArray(data.buttons) && data.buttons.length) {
    const first = String(data.text || '').split(/\n\s*\n\s*1\)/)[0];
    return { text: clean(first), options: data.buttons };
  }
  const options = Array.isArray(data && data.options) ? data.options : Array.isArray(data && data.rows) ? data.rows : null;
  return { text: clean((data && (data.text || data.reply || data.message)) || "Sorry, I didn't catch that."), options };
}

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState([]); // { role: 'user' | 'assistant', content, options? }
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef(null);
  const visitorId = useRef(getVisitorId());
  const started = useRef(false);

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [msgs, busy, open]);

  useEffect(() => {
    if (open && !started.current) {
      started.current = true;
      send('Hi', { silent: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function send(text, { silent = false, interactiveId = '', label } = {}) {
    const t = String(text || '').trim();
    if (!t || busy) return;
    if (!silent) setMsgs((m) => [...m, { role: 'user', content: label || t }]);
    setInput('');
    setBusy(true);
    try {
      const res = await fetch(WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: visitorId.current, message: t, name: 'Website Visitor', interactiveId }),
      });
      if (!res.ok) throw new Error('bad response');
      const data = await res.json();
      const a = parseAnswer(data);
      setMsgs((m) => [...m, { role: 'assistant', content: a.text, options: a.options }]);
    } catch {
      setMsgs((m) => [...m, { role: 'assistant', content: offlineReply(t) }]);
    }
    setBusy(false);
  }

  function pick(opt) {
    if (busy) return;
    const label = opt.title || opt.label || opt.text || String(opt);
    send(label, { interactiveId: opt.id || opt.value || '' });
  }

  return (
    <>
      {open && (
        <section className="chat" role="dialog" aria-label="KVR Best assistant">
          <div className="chat__head">
            <span className="av"><BotIcon size={30} /></span>
            <div><b>KVR Best assistant</b><small>Answers from approved company information</small></div>
            <button onClick={() => setOpen(false)} aria-label="Close chat"><X size={20} /></button>
          </div>
          <div className="chat__body" ref={bodyRef} aria-live="polite">
            {msgs.map((m, i) => (
              <div key={i}>
                <div className={`msg ${m.role === 'user' ? 'msg--user' : 'msg--bot'}`} style={{ whiteSpace: 'pre-wrap' }}>{m.content}</div>
                {m.options && m.options.length > 0 && i === msgs.length - 1 && !busy && (
                  <div className="quick">
                    {m.options.map((o, j) => (
                      <button key={j} onClick={() => pick(o)}>{o.title || o.label || o.text || String(o)}</button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {busy && <div className="msg msg--bot"><span className="typing" aria-label="Typing"><i /><i /><i /></span></div>}
          </div>
          <form className="chat__foot" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <input className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type your message…" aria-label="Your message" maxLength={500} />
            <button className="chat__send" disabled={busy || !input.trim()} aria-label="Send"><Send size={18} /></button>
          </form>
        </section>
      )}
      <button className="chat-fab" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close assistant' : 'Open assistant'} aria-expanded={open}>
        {open ? <X size={26} /> : <BotIcon size={44} />}
        {!open && <span className="dot" />}
      </button>
    </>
  );
}
