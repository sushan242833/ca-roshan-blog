import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDebouncedValue } from "@/components/admin/use-debounced-value";
import { SEARCH_DEBOUNCE_MS } from "@/lib/constants";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useDebouncedValue", () => {
  it("returns the initial value at once", () => {
    const { result } = renderHook(() => useDebouncedValue("tax", SEARCH_DEBOUNCE_MS));
    expect(result.current).toBe("tax");
  });

  it("updates only after the value is stable for the delay", () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebouncedValue(value, SEARCH_DEBOUNCE_MS),
      { initialProps: { value: "" } },
    );

    rerender({ value: "a" });
    act(() => vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1));
    expect(result.current).toBe("");

    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe("a");
  });

  it("restarts the delay on every change and skips intermediate values", () => {
    const seen: string[] = [];
    const { rerender } = renderHook(
      ({ value }) => {
        const debounced = useDebouncedValue(value, SEARCH_DEBOUNCE_MS);
        seen.push(debounced);
        return debounced;
      },
      { initialProps: { value: "" } },
    );

    rerender({ value: "a" });
    act(() => vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 50));
    rerender({ value: "ab" });
    act(() => vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 50));
    expect(seen.at(-1)).toBe("");

    act(() => vi.advanceTimersByTime(50));
    expect(seen.at(-1)).toBe("ab");
    expect(seen).not.toContain("a");
  });

  it("the search delay is 350 ms", () => {
    expect(SEARCH_DEBOUNCE_MS).toBe(350);
  });
});
