"use client";

import * as React from "react";
import FrameLoader from "./frameLoader";

type Ctx = {
  loading: boolean;
  startLoading: () => void;
  stopLoading: () => void;
};

const LoadingContext = React.createContext<Ctx | null>(null);

export function LoadingProvider({ children }: { children: React.ReactNode }) {
  const [count, setCount] = React.useState(0);
  const [visible, setVisible] = React.useState(false);

  // Once locked, the overlay can never show again until a hard refresh
  const [locked, setLocked] = React.useState(false);

  // Track if we ever actually showed the overlay (prevents locking on mount)
  const hasEverShownRef = React.useRef(false);

  const hideTimerRef = React.useRef<number | null>(null);

  const clearHideTimer = React.useCallback(() => {
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const startLoading = React.useCallback(() => {
    if (locked) return;

    clearHideTimer();

    // Only show the overlay the first time ever
    if (!hasEverShownRef.current) {
      hasEverShownRef.current = true;
      setVisible(true);
    }

    setCount((c) => c + 1);
  }, [locked, clearHideTimer]);

  const stopLoading = React.useCallback(() => {
    if (locked) return;
    setCount((c) => Math.max(0, c - 1));
  }, [locked]);

  React.useEffect(() => {
    // If we never showed it, do nothing (no timers, no locks)
    if (!hasEverShownRef.current) return;

    // If active work is happening, keep it visible (until locked)
    if (count > 0) {
      clearHideTimer();
      setVisible(true);
      return;
    }

    // count === 0 AND we had shown it at least once:
    // hold for 1s, then hide and lock forever
    clearHideTimer();
    hideTimerRef.current = window.setTimeout(() => {
      setVisible(false);
      setLocked(true);
      hideTimerRef.current = null;
    }, 1000);

    return () => {
      clearHideTimer();
    };
  }, [count, clearHideTimer]);

  return (
    <LoadingContext.Provider value={{ loading: visible, startLoading, stopLoading }}>
      {children}
      <FrameLoader open={visible} speed={0.85} />
    </LoadingContext.Provider>
  );
}

export function useAppLoading() {
  const ctx = React.useContext(LoadingContext);
  if (!ctx) throw new Error("useAppLoading must be used within LoadingProvider");
  return ctx;
}
