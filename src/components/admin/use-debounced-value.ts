import { useEffect, useState } from "react";

/**
 * `value`, once it has stopped changing for `delayMs`. Starts at the initial
 * value with no delay, so the first render never waits.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const handle = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(handle);
  }, [value, delayMs]);

  return debounced;
}
