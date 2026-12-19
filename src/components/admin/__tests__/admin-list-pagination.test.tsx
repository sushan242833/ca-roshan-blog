import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuthProvider from "@/components/providers/auth-provider";
import { useAuthStore } from "@/store/auth-store";
import { SEARCH_DEBOUNCE_MS } from "@/lib/constants";
import AdminPostsPage from "@/app/(admin)/admin/posts/page";
import AdminSubscribersPage from "@/app/(admin)/admin/subscribers/page";
import NoticesManager from "@/components/admin/notices/notices-manager";

// Pins the pagination footer and the debounced search of the three admin
// lists (posts, subscribers, notices) through the real pages, with only the
// network stubbed.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/admin",
}));

const STAMP = "2026-12-01T00:00:00.000Z";

function post(id: number) {
  return {
    id: `post-${id}`,
    title: `Post ${id}`,
    slug: `post-${id}`,
    excerpt: null,
    status: "PUBLISHED",
    featured: false,
    metaTitle: null,
    metaDescription: null,
    pdfUrl: null,
    pdfLabel: null,
    featuredImage: null,
    showFeaturedImage: true,
    showInHero: false,
    featuredPosition: null,
    category: null,
    categories: [],
    tags: [],
    author: null,
    readingTime: 1,
    viewCount: 0,
    publishedAt: STAMP,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

function subscriber(id: number) {
  return {
    id: `sub-${id}`,
    email: `person${id}@example.test`,
    status: "ACTIVE",
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

function notice(id: number) {
  return {
    id: `notice-${id}`,
    slug: `notice-${id}`,
    title: `Notice ${id}`,
    format: "TEXT",
    summary: null,
    referenceNo: null,
    releasedOn: "2026-12-01",
    postedAt: STAMP,
    isPinned: false,
    authority: { id: "a1", name: "Inland Revenue Department", shortName: "IRD", slug: "ird" },
    status: "PUBLISHED",
    displayStatus: "PUBLISHED",
    isEffectivelyPinned: false,
    pinUntil: null,
    archiveAfter: null,
    pinnedAt: null,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

interface ListCase {
  name: string;
  element: () => ReactElement;
  listPath: string;
  limit: number;
  total: number;
  noun: string;
  item: (id: number) => unknown;
  other: Record<string, unknown>;
}

const CASES: ListCase[] = [
  {
    name: "posts",
    element: () => <AdminPostsPage />,
    listPath: "/v1/posts/admin/list",
    limit: 10,
    total: 95,
    noun: "results",
    item: post,
    other: { "/v1/posts/admin/stats": { total: 95, published: 95, draft: 0, archived: 0 } },
  },
  {
    name: "subscribers",
    element: () => <AdminSubscribersPage />,
    listPath: "/v1/admin/subscribers",
    limit: 20,
    total: 45,
    noun: "results",
    item: subscriber,
    other: { "/v1/admin/subscribers/stats": { total: 45, active: 45, unsubscribed: 0 } },
  },
  {
    name: "notices",
    element: () => <NoticesManager />,
    listPath: "/v1/admin/notices",
    limit: 10,
    total: 95,
    noun: "notices",
    item: notice,
    other: {
      "/v1/admin/notices/stats": {
        total: 95,
        published: 95,
        scheduled: 0,
        draft: 0,
        pinned: 0,
        archived: 0,
      },
      "/v1/notice-authorities": [],
    },
  },
];

const SEARCH_TOTAL = 3;

function success(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function stubApi(c: ListCase, searchTotal = SEARCH_TOTAL) {
  const listRequests: { params: URLSearchParams; at: number }[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "http://api.test");
    const method = init?.method ?? "GET";
    if (url.pathname.endsWith("/v1/auth/refresh") && method === "POST") {
      return success({ accessToken: "token-1" });
    }
    if (url.pathname.endsWith("/v1/auth/me")) {
      return success({ id: "admin-1", email: "admin@example.test" });
    }
    const other = Object.keys(c.other).find((path) => url.pathname.endsWith(path));
    if (other) return success(c.other[other]);
    if (url.pathname.endsWith(c.listPath)) {
      listRequests.push({ params: url.searchParams, at: performance.now() });
      const page = Number(url.searchParams.get("page") ?? "1");
      const total = url.searchParams.get("search") ? searchTotal : c.total;
      const first = (page - 1) * c.limit;
      const count = Math.max(0, Math.min(c.limit, total - first));
      return success({
        items: Array.from({ length: count }, (_, i) => c.item(first + i + 1)),
        pagination: { page, limit: c.limit, total, totalPages: Math.ceil(total / c.limit) },
      });
    }
    throw new Error(`Unexpected fetch to "${method} ${url.pathname}" in test.`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return { listRequests };
}

function renderPage(c: ListCase) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{c.element()}</AuthProvider>
    </QueryClientProvider>,
  );
}

function footer(): HTMLElement {
  return screen.getByText(/^Showing \d+ to \d+ of \d+/).parentElement as HTMLElement;
}

function pageButtons(): string[] {
  const nav = within(footer()).getByRole("navigation", { name: "Pagination" });
  return Array.from(nav.children).map((el) => el.textContent ?? "");
}

beforeEach(() => {
  useAuthStore.setState({ admin: null, accessToken: null, isLoading: true });
  window.history.replaceState(null, "", "/admin");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe.each(CASES)("$name admin list", (c) => {
  const pages = Math.ceil(c.total / c.limit);
  const showing = (from: number, to: number, of = c.total) =>
    `Showing ${from} to ${to} of ${of} ${c.noun}`;

  it("renders the footer text, buttons and disabled states", async () => {
    stubApi(c);
    const user = userEvent.setup();
    renderPage(c);

    expect(await screen.findByText(showing(1, c.limit))).toBeInTheDocument();
    expect(footer().outerHTML).toMatchSnapshot("first page");
    const prev = screen.getByRole("button", { name: "Prev" });
    const next = screen.getByRole("button", { name: "Next" });
    expect(prev).toBeDisabled();
    expect(next).toBeEnabled();
    expect(screen.getByRole("button", { name: "Page 1" })).toHaveAttribute("aria-current", "page");

    await user.click(next);
    expect(await screen.findByText(showing(c.limit + 1, 2 * c.limit))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Prev" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Page 2" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Page 1" })).not.toHaveAttribute("aria-current");

    await user.click(screen.getByRole("button", { name: `Page ${pages}` }));
    expect(await screen.findByText(showing((pages - 1) * c.limit + 1, c.total))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Prev" })).toBeEnabled();
    expect(footer().outerHTML).toMatchSnapshot("last page");

    await user.click(screen.getByRole("button", { name: "Prev" }));
    expect(
      await screen.findByText(showing((pages - 2) * c.limit + 1, (pages - 1) * c.limit)),
    ).toBeInTheDocument();
  });

  if (pages > 7) {
    it("shows ellipses around the current page in the middle", async () => {
      stubApi(c);
      const user = userEvent.setup();
      renderPage(c);

      await screen.findByText(showing(1, c.limit));
      expect(pageButtons()).toEqual(["Prev", "1", "2", "3", "…", String(pages), "Next"]);
      await user.click(screen.getByRole("button", { name: "Page 3" }));
      await screen.findByText(showing(2 * c.limit + 1, 3 * c.limit));
      await user.click(screen.getByRole("button", { name: "Next" }));
      await screen.findByText(showing(3 * c.limit + 1, 4 * c.limit));
      expect(pageButtons()).toEqual(["Prev", "1", "…", "3", "4", "5", "…", String(pages), "Next"]);
      expect(footer().outerHTML).toMatchSnapshot("middle page");
    });
  }

  it("debounces the search, then resets to page 1", async () => {
    const api = stubApi(c);
    const user = userEvent.setup();
    renderPage(c);

    await screen.findByText(showing(1, c.limit));
    await user.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByText(showing(c.limit + 1, 2 * c.limit));

    await user.type(screen.getByRole("searchbox"), "ab");
    const typedAt = performance.now();
    expect(api.listRequests.some((r) => r.params.has("search"))).toBe(false);

    await screen.findByText(showing(1, SEARCH_TOTAL, SEARCH_TOTAL), undefined, { timeout: 3000 });
    const searched = api.listRequests.filter((r) => r.params.get("search") === "ab");
    expect(searched).toHaveLength(1);
    expect(searched[0].params.get("page")).toBe("1");
    // Timers may fire a millisecond early; the point is "not before the delay".
    expect(searched[0].at - typedAt).toBeGreaterThanOrEqual(SEARCH_DEBOUNCE_MS - 5);
    // No request for the partial input "a".
    expect(api.listRequests.some((r) => r.params.get("search") === "a")).toBe(false);

    await waitFor(() => expect(screen.queryByRole("button", { name: "Next" })).toBeNull());
  });
});

describe("notices admin list: clear filters", () => {
  it("clearing a search with no results is not undone when the old input settles", async () => {
    const api = stubApi(CASES[2], 0);
    const user = userEvent.setup();
    renderPage(CASES[2]);

    await screen.findByText("Showing 1 to 10 of 95 notices");
    const box = screen.getByRole("searchbox");
    await user.type(box, "zz");
    await user.click(await screen.findByRole("button", { name: "Clear filters" }, { timeout: 3000 }));

    expect(await screen.findByText("Showing 1 to 10 of 95 notices")).toBeInTheDocument();
    expect(box).toHaveValue("");
    // Well past the debounce: no request may bring the old search back.
    await new Promise((resolve) => setTimeout(resolve, SEARCH_DEBOUNCE_MS * 2));
    expect(api.listRequests.at(-1)?.params.has("search")).toBe(false);
    expect(screen.getByText("Showing 1 to 10 of 95 notices")).toBeInTheDocument();
  });
});
