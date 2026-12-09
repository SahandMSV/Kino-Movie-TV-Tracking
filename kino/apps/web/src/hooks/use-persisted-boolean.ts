"use client";

import { useCallback, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

function subscribe(callback: () => void) {
  listeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

function notify() {
  for (const listener of listeners) listener();
}

/**
 * Boolean preference persisted in localStorage.
 * SSR-safe: the server (and first hydration pass) always sees `defaultValue`.
 */
export function usePersistedBoolean(key: string, defaultValue: boolean) {
  const getSnapshot = useCallback(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? defaultValue : raw === "1";
    } catch {
      return defaultValue;
    }
  }, [key, defaultValue]);

  const getServerSnapshot = useCallback(() => defaultValue, [defaultValue]);

  const value = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setValue = useCallback(
    (next: boolean) => {
      try {
        window.localStorage.setItem(key, next ? "1" : "0");
      } catch {
        // storage unavailable (private mode etc.) - preference just won't persist
      }
      notify();
    },
    [key],
  );

  return [value, setValue] as const;
}
