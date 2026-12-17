// Firebase (free Spark plan): Firestore stores job openings, Authentication protects the admin panel.
// The SDK is loaded lazily so it never slows down pages that do not need it.
// Web config for project "kvrbestadminbackend". These are public client identifiers (not secrets);
// access is controlled by Firebase Authentication + Firestore rules. VITE_FIREBASE_* in .env overrides them.
const env = (k, d) => (import.meta.env[k] || d).trim();
const cfg = {
  apiKey: env('VITE_FIREBASE_API_KEY', 'AIzaSyBkPpN9hSSeHmXaF57Dupf4qYeb8hnupl8'),
  authDomain: env('VITE_FIREBASE_AUTH_DOMAIN', 'kvrbestadminbackend.firebaseapp.com'),
  projectId: env('VITE_FIREBASE_PROJECT_ID', 'kvrbestadminbackend'),
  appId: env('VITE_FIREBASE_APP_ID', '1:562549325919:web:3e135c277cfcf14ff1dbea'),
};

export const firebaseReady = !!(cfg.apiKey && cfg.projectId && cfg.appId);

let appPromise;
const getApp = () => {
  if (!appPromise) appPromise = import('firebase/app').then(({ initializeApp }) => initializeApp(cfg));
  return appPromise;
};

export async function getDb() {
  const [app, fs] = await Promise.all([getApp(), import('firebase/firestore')]);
  return { db: fs.getFirestore(app), fs };
}

export async function getAuthKit() {
  const [app, au] = await Promise.all([getApp(), import('firebase/auth')]);
  return { auth: au.getAuth(app), au };
}
