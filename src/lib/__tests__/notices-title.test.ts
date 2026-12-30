import { afterEach, describe, expect, it, vi } from "vitest";

const apiRequest = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  apiRequest,
}));

import {
  EMPTY_PUBLIC_NOTICE_FILTERS,
  capitalizeFirstLetter,
  fetchPublicNotice,
  fetchPublicNoticeAuthorities,
  fetchPublicNotices,
} from "@/lib/notices";

afterEach(() => apiRequest.mockReset());

describe("capitalizeFirstLetter", () => {
  it.each([
    ["notice test 2", "Notice test 2"],
    ["notice", "Notice"],
    ["Already Capital", "Already Capital"],
    ["vAT return for FY 2082/83", "VAT return for FY 2082/83"],
    ["“quoted” notice", "“Quoted” notice"],
    ["(draft) circular", "(Draft) circular"],
    ["2082/83 tax notice", "2082/83 tax notice"],
    ["éclaircissement", "Éclaircissement"],
    ["", ""],
  ])("%s -> %s", (input, expected) => {
    expect(capitalizeFirstLetter(input)).toBe(expected);
  });
});

describe("public fetches capitalise titles", () => {
  it("list: pinned and items", async () => {
    apiRequest.mockResolvedValue({
      pinned: [{ title: "pinned one" }],
      items: [{ title: "item one" }],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    const data = await fetchPublicNotices(EMPTY_PUBLIC_NOTICE_FILTERS);
    expect(data.pinned[0].title).toBe("Pinned one");
    expect(data.items[0].title).toBe("Item one");
  });

  it("detail", async () => {
    apiRequest.mockResolvedValue({ title: "notice", previousSlug: null, nextSlug: null });
    expect((await fetchPublicNotice("notice")).title).toBe("Notice");
  });
});

describe("public fetch requests", () => {
  const LIST = { pinned: [], items: [], pagination: { page: 3, limit: 10, total: 0, totalPages: 0 } };
  const CACHED = { next: { revalidate: 3600, tags: ["notices"] } };

  it("list: page and limit, always in released order, cached", async () => {
    apiRequest.mockResolvedValue(LIST);
    await fetchPublicNotices({ ...EMPTY_PUBLIC_NOTICE_FILTERS, page: 3 });
    expect(apiRequest).toHaveBeenCalledWith(
      "/v1/notices?sort=released_desc&page=3&limit=10",
      CACHED,
    );
  });

  it("list: adds the authority filter when set", async () => {
    apiRequest.mockResolvedValue(LIST);
    await fetchPublicNotices({ page: 1, authority: "ird" });
    expect(apiRequest).toHaveBeenCalledWith(
      "/v1/notices?sort=released_desc&page=1&limit=10&authority=ird",
      CACHED,
    );
  });

  it("authorities: asks only for those with public notices", async () => {
    apiRequest.mockResolvedValue([]);
    await fetchPublicNoticeAuthorities();
    expect(apiRequest).toHaveBeenCalledWith("/v1/notice-authorities?hasNotices=true", CACHED);
  });

  it("detail: neighbours stay within the authority filter", async () => {
    apiRequest.mockResolvedValue({ title: "n", previousSlug: null, nextSlug: null });
    await fetchPublicNotice("vat", { authority: "nrb" });
    expect(apiRequest).toHaveBeenCalledWith("/v1/notices/vat?sort=released_desc&authority=nrb", CACHED);
  });

  it("detail: neighbours in released order; cached for a deep link", async () => {
    apiRequest.mockResolvedValue({ title: "n", previousSlug: null, nextSlug: null });
    await fetchPublicNotice("vat return");
    expect(apiRequest).toHaveBeenCalledWith("/v1/notices/vat%20return?sort=released_desc", CACHED);
  });

  it("detail: live skips the cache and forwards the abort signal", async () => {
    apiRequest.mockResolvedValue({ title: "n", previousSlug: null, nextSlug: null });
    const signal = new AbortController().signal;
    await fetchPublicNotice("x", { live: true, signal });
    expect(apiRequest).toHaveBeenCalledWith("/v1/notices/x?sort=released_desc", {
      cache: "no-store",
      signal,
    });
  });
});
