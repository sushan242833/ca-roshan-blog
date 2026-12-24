import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const API_BASE = "https://api.example.com/api";
const TOKEN = "c".repeat(64);

function storeSession() {
  window.localStorage.setItem(
    "ca_roshan_reader_session",
    JSON.stringify({
      token: TOKEN,
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      reader: { name: "Stored Name", email: "stored@example.com" },
    }),
  );
}

let fetchMock: ReturnType<typeof vi.fn>;

function respond(path: string, method: string) {
  if (path.endsWith("/v1/reader/me") && method === "GET") {
    return new Response(
      JSON.stringify({ success: true, data: { name: "Asha Reader", email: "asha@example.com" } }),
      { status: 200 },
    );
  }
  return new Response(JSON.stringify({ success: true, message: "ok" }), { status: 200 });
}

async function loadPanel() {
  vi.resetModules();
  return (await import("@/components/reader/account-panel")).default;
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", API_BASE);
  window.localStorage.clear();
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => respond(url, init?.method ?? "GET"));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("AccountPanel", () => {
  it("shows the reader's name and email", async () => {
    storeSession();
    const Panel = await loadPanel();
    render(<Panel />);

    expect(await screen.findByText("Asha Reader")).toBeInTheDocument();
    expect(screen.getByText("asha@example.com")).toBeInTheDocument();
  });

  it("says when nobody is signed in", async () => {
    const Panel = await loadPanel();
    render(<Panel />);
    expect(screen.getByText(/you are not signed in/i)).toBeInTheDocument();
  });

  it("signs out", async () => {
    storeSession();
    const Panel = await loadPanel();
    render(<Panel />);

    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(screen.getByText(/you are not signed in/i)).toBeInTheDocument());
    expect(window.localStorage.getItem("ca_roshan_reader_session")).toBeNull();
    expect(
      fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/v1/reader/logout") && init?.method === "POST"),
    ).toBe(true);
  });

  it("asks for confirmation before deleting, and says the newsletter is kept", async () => {
    storeSession();
    const Panel = await loadPanel();
    render(<Panel />);

    expect(screen.getByText(/that subscription is kept/i)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Delete my account" }));
    expect(
      fetchMock.mock.calls.some(([, init]) => init?.method === "DELETE"),
    ).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Yes, delete my account" }));
    expect(await screen.findByText(/have been deleted/i)).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/v1/reader/me") && init?.method === "DELETE"),
    ).toBe(true);
    expect(window.localStorage.getItem("ca_roshan_reader_session")).toBeNull();
  });
});
