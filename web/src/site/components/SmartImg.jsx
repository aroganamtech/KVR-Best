import { useState } from 'react';

// <img> that shows a fallback node if the file is missing or fails to load.
export default function SmartImg({ fallback = null, onError, ...props }) {
  const [failed, setFailed] = useState(false);
  if (failed) return fallback;
  return <img {...props} onError={(e) => { setFailed(true); onError?.(e); }} />;
}
