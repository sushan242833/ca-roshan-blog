import { useEffect } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GSI_CLIENT_URL } from "@/lib/google-identity";
import { READER_SESSION_KEY } from "@/lib/reader-session";

// next/script needs the Next runtime. This stand-in records the src and runs
// onReady after mount, as next/script does once the script has loaded.
const loadedScripts: string[] = [];
vi.mock("next/script", () => ({
  default: ({ src, onReady }: { src: string; onReady?: () => void }) => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useEffect(() => {
      loadedScripts.push(src);
      onReady?.();
    }, [src, onReady]);
    return null;
  },
}));

const API_BASE = "https://api.example.com/api";
const CHROME_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

type Callback = (response: { credential?: string }) => void;
let googleCallback: Callback | null = null;
const renderButton = vi.fn();

function setUserAgent(value: string) {
  vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(value);
}

async function loadPrompt() {
  vi.resetModules();
  return (await import("@/components/reader/reader-login-prompt")).default;
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", API_BASE);
  vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "client-123.apps.googleusercontent.com");
  loadedScripts.length = 0;
  googleCallback = null;
  renderButton.mockReset();
  window.localStorage.clear();
  (window as unknown as { google: unknown }).google = {
    accounts: {
      id: {
        initialize: ({ callback }: { callback: Callback }) => {
          googleCallback = callback;
        },
        renderButton,
      },
    },
  };
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete (window as unknown as { google?: unknown }).google;
});

describe("ReaderLoginPrompt", () => {
  it("loads Google's script and renders the official button", async () => {
    setUserAgent(CHROME_UA);
    const Prompt = await loadPrompt();
    render(<Prompt />);

    await waitFor(() => expect(renderButton).toHaveBeenCalledTimes(1));
    expect(loadedScripts).toEqual([GSI_CLIENT_URL]);
    expect(renderButton.mock.calls[0][1]).toMatchObject({ text: "continue_with" });
  });

  it("says what is stored and links to /privacy", async () => {
    setUserAgent(CHROME_UA);
    const Prompt = await loadPrompt();
    render(<Prompt />);

    expect(
      screen.getByText(
        /we store your name, email address and Google account ID, when you sign in, and which locked posts you read and when\. The site owner can see this\./i,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /privacy notice/i })).toHaveAttribute(
      "href",
      "/privacy",
    );
  });

  it("leaves the newsletter box unticked by default", async () => {
    setUserAgent(CHROME_UA);
    const Prompt = await loadPrompt();
    render(<Prompt />);

    const box = await screen.findByRole("checkbox", { name: /new posts by email/i });
    expect(box).not.toBeChecked();
  });

  it("signs in with the Google credential and the newsletter choice", async () => {
    setUserAgent(CHROME_UA);
    const session = {
      token: "a".repeat(64),
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      reader: { name: "Asha", email: "asha@example.com" },
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ success: true, data: session }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const Prompt = await loadPrompt();
    render(<Prompt />);

    fireEvent.click(await screen.findByRole("checkbox", { name: /new posts by email/i }));
    await waitFor(() => expect(googleCallback).not.toBeNull());
    googleCallback!({ credential: "google-id-token" });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE}/v1/reader/login`);
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("omit");
    expect(JSON.parse(init.body as string)).toEqual({
      credential: "google-id-token",
      newsletter: true,
    });
    await waitFor(() =>
      expect(JSON.parse(window.localStorage.getItem(READER_SESSION_KEY) ?? "null")).toEqual(session),
    );
  });

  it.each([
    ["Facebook", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 [FBAN/FBIOS;FBAV/450.0]"],
    ["Messenger", "Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile [FB_IAB/Orca-Android;FBAV/440.0] Messenger"],
    ["Instagram", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 Instagram 300.0"],
    ["LinkedIn", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 [LinkedInApp]"],
  ])("in the %s in-app browser, asks to open Chrome or Safari instead", async (_name, ua) => {
    setUserAgent(ua);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(window.navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const Prompt = await loadPrompt();
    render(<Prompt />);

    expect(
      await screen.findByText("Open this page in Chrome or Safari to sign in"),
    ).toBeInTheDocument();
    expect(loadedScripts).toEqual([]);
    expect(renderButton).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(window.location.href));
    expect(await screen.findByRole("button", { name: "Link copied" })).toBeInTheDocument();
  });

  it("explains when no Google client ID is configured", async () => {
    setUserAgent(CHROME_UA);
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "");
    const Prompt = await loadPrompt();
    render(<Prompt />);

    expect(await screen.findByText(/sign-in is not available/i)).toBeInTheDocument();
    expect(loadedScripts).toEqual([]);
  });
});
