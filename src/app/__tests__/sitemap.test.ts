import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiRequest = vi.fn();

async function loadSitemap(notices: boolean) {
  vi.resetModules();
  vi.doMock("@/config/features", () => ({ FEATURES: { contactPage: false, notices } }));
  vi.doMock("@/lib/api", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/lib/api")>()),
    apiRequest,
  }));
  return (await import("@/app/sitemap")).default;
}

const NOTICE = (slug: string, postedAt: string | null) => ({ slug, postedAt });

beforeEach(() => {
  apiRequest.mockReset();
  apiRequest.mockImplementation(async (path: string) => {
    if (path === "/v1/posts/chapter-manifest") return [];
    if (path.startsWith("/v1/posts")) {
      return { items: [], pagination: { page: 1, limit: 100, total: 0, totalPages: 1 } };
    }
    if (path.startsWith("/v1/categories")) return [];
    if (path.startsWith("/v1/notices")) {
      return {
        pinned: [NOTICE("pinned-notice", "2026-12-10T05:00:00.000Z")],
        items: [NOTICE("vat-deadline", "2026-12-13T05:00:00.000Z")],
        pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
      };
    }
    throw new Error(`unexpected ${path}`);
  });
});

afterEach(() => {
  vi.doUnmock("@/config/features");
  vi.doUnmock("@/lib/api");
});

describe("sitemap notices", () => {
  it("lists /resource-materials and every visible notice when the flag is on", async () => {
    const sitemap = await loadSitemap(true);
    const entries = await sitemap();
    const urls = entries.map((entry) => entry.url);
    expect(urls.some((url) => url.endsWith("/resource-materials"))).toBe(true);
    const vat = entries.find((entry) => entry.url.endsWith("/resource-materials?n=vat-deadline"));
    expect(vat?.lastModified).toEqual(new Date("2026-12-13T05:00:00.000Z"));
    expect(urls.some((url) => url.endsWith("/resource-materials?n=pinned-notice"))).toBe(true);
  });

  it("leaves notices out, and never calls the notices API, when the flag is off", async () => {
    const sitemap = await loadSitemap(false);
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls.some((url) => url.includes("/resource-materials"))).toBe(false);
    expect(apiRequest.mock.calls.some(([path]) => String(path).startsWith("/v1/notices"))).toBe(false);
  });
});

describe("sitemap static pages", () => {
  it("includes the privacy notice", async () => {
    const sitemap = await loadSitemap(false);
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls.some((url) => url.endsWith("/privacy"))).toBe(true);
  });
});

describe("sitemap chapters", () => {
  it("lists every chapter of a paginated post with its post's lastModified", async () => {
    apiRequest.mockImplementation(async (path: string) => {
      if (path === "/v1/posts/chapter-manifest") {
        return [{ slug: "vat-guide", chapterIds: ["ch-1", "ch-2"] }];
      }
      if (path.startsWith("/v1/posts")) {
        return {
          items: [{ slug: "vat-guide", updatedAt: "2026-12-01T00:00:00.000Z" }],
          pagination: { page: 1, limit: 100, total: 1, totalPages: 1 },
        };
      }
      if (path.startsWith("/v1/categories")) return [];
      throw new Error(`unexpected ${path}`);
    });
    const sitemap = await loadSitemap(false);
    const entries = await sitemap();
    for (const id of ["ch-1", "ch-2"]) {
      const entry = entries.find((e) => e.url.endsWith(`/blogs/vat-guide/${id}`));
      expect(entry?.lastModified).toEqual(new Date("2026-12-01T00:00:00.000Z"));
    }
  });

  it("lists only the free first chapter of a post that requires login", async () => {
    apiRequest.mockImplementation(async (path: string) => {
      if (path === "/v1/posts/chapter-manifest") {
        return [
          { slug: "locked-guide", chapterIds: ["intro", "part-2", "part-3"], requiresLogin: true },
          { slug: "open-guide", chapterIds: ["a", "b"], requiresLogin: false },
        ];
      }
      if (path.startsWith("/v1/posts")) {
        return { items: [], pagination: { page: 1, limit: 100, total: 0, totalPages: 1 } };
      }
      if (path.startsWith("/v1/categories")) return [];
      throw new Error(`unexpected ${path}`);
    });
    const sitemap = await loadSitemap(false);
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls.some((url) => url.endsWith("/blogs/locked-guide/intro"))).toBe(true);
    expect(urls.some((url) => url.endsWith("/blogs/locked-guide/part-2"))).toBe(false);
    expect(urls.some((url) => url.endsWith("/blogs/locked-guide/part-3"))).toBe(false);
    expect(urls.filter((url) => url.includes("/blogs/open-guide/"))).toHaveLength(2);
  });

  it("still lists the posts when the chapter manifest fails", async () => {
    apiRequest.mockImplementation(async (path: string) => {
      if (path === "/v1/posts/chapter-manifest") throw new Error("down");
      if (path.startsWith("/v1/posts")) {
        return {
          items: [{ slug: "vat-guide", updatedAt: "2026-12-01T00:00:00.000Z" }],
          pagination: { page: 1, limit: 100, total: 1, totalPages: 1 },
        };
      }
      if (path.startsWith("/v1/categories")) return [];
      throw new Error(`unexpected ${path}`);
    });
    const sitemap = await loadSitemap(false);
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls.some((url) => url.endsWith("/blogs/vat-guide"))).toBe(true);
  });
});
