import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuthProvider from "@/components/providers/auth-provider";
import { useAuthStore } from "@/store/auth-store";
import { todayInKathmandu } from "@/lib/nepali-date";
import AdminReadersPage from "../page";

// The admin readers page through the real page and auth store, with only
// the network stubbed.

const features = vi.hoisted(() => ({ contactPage: false, notices: false, readerLogin: true }));
vi.mock("@/config/features", () => ({ FEATURES: features }));

const notFound = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
);
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/admin/readers",
  notFound,
}));

const TOKEN = "token-1";

const READERS = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    name: "सीता थापा",
    email: "sita@example.test",
    firstSignInAt: "2026-12-01T00:00:00.000Z",
    lastSignInAt: "2026-12-20T00:00:00.000Z",
    postsRead: 3,
    newsletterSubscriber: true,
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    name: "Asha Sharma",
    email: "asha@example.test",
    firstSignInAt: "2026-11-01T00:00:00.000Z",
    lastSignInAt: "2026-11-02T00:00:00.000Z",
    postsRead: 0,
    newsletterSubscriber: false,
  },
];

const LOCKED_POST = {
  id: "33333333-3333-4333-8333-333333333333",
  title: "VAT guide",
  slug: "vat-guide",
  status: "PUBLISHED",
  requiresLogin: true,
  trashed: false,
};

const TRASHED_POST = { ...LOCKED_POST, id: "44444444-4444-4444-8444-444444444444", title: "Old circular", trashed: true };

