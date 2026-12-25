import { StrictMode } from "react";
import { render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_COOKIE_NAME } from "@/lib/constants";

const API_BASE = "https://api.example.com/api";
const SLUG = "tax-reform-2026";
const VIEW_URL = `${API_BASE}/v1/posts/${SLUG}/view`;
const START = new Date("2026-12-01T10:00:00.000Z");
const MINUTE = 60 * 1000;

type ViewTrackerModule = typeof import("@/components/blogs/view-tracker");

// The tracker keeps an in-memory copy of its timestamps at module level, so
// each test imports a fresh module: no visit leaks from one test to the next.
async function loadTracker(): Promise<ViewTrackerModule> {
  vi.resetModules();
  return import("@/components/blogs/view-tracker");
}

// One page of the post: mount the tracker, let its effect run, leave the page.
async function openPage(
  { default: ViewTracker }: ViewTrackerModule,
  slug = SLUG,
) {
  const page = render(<ViewTracker slug={slug} />);
  page.unmount();
  // Let the fetch promise chain (and any failure cleanup) settle.
  await Promise.resolve();
  await Promise.resolve();
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", API_BASE);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(START);
  window.localStorage.clear();
  fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.cookie = `${SESSION_COOKIE_NAME}=; path=/; max-age=0`;
});

describe("ViewTracker", () => {
  it("renders nothing", async () => {
    const { default: ViewTracker } = await loadTracker();
    const { container } = render(<ViewTracker slug={SLUG} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("sends one plain POST with no body, headers or credentials", async () => {
    const tracker = await loadTracker();
    await openPage(tracker);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(VIEW_URL);
    expect(init).toEqual({
      method: "POST",
      credentials: "omit",
      keepalive: true,
    });
  });

  it("encodes the slug into the URL", async () => {
    const tracker = await loadTracker();
    await openPage(tracker, "a b/c");

    expect(fetchMock.mock.calls[0][0]).toBe(
      `${API_BASE}/v1/posts/a%20b%2Fc/view`,
    );
  });

  it("encodes a Nepali slug exactly once", async () => {
    // The pages pass the slug from the API response, which is decoded text.
    // (Route params are already percent-encoded; passing those would encode
    // twice, as %25E0..., and the backend would never find the post.)
    const tracker = await loadTracker();
    await openPage(tracker, "नेपाल-कर");

    const url = String(fetchMock.mock.calls[0][0]);
    expect(url).toBe(`${API_BASE}/v1/posts/${encodeURIComponent("नेपाल-कर")}/view`);
    expect(url).not.toContain("%25");
  });

  it("counts once under StrictMode", async () => {
    const { default: ViewTracker } = await loadTracker();
    render(
      <StrictMode>
        <ViewTracker slug={SLUG} />
      </StrictMode>,
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("counts a visit across several chapters once", async () => {
    const tracker = await loadTracker();

    await openPage(tracker); // landing page
    vi.setSystemTime(START.getTime() + 10 * MINUTE);
    await openPage(tracker); // chapter 1
    vi.setSystemTime(START.getTime() + 25 * MINUTE);
    await openPage(tracker); // chapter 2
    // 50 minutes after the first page, but only 25 after the last one.
    vi.setSystemTime(START.getTime() + 50 * MINUTE);
    await openPage(tracker); // chapter 3

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("counts again after 30 minutes away from the post", async () => {
    const tracker = await loadTracker();

    await openPage(tracker);
    vi.setSystemTime(START.getTime() + 30 * MINUTE);
    await openPage(tracker);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("remembers the visit across page loads through localStorage", async () => {
    await openPage(await loadTracker());
    // A full page load: fresh module, so only localStorage remembers.
    vi.setSystemTime(START.getTime() + 5 * MINUTE);
    await openPage(await loadTracker());

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("counts each post separately", async () => {
    const tracker = await loadTracker();

    await openPage(tracker, "first-post");
    await openPage(tracker, "second-post");

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("retries on the next page after a network failure", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const tracker = await loadTracker();

    await openPage(tracker);
    await waitFor(() =>
      expect(
        window.localStorage.getItem(`${tracker.VIEW_STORAGE_PREFIX}${SLUG}`),
      ).toBeNull(),
    );
    await openPage(tracker);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("retries on the next page after an error response", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));
    const tracker = await loadTracker();

    await openPage(tracker);
    await waitFor(() =>
      expect(
        window.localStorage.getItem(`${tracker.VIEW_STORAGE_PREFIX}${SLUG}`),
      ).toBeNull(),
    );
    await openPage(tracker);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("writes the timestamp before sending", async () => {
    const tracker = await loadTracker();
    const key = `${tracker.VIEW_STORAGE_PREFIX}${SLUG}`;
    let storedWhenSent: string | null = null;
    fetchMock.mockImplementationOnce(async () => {
      storedWhenSent = window.localStorage.getItem(key);
      return new Response(null, { status: 204 });
    });

    await openPage(tracker);

    expect(storedWhenSent).toBe(String(START.getTime()));
  });

  it("still counts, once per visit, when storage is blocked", async () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    });
    const tracker = await loadTracker();

    await openPage(tracker);
    vi.setSystemTime(START.getTime() + 5 * MINUTE);
    await openPage(tracker);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(VIEW_URL);
  });

  it("does not count a browser signed in to admin", async () => {
    document.cookie = `${SESSION_COOKIE_NAME}=1; path=/`;
    const tracker = await loadTracker();

    await openPage(tracker);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(
      window.localStorage.getItem(`${tracker.VIEW_STORAGE_PREFIX}${SLUG}`),
    ).toBeNull();
  });
});
