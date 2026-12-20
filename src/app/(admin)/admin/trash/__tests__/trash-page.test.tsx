import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuthProvider from "@/components/providers/auth-provider";
import { useAuthStore } from "@/store/auth-store";
import AdminTrashPage from "../page";

// The Trash page through the real page, with only the network stubbed.

vi.mock("@/config/features", () => ({
  FEATURES: { contactPage: false, notices: true },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/admin/trash",
}));

const DELETED_AT = "2026-12-10T08:00:00.000Z";

const TRASHED_POST = {
  id: "post-1",
  title: "Old VAT guide",
  slug: "old-vat-guide",
  status: "PUBLISHED",
  deletedAt: DELETED_AT,
};

const TRASHED_NOTICES = [
  {
    id: "notice-1",
    title: "Deadline extended",
    slug: "deadline-extended",
    status: "PUBLISHED",
    format: "PDF",
    authority: { id: "a1", name: "Inland Revenue Department", shortName: "IRD", deleted: false },
    deletedAt: DELETED_AT,
  },
  {
    id: "notice-2",
    title: "Orphaned circular",
    slug: "orphaned-circular",
    status: "DRAFT",
    format: "TEXT",
    authority: { id: "a2", name: "Gone Board", shortName: "GB", deleted: true },
    deletedAt: DELETED_AT,
  },
];

function success(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function page(items: unknown[]) {
  return {
    items,
    pagination: { page: 1, limit: 20, total: items.length, totalPages: 1 },
  };
}

const SECOND_POST = { ...TRASHED_POST, id: "post-2", title: "Draft checklist", slug: "draft-checklist" };

function stubApi(initialPosts: { id: string }[] = [TRASHED_POST]) {
  const calls: string[] = [];
  let posts = [...initialPosts];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "http://api.test");
    const method = init?.method ?? "GET";
    if (url.pathname.endsWith("/v1/auth/refresh") && method === "POST") {
      return success({ accessToken: "token-1" });
    }
    if (url.pathname.endsWith("/v1/auth/me")) {
      return success({ id: "admin-1", email: "admin@example.test" });
    }
    if (url.pathname.endsWith("/api/revalidate")) {
      return success({ revalidated: true });
    }
    calls.push(`${method} ${url.pathname.replace(/^.*\/v1/, "/v1")}`);
    if (url.pathname.endsWith("/v1/posts/admin/trash")) return success(page(posts));
    if (url.pathname.endsWith("/v1/admin/notices/trash")) return success(page(TRASHED_NOTICES));
    const postAction = url.pathname.match(/\/v1\/posts\/([^/]+)\/(restore|permanent)$/);
    if (postAction) {
      const [, id, action] = postAction;
      if ((action === "restore") !== (method === "POST")) throw new Error("wrong method");
      posts = posts.filter((post) => post.id !== id);
      return success(action === "restore" ? { id } : undefined);
    }
    throw new Error(`Unexpected fetch to "${method} ${url.pathname}" in test.`);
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
        <AdminTrashPage />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

function rowFor(title: string): HTMLElement {
  return screen.getByText(title).closest("tr") as HTMLElement;
}

beforeEach(() => {
  useAuthStore.setState({ admin: null, accessToken: null, isLoading: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Admin Trash page", () => {
  it("lists trashed posts and restores one", async () => {
    const { calls } = stubApi();
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText("Old VAT guide")).toBeInTheDocument();
    await user.click(within(rowFor("Old VAT guide")).getByRole("button", { name: /Restore/ }));

    await waitFor(() => expect(calls).toContain("POST /v1/posts/post-1/restore"));
    expect(await screen.findByText("No deleted posts.")).toBeInTheDocument();
  });

  it("deletes a post permanently only after confirming", async () => {
    const { calls } = stubApi();
    const user = userEvent.setup();
    renderPage();

    await screen.findByText("Old VAT guide");
    await user.click(
      within(rowFor("Old VAT guide")).getByRole("button", { name: /Delete permanently/ }),
    );
    expect(calls).not.toContain("DELETE /v1/posts/post-1/permanent");

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/removed for good/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete Post Permanently" }));

    await waitFor(() => expect(calls).toContain("DELETE /v1/posts/post-1/permanent"));
    expect(await screen.findByText("No deleted posts.")).toBeInTheDocument();
  });

  it("selects all rows and restores them together", async () => {
    const { calls } = stubApi([TRASHED_POST, SECOND_POST]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText("Draft checklist");
    expect(screen.queryByRole("button", { name: /Restore selected/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: "Select all posts on this page" }));
    expect(screen.getByText("2 selected")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Restore selected/ }));

    await waitFor(() =>
      expect(calls).toEqual(
        expect.arrayContaining(["POST /v1/posts/post-1/restore", "POST /v1/posts/post-2/restore"]),
      ),
    );
    expect(await screen.findByText("No deleted posts.")).toBeInTheDocument();
  });

  it("deletes only the selected rows permanently, after confirming", async () => {
    const { calls } = stubApi([TRASHED_POST, SECOND_POST]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText("Draft checklist");
    await user.click(screen.getByRole("checkbox", { name: "Select Draft checklist" }));
    expect(
      screen.getByRole("checkbox", { name: "Select all posts on this page" }),
    ).toHaveProperty("indeterminate", true);

    await user.click(screen.getByRole("button", { name: /Delete selected permanently/ }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete Post Permanently" }));

    await waitFor(() => expect(calls).toContain("DELETE /v1/posts/post-2/permanent"));
    expect(calls).not.toContain("DELETE /v1/posts/post-1/permanent");
    await waitFor(() => expect(screen.queryByText("Draft checklist")).not.toBeInTheDocument());
    expect(screen.getByText("Old VAT guide")).toBeInTheDocument();
  });

  it("shows trashed notices and blocks restoring one whose authority is gone", async () => {
    stubApi();
    const user = userEvent.setup();
    renderPage();

    await screen.findByText("Old VAT guide");
    await user.click(screen.getByRole("button", { name: "Resource Materials" }));

    expect(await screen.findByText("Deadline extended")).toBeInTheDocument();
    expect(within(rowFor("Deadline extended")).getByRole("button", { name: /Restore/ })).toBeEnabled();

    const orphan = rowFor("Orphaned circular");
    expect(within(orphan).getByText("GB (authority deleted)")).toBeInTheDocument();
    expect(within(orphan).getByRole("button", { name: /Restore/ })).toBeDisabled();
    expect(within(orphan).getByRole("button", { name: /Delete permanently/ })).toBeEnabled();
  });
});