function success(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function failure(status: number, message: string): Response {
  return new Response(JSON.stringify({ success: false, message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function page(items: unknown[]) {
  return { items, pagination: { page: 1, limit: 20, total: items.length, totalPages: 1 } };
}

interface StubOptions {
  readers?: typeof READERS;
  posts?: unknown[];
  listStatus?: number;
  exportStatus?: number;
}

interface Call {
  method: string;
  url: string;
  authorization: string | null;
}

function stubApi(options: StubOptions = {}) {
  const calls: Call[] = [];
  let readers = [...(options.readers ?? READERS)];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "http://api.test");
    const method = init?.method ?? "GET";
    if (url.pathname.endsWith("/v1/auth/refresh") && method === "POST") {
      return success({ accessToken: TOKEN });
    }
    if (url.pathname.endsWith("/v1/auth/me")) {
      return success({ id: "admin-1", email: "admin@example.test", name: "Admin" });
    }
    const headers = new Headers(init?.headers);
    calls.push({
      method,
      url: `${url.pathname.replace(/^.*\/v1/, "/v1")}${url.search}`,
      authorization: headers.get("Authorization"),
    });
    const path = url.pathname.replace(/^.*\/v1/, "/v1");

    if (path === "/v1/admin/readers/stats") {
      return success({ total: readers.length, newLast30Days: 1, activeLast30Days: 2 });
    }
    if (path === "/v1/admin/readers/export") {
      if (options.exportStatus && options.exportStatus >= 400) {
        return failure(options.exportStatus, "Export failed on the server.");
      }
      return new Response("\uFEFF\"Name\"\r\n", {
        status: 200,
        headers: { "Content-Type": "text/csv; charset=utf-8" },
      });
    }
    if (path === "/v1/admin/readers") {
      if (options.listStatus && options.listStatus >= 400) {
        return failure(options.listStatus, "Readers are unavailable right now.");
      }
      const search = url.searchParams.get("search")?.toLowerCase();
      const items = search
        ? readers.filter((r) => r.name.toLowerCase().includes(search) || r.email.includes(search))
        : readers;
      return success(page(items));
    }
    const detail = path.match(/^\/v1\/admin\/readers\/([^/]+)$/);
    if (detail) {
      const reader = readers.find((r) => r.id === detail[1]);
      if (!reader) return failure(404, "Reader not found.");
      if (method === "DELETE") {
        readers = readers.filter((r) => r.id !== reader.id);
        return success(undefined);
      }
      return success({
        ...reader,
        reads: [
          { post: LOCKED_POST, readCount: 4, firstReadAt: "2026-12-02T00:00:00.000Z", lastReadAt: "2026-12-19T00:00:00.000Z" },
          { post: TRASHED_POST, readCount: 1, firstReadAt: "2026-12-03T00:00:00.000Z", lastReadAt: "2026-12-03T00:00:00.000Z" },
        ],
      });
    }
    if (path === "/v1/admin/reader-posts") {
      return success(
        page(
          options.posts ?? [
            { ...LOCKED_POST, uniqueReaders: 2, totalReads: 5, lastReadAt: "2026-12-19T00:00:00.000Z" },
            { ...TRASHED_POST, uniqueReaders: 1, totalReads: 1, lastReadAt: "2026-12-03T00:00:00.000Z" },
          ],
        ),
      );
    }
    const postReaders = path.match(/^\/v1\/admin\/reader-posts\/([^/]+)\/readers$/);
    if (postReaders) {
      return success({
        post: LOCKED_POST,
        ...page([
          { ...READERS[0], readCount: 4, firstReadAt: "2026-12-02T00:00:00.000Z", lastReadAt: "2026-12-19T00:00:00.000Z" },
        ]),
      });
    }
    throw new Error(`Unexpected fetch to "${method} ${path}" in test.`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls };
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AdminReadersPage />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

let createObjectURL: ReturnType<typeof vi.fn>;
let clickedDownloads: string[];

beforeEach(() => {
  features.readerLogin = true;
  useAuthStore.setState({ admin: null, accessToken: null, isLoading: true });
  createObjectURL = vi.fn(() => "blob:readers");
  Object.defineProperty(URL, "createObjectURL", { value: createObjectURL, configurable: true });
  Object.defineProperty(URL, "revokeObjectURL", { value: vi.fn(), configurable: true });
  clickedDownloads = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    clickedDownloads.push(this.download);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Admin readers page", () => {
  it("shows the summary numbers, the marketing note and the readers", async () => {
    stubApi();
    renderPage();

    expect(await screen.findByText("सीता थापा")).toBeInTheDocument();
    expect(screen.getByText("Asha Sharma")).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent(
      "Signing in is not agreement to receive marketing email. Email only readers marked as newsletter subscribers.",
    );
    expect(await screen.findByText("Total readers")).toBeInTheDocument();
    expect(screen.getByText("Active in the last 30 days").nextElementSibling).toHaveTextContent("2");
    expect(screen.getByText("Subscriber")).toBeInTheDocument();
  });

  it("searches by name or email", async () => {
    const { calls } = stubApi();
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Asha Sharma");

    await user.type(screen.getByRole("searchbox", { name: /Search readers/ }), "asha");

    await waitFor(() =>
      expect(calls.some((call) => call.url.includes("/v1/admin/readers?") && call.url.includes("search=asha"))).toBe(true),
    );
    await waitFor(() => expect(screen.queryByText("सीता थापा")).not.toBeInTheDocument());
    expect(screen.getByText("Asha Sharma")).toBeInTheDocument();
  });

  it("says when a search finds no one", async () => {
    stubApi();
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Asha Sharma");
    await user.type(screen.getByRole("searchbox", { name: /Search readers/ }), "nobody");
    expect(await screen.findByText("No readers match your search.")).toBeInTheDocument();
  });

  it("shows an empty state before anyone signs in", async () => {
    stubApi({ readers: [] });
    renderPage();
    expect(await screen.findByText("No one has signed in yet.")).toBeInTheDocument();
  });

  it("shows the API's error when the list fails", async () => {
    stubApi({ listStatus: 500 });
    renderPage();
    expect(await screen.findByText("Readers are unavailable right now.")).toBeInTheDocument();
  });

  it("opens a reader and shows the posts they read, trashed ones marked", async () => {
    stubApi();
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: /सीता थापा/ }));

    expect(await screen.findByText("VAT guide")).toBeInTheDocument();
    const trashedRow = screen.getByText("Old circular").closest("tr") as HTMLElement;
    expect(within(trashedRow).getByText("In trash")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /All readers/ }));
    expect(await screen.findByText("Asha Sharma")).toBeInTheDocument();
  });

  it("deletes a reader only after confirming, saying the newsletter subscription is kept", async () => {
    const { calls } = stubApi();
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: /Asha Sharma/ }));
    await user.click(await screen.findByRole("button", { name: /Delete reader/ }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/newsletter, that subscription is kept/)).toBeInTheDocument();
    expect(calls.some((call) => call.method === "DELETE")).toBe(false);

    await user.click(within(dialog).getByRole("button", { name: "Delete reader" }));

    await waitFor(() =>
      expect(calls).toContainEqual(
        expect.objectContaining({ method: "DELETE", url: `/v1/admin/readers/${READERS[1].id}` }),
      ),
    );
    expect(await screen.findByText("सीता थापा")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Asha Sharma")).not.toBeInTheDocument());
  });

  it("cancelling the delete keeps the reader", async () => {
    const { calls } = stubApi();
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: /Asha Sharma/ }));
    await user.click(await screen.findByRole("button", { name: /Delete reader/ }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(calls.some((call) => call.method === "DELETE")).toBe(false);
  });

  it("exports a CSV through an authenticated request, named with the Nepal date", async () => {
    const { calls } = stubApi();
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Asha Sharma");

    await user.click(screen.getByRole("button", { name: /Export CSV/ }));

    await waitFor(() => expect(clickedDownloads).toEqual([`readers-${todayInKathmandu()}.csv`]));
    const exportCall = calls.find((call) => call.url.startsWith("/v1/admin/readers/export"))!;
    expect(exportCall.authorization).toBe(`Bearer ${TOKEN}`);
    expect(exportCall.url).not.toContain(TOKEN);
    expect(exportCall.url).toContain("sort=newest");
    const blob = createObjectURL.mock.calls[0][0] as Blob;
    expect(blob.type).toContain("text/csv");
  });

  it("shows an error and saves no file when the export fails", async () => {
    stubApi({ exportStatus: 500 });
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Asha Sharma");

    await user.click(screen.getByRole("button", { name: /Export CSV/ }));

    expect(await screen.findByText("Export failed on the server.")).toBeInTheDocument();
    expect(createObjectURL).not.toHaveBeenCalled();
    expect(clickedDownloads).toEqual([]);
    expect(screen.getByRole("button", { name: /Export CSV/ })).toBeEnabled();
  });

  it("lists locked posts by post and shows who read one", async () => {
    stubApi();
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Asha Sharma");

    await user.click(screen.getByRole("tab", { name: "By post" }));
    const row = (await screen.findByRole("button", { name: "VAT guide" })).closest("tr") as HTMLElement;
    expect(within(row).getByText("2")).toBeInTheDocument();
    expect(within(row).getByText("5")).toBeInTheDocument();
    const trashedRow = screen.getByRole("button", { name: "Old circular" }).closest("tr") as HTMLElement;
    expect(within(trashedRow).getByText("In trash")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "VAT guide" }));
    expect(await screen.findByText("sita@example.test")).toBeInTheDocument();
    expect(screen.getByText("2 readers, 5 reads")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /All posts/ }));
    expect(await screen.findByRole("button", { name: "Old circular" })).toBeInTheDocument();
  });

  it("explains the empty By post tab", async () => {
    stubApi({ posts: [] });
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("tab", { name: "By post" }));
    expect(await screen.findByText(/No posts require login yet/)).toBeInTheDocument();
  });

  it("does not exist when the reader-login flag is off", () => {
    features.readerLogin = false;
    stubApi();
    expect(() => renderPage()).toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalled();
  });
});
