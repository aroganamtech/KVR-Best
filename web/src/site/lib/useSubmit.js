import { useRef, useState } from 'react';

// Shared form plumbing: loading / error / success state plus the anti-spam fill-time stamp.
export function useSubmit() {
  const started = useRef(Date.now());
  const [state, setState] = useState({ status: 'idle', error: '' });
  const elapsed = () => Date.now() - started.current;

  async function run(fn) {
    setState({ status: 'loading', error: '' });
    try {
      const out = await fn();
      setState({ status: 'done', error: '' });
      return out;
    } catch (e) {
      setState({ status: 'idle', error: e.message || 'Something went wrong.' });
      return null;
    }
  }
  const reset = () => {
    started.current = Date.now();
    setState({ status: 'idle', error: '' });
  };
  return { ...state, run, elapsed, reset, setError: (error) => setState({ status: 'idle', error }) };
}

export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
export const isPhone = (v) => /^\+?[\d][\d\s\-()]{7,17}$/.test(v);
