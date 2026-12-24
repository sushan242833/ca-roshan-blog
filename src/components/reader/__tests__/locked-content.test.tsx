import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The prompt has its own tests; here it only needs to be recognisable.
vi.mock("@/components/reader/reader-login-prompt", () => ({
  default: () => <div data-testid="login-prompt">Sign in prompt</div>,
}));

const API_BASE = "https://api.example.com/api";
const SECRET = "the locked answer is zebra-quartz";
const TOKEN = "b".repeat(64);

function storeSession() {
  window.localStorage.setItem(
    "ca_roshan_reader_session",
    JSON.stringify({
      token: TOKEN,
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      reader: { name: "Asha", email: "asha@example.com" },
    }),
  );
}

function ok(data: unknown) {
  return new Response(JSON.stringify({ success: true, data }), { status: 200 });
}

const fullPost = {
  slug: "नेपाली-कर",
  content: `<p>Preview paragraph.</p><h2>Part two</h2><p>${SECRET}</p><table><tr><td>cell</td></tr></table>`,
  pdfUrl: "https://res.cloudinary.com/demo/raw/upload/v1/guide.pdf",
  pdfLabel: "Download the guide",
};

let fetchMock: ReturnType<typeof vi.fn>;

async function loadLockedContent() {
  vi.resetModules();
  return (await import("@/components/reader/locked-content")).default;
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", API_BASE);
  window.localStorage.clear();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("LockedContent", () => {
  it("shows the preview and the sign-in prompt when signed out", async () => {
    const LockedContent = await loadLockedContent();
    render(
      <LockedContent
        target={{ kind: "post", slug: fullPost.slug }}
        previewHtml="<p>Preview paragraph.</p>"
      />,
    );

    expect(screen.getByTestId("locked-preview")).toHaveTextContent("Preview paragraph.");
    expect(screen.getByTestId("login-prompt")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("unlocks a post for a signed-in reader with the article pipeline", async () => {
    storeSession();
    fetchMock.mockResolvedValue(ok(fullPost));
    const LockedContent = await loadLockedContent();
    render(
      <LockedContent
        target={{ kind: "post", slug: fullPost.slug }}
        previewHtml="<p>Preview paragraph.</p>"
      />,
    );

    const body = await screen.findByTestId("unlocked-content");
    expect(body).toHaveTextContent(SECRET);
    // Same processing as ArticleView: headings get ids, tables scroll.
    expect(body.querySelector("h2[id]")).not.toBeNull();
    expect(body.querySelector(".table-scroll table")).not.toBeNull();
    // The PDF link arrives with the full post.
    expect(screen.getByRole("link", { name: "Download the guide" })).toBeInTheDocument();
    expect(screen.queryByTestId("login-prompt")).toBeNull();

    // The slug is the API's, encoded once, with the reader's Bearer token.
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE}/v1/reader/posts/${encodeURIComponent(fullPost.slug)}`);
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`);
    expect(init.credentials).toBe("omit");
  });

  it("unlocks a chapter", async () => {
    storeSession();
    fetchMock.mockResolvedValue(
      ok({ slug: "guide", chapter: { id: "part-2", title: "Part 2", order: 1, html: `<p>${SECRET}</p>`, excerpt: null } }),
    );
    const LockedContent = await loadLockedContent();
    render(
      <LockedContent target={{ kind: "chapter", slug: "guide", chapterId: "part-2" }} previewHtml="" />,
    );

    expect(await screen.findByTestId("unlocked-content")).toHaveTextContent(SECRET);
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE}/v1/reader/posts/guide/chapters/part-2`);
  });

  it("on a 401, forgets the expired session and shows the prompt again", async () => {
    storeSession();
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ success: false, message: "Unauthorized" }), { status: 401 }),
    );
    const LockedContent = await loadLockedContent();
    render(
      <LockedContent
        target={{ kind: "post", slug: "guide" }}
        previewHtml="<p>Preview paragraph.</p>"
      />,
    );

    expect(await screen.findByTestId("login-prompt")).toBeInTheDocument();
    expect(window.localStorage.getItem("ca_roshan_reader_session")).toBeNull();
    expect(screen.queryByText(SECRET)).toBeNull();
  });

  it("unlocks as soon as the reader signs in on the page", async () => {
    fetchMock.mockResolvedValue(ok(fullPost));
    const LockedContent = await loadLockedContent();
    const { saveReaderSession } = await import("@/lib/reader-session");
    render(
      <LockedContent target={{ kind: "post", slug: fullPost.slug }} previewHtml="<p>Preview</p>" />,
    );
    expect(screen.getByTestId("login-prompt")).toBeInTheDocument();

    act(() => {
      saveReaderSession({
        token: TOKEN,
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
        reader: { name: "Asha", email: "asha@example.com" },
      });
    });

    expect(await screen.findByTestId("unlocked-content")).toHaveTextContent(SECRET);
  });

  it("offers a retry when loading fails for another reason", async () => {
    storeSession();
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: false, message: "Server down" }), { status: 503 }),
      )
      .mockResolvedValueOnce(ok(fullPost));
    const LockedContent = await loadLockedContent();
    render(<LockedContent target={{ kind: "post", slug: "guide" }} previewHtml="<p>Preview</p>" />);

    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(window.localStorage.getItem("ca_roshan_reader_session")).not.toBeNull();
    act(() => retry.click());
    await waitFor(() => expect(screen.getByTestId("unlocked-content")).toHaveTextContent(SECRET));
  });
});
