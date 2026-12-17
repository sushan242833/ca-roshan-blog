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
    expect((await fetchPublicNotice("notice", EMPTY_PUBLIC_NOTICE_FILTERS)).title).toBe("Notice");
  });
});
