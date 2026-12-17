// Thin fetch wrapper. All endpoints live under /api.
//  - Local dev: Vite proxies /api to the Node server (no setting needed).
//  - Same-origin production (Node serves the site): no setting needed.
//  - Static hosting (e.g. Firebase) with the server deployed elsewhere (e.g. Cloud Run):
//    set VITE_API_BASE=https://<your-server-url> in client/.env.production before `npm run build`.
const BASE = (import.meta.env.VITE_API_BASE || '').trim().replace(/\/+$/, '');
export const apiUrl = (path) => (/^https?:/i.test(path) ? path : `${BASE}${path}`);

const NO_SERVER = 'We could not reach the server. Please try again in a moment, or email reachus@kvrbest.com.';

async function parse(res) {
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON */
  }
  // A static host answers /api/* with its HTML page (or 404/405) when no server is connected.
  if (data === null && (res.ok || res.status === 404 || res.status === 405)) {
    const err = new Error(NO_SERVER);
    err.status = res.status;
    throw err;
  }
  if (!res.ok || (data && data.ok === false)) {
    const err = new Error((data && data.error) || 'Something went wrong. Please try again.');
    err.status = res.status;
    throw err;
  }
  return data || { ok: true };
}

const send = (url, init) =>
  fetch(apiUrl(url), init).then(parse, () => {
    throw new Error(NO_SERVER); // network failure / blocked by CORS
  });

const json = (method, url, body, token) =>
  send(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });

export const api = {
  contact: (d) => json('POST', '/api/contact', d),
  brochure: (d) => json('POST', '/api/brochure/request', d),
  jobs: () => json('GET', '/api/jobs'),
  apply: (id, formData) => send(`/api/jobs/${id}/apply`, { method: 'POST', body: formData }),
  chat: (messages) => json('POST', '/api/chat', { messages }),
  enquiry: (d) => json('POST', '/api/chat/enquiry', d),
  admin: {
    login: (d) => json('POST', '/api/admin/login', d),
    list: (t) => json('GET', '/api/admin/jobs', null, t),
    create: (t, d) => json('POST', '/api/admin/jobs', d, t),
    update: (t, id, d) => json('PUT', `/api/admin/jobs/${id}`, d, t),
    remove: (t, id) => json('DELETE', `/api/admin/jobs/${id}`, null, t),
  },
};
