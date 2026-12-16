"use client";

import { useCallback, useSyncExternalStore } from "react";

/** matchMedia as a hook; `serverValue` is used for SSR and hydration. */
export function useMediaQuery(query: string, serverValue = false): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}

/** md and up, matching Tailwind's md breakpoint. */
export const DESKTOP_QUERY = "(min-width: 768px)";
