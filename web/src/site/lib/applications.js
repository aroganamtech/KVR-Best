// Job applications.
//  1. The application (with the CV as a base64 file) is POSTed to the KVR n8n workflow, which e-mails it
//     to KVR with the CV attached. n8n replies 200 {ok:true} = sent, 400 = invalid data, 500 = sending failed.
//  2. After a successful send, a copy is saved in Firebase Firestore (free) so it also appears in the admin
//     panel. The CV copy is stored only when it is small enough for Firestore (up to ~700 KB); larger CVs
//     (up to 5 MB) are delivered by e-mail only.
// n8n only accepts requests from: kvrbest.com, www.kvrbest.com, localhost:5173 and localhost:3000.
import { getDb } from './firebase';
import { SITE } from '../data/site';

const JOB_APPLY_WEBHOOK = (import.meta.env.VITE_JOB_APPLY_WEBHOOK || '').trim() || 'https://aroganam2026.app.n8n.cloud/webhook/kvrbest-job-apply';
export const MAX_CV_BYTES = 5 * 1024 * 1024; // n8n limit (~7,000,000 base64 characters)
export const MAX_CV_LABEL = '5 MB';
const FIRESTORE_CV_BYTES = 700 * 1024;

export const MSG_INVALID = 'Please check your details and CV file.';
export const MSG_FAILED = 'We could not send your application right now. Please try again, or email us at ' + SITE.careerEmail + '.';

const toBase64 = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] || '');
  r.onerror = () => reject(new Error(MSG_INVALID));
  r.readAsDataURL(file);
});

async function sendToN8n(job, v, file, cvBase64) {
  let res;
  try {
    res = await fetch(JOB_APPLY_WEBHOOK, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'job_application', jobId: String(job.id || ''), jobTitle: job.title, name: v.name.trim(), email: v.email.trim(),
        phone: v.phone.trim(), note: (v.note || '').trim(), cvName: file.name, cvType: file.type || 'application/octet-stream',
        cvBase64, submittedAt: new Date().toISOString(), source: SITE.url,
      }),
    });
  } catch { throw new Error(MSG_FAILED); } // network error / blocked origin
  if (res.status === 400) throw new Error(MSG_INVALID);
  if (!res.ok) throw new Error(MSG_FAILED);
  let ok = true;
  try { ok = (await res.json()).ok !== false; } catch { /* empty body is fine */ }
  if (!ok) throw new Error(MSG_FAILED);
}

async function saveCopy(job, v, file, cvBase64) {
  const { db, fs } = await getDb();
  const ref = fs.doc(fs.collection(db, 'applications'));
  const hasCv = file.size <= FIRESTORE_CV_BYTES;
  const batch = fs.writeBatch(db);
  batch.set(ref, {
    jobId: String(job.id || ''), jobTitle: job.title, name: v.name.trim(), email: v.email.trim(), phone: v.phone.trim(),
    note: (v.note || '').trim(), cvName: file.name, hasCv, createdAt: fs.serverTimestamp(),
  });
  if (hasCv) batch.set(fs.doc(db, 'applications', ref.id, 'cv', 'file'), { name: file.name, type: file.type || 'application/octet-stream', data: cvBase64 });
  await batch.commit();
}

export async function submitApplication(job, v, file) {
  const cvBase64 = await toBase64(file);
  await sendToN8n(job, v, file, cvBase64); // throws a friendly message on 400 / 500 / network error
  // The e-mail was sent. The admin copy is a bonus: never make the visitor wait for it for long.
  await Promise.race([saveCopy(job, v, file, cvBase64).catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
}

// ---- admin ----
export async function fetchApplications() {
  const { db, fs } = await getDb();
  const snap = await fs.getDocs(fs.collection(db, 'applications'));
  return snap.docs.map((d) => { const x = d.data(); return { id: d.id, ...x, createdMs: x.createdAt?.toMillis ? x.createdAt.toMillis() : 0 }; })
    .sort((a, b) => b.createdMs - a.createdMs);
}
export async function downloadCv(id) {
  const { db, fs } = await getDb();
  const snap = await fs.getDoc(fs.doc(db, 'applications', id, 'cv', 'file'));
  if (!snap.exists()) throw new Error('CV not found.');
  const { name, type, data } = snap.data();
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export async function deleteApplication(id) {
  const { db, fs } = await getDb();
  try { await fs.deleteDoc(fs.doc(db, 'applications', id, 'cv', 'file')); } catch { /* none stored */ }
  await fs.deleteDoc(fs.doc(db, 'applications', id));
}
