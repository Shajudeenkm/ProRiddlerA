// client/src/hooks/useTimer.js
//
// Countdown timer that fires onExpire when it hits 0.
//
// v10 fix:
//   • onExpire stored in a ref → timer doesn't restart when callback identity changes
//   • Only `remaining` + `isRunning` in deps → no spurious resets from parent re-renders
//   • reset(newSeconds) — call only when intentional (initial mount, manual restart)

import { useEffect, useState, useRef } from 'react';

export function useTimer(initialSeconds, onExpire) {
  const [remaining, setRemaining] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(true);
  const expiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);

  // Keep the latest onExpire callback without retriggering the timer effect
  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    if (!isRunning) return;

    if (remaining <= 0) {
      if (!expiredRef.current && onExpireRef.current) {
        expiredRef.current = true;
        onExpireRef.current();
      }
      return;
    }

    const id = setInterval(() => {
      setRemaining((r) => Math.max(0, r - 1));
    }, 1000);

    return () => clearInterval(id);
  // IMPORTANT: do NOT include onExpire here — uses ref instead
  }, [remaining, isRunning]);

  const pause  = () => setIsRunning(false);
  const resume = () => setIsRunning(true);
  const reset  = (newSeconds) => {
    expiredRef.current = false;
    setRemaining(newSeconds);
    setIsRunning(true);
  };

  const minutes = Math.floor(remaining / 60).toString().padStart(2, '0');
  const seconds = (remaining % 60).toString().padStart(2, '0');
  const display = `${minutes}:${seconds}`;

  return { remaining, display, isRunning, pause, resume, reset };
}