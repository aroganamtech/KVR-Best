// Job openings stored in Firebase Firestore (collection "jobs").
import { getDb, getAuthKit } from './firebase';

export const QUALIFICATIONS = [
  { value: '', label: 'Not required' },
  { value: '10th', label: '10th Pass' },
  { value: '12th', label: '12th Pass' },
  { value: 'UG', label: 'UG (Graduate)' },
  { value: 'PG', label: 'PG (Post Graduate)' },
];
export const qualificationLabel = (v) => (QUALIFICATIONS.find((q) => q.value === v) || {}).label || '';
export const JOB_TYPES = ['Full-Time', 'Part-Time', 'Contract', 'Internship'];

// Local calendar date as YYYY-MM-DD (expiry is the last day the job is shown).
export const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const isExpired = (j) => !!j.expiryDate && j.expiryDate < todayStr();
export const formatDate = (s) => {
  if (!s) return '';
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};
// One responsibility per line -> bullet list understood by <JobDescription />.
export const asBullets = (t = '') =>
  t.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => (/^([-*•]|\d+[.)])\s/.test(l) ? l : `- ${l}`)).join('\n');

const toJob = (d) => {
  const x = d.data();
  return { id: d.id, ...x, createdMs: x.createdAt && x.createdAt.toMillis ? x.createdAt.toMillis() : 0 };
};

// Public Careers page: published jobs that have not expired, newest first.
export async function fetchPublicJobs() {
  const { db, fs } = await getDb();
  const snap = await fs.getDocs(fs.query(fs.collection(db, 'jobs'), fs.where('published', '==', true)));
  return snap.docs.map(toJob).filter((j) => !isExpired(j)).sort((a, b) => b.createdMs - a.createdMs);
}

// ---------------- Admin (requires sign-in; enforced by Firestore rules) ----------------
export async function fetchAllJobs() {
  const { db, fs } = await getDb();
  const snap = await fs.getDocs(fs.collection(db, 'jobs'));
  return snap.docs.map(toJob).sort((a, b) => b.createdMs - a.createdMs);
}

export async function saveJob(id, data) {
  const { db, fs } = await getDb();
  const clean = {
    title: data.title.trim(), role: (data.role || '').trim(), description: data.description.trim(),
    responsibilities: (data.responsibilities || '').trim(), qualification: data.qualification || '',
    expiryDate: data.expiryDate || '', location: (data.location || '').trim(), type: data.type || '',
    experience: (data.experience || '').trim(), published: !!data.published, updatedAt: fs.serverTimestamp(),
  };
  if (id) { await fs.updateDoc(fs.doc(db, 'jobs', id), clean); return id; }
  const ref = await fs.addDoc(fs.collection(db, 'jobs'), { ...clean, createdAt: fs.serverTimestamp() });
  return ref.id;
}
export async function setPublished(id, published) {
  const { db, fs } = await getDb();
  await fs.updateDoc(fs.doc(db, 'jobs', id), { published, updatedAt: fs.serverTimestamp() });
}
export async function deleteJob(id) {
  const { db, fs } = await getDb();
  await fs.deleteDoc(fs.doc(db, 'jobs', id));
}

export async function watchAuth(cb) {
  const { auth, au } = await getAuthKit();
  return au.onAuthStateChanged(auth, (u) => cb(u ? { email: u.email, username: (u.email || '').split('@')[0] } : null));
}
// The admin signs in with a plain username (e.g. "kvrbestadmin"); Firebase Authentication stores it
// as <username>@kvrbest.com behind the scenes, so no real email address is ever typed or needed.
export const ADMIN_DOMAIN = 'kvrbest.com';
export const adminEmail = (username) => { const u = username.trim().toLowerCase(); return u.includes('@') ? u : `${u}@${ADMIN_DOMAIN}`; };

export async function adminSignIn(username, password) {
  const { auth, au } = await getAuthKit();
  try { await au.signInWithEmailAndPassword(auth, adminEmail(username), password); } catch (e) {
    const bad = ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'];
    throw new Error(bad.includes(e.code) ? 'Incorrect username or password.' : e.code === 'auth/too-many-requests' ? 'Too many attempts. Please wait a few minutes and try again.' : 'Could not sign in. Please try again.');
  }
}
export async function adminSignOut() {
  const { auth, au } = await getAuthKit();
  await au.signOut(auth);
}
export const friendlyError = (e) => (e && e.code === 'permission-denied' ? 'This account is not allowed to manage jobs.' : (e && e.message) || 'Something went wrong. Please try again.');
