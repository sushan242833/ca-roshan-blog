import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EMPTY_PUBLIC_NOTICE_FILTERS, readPublicNoticeFilters } from "@/lib/notices";
import NoticesBrowser from "../notices-browser";
import { NOW_ISO, listResponse, summary } from "./fixtures";

const PINNED = summary({ id: "p1", slug: "pinned-one", title: "Pinned circular", isPinned: true });

function renderBrowser(query: string, data = listResponse({ pinned: [PINNED] })) {
  const filters = readPublicNoticeFilters(new URLSearchParams(query));
  return render(<NoticesBrowser data={data} filters={filters} nowIso={NOW_ISO} />);
}

describe("URL state", () => {
  it("reads ?page and ?authority; other old filter parameters are ignored", () => {
    expect(
      readPublicNoticeFilters(
        new URLSearchParams("search=vat&authority=IRD&format=pdf&sort=posted_desc&page=3"),
      ),
    ).toEqual({ page: 3, authority: "ird" });
    expect(readPublicNoticeFilters(new URLSearchParams("page=-2"))).toEqual(EMPTY_PUBLIC_NOTICE_FILTERS);
  });

  it("ignores an authority that is not a valid slug", () => {
    expect(readPublicNoticeFilters(new URLSearchParams("authority=../admin")).authority).toBe("");
    expect(readPublicNoticeFilters(new URLSearchParams("authority=a b")).authority).toBe("");
  });

  it("has no filter controls", () => {
    renderBrowser("");
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.queryByLabelText(/Search notices/)).toBeNull();
    expect(screen.queryByLabelText("Issuing Authority")).toBeNull();
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByRole("button", { name: /Filters/ })).toBeNull();
  });

  it("pagination links keep the authority filter", () => {
    renderBrowser("authority=ird", listResponse({ total: 25 }));
    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href") ?? "");
    const pageLinks = hrefs.filter((href) => href.includes("page="));
    expect(pageLinks.length).toBeGreaterThan(0);
    expect(pageLinks.every((href) => href.includes("authority=ird"))).toBe(true);
  });

  it("pagination links have no authority when unfiltered", () => {
    renderBrowser("", listResponse({ total: 25 }));
    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href") ?? "");
    expect(hrefs.filter((href) => href.includes("page=")).every((href) => !href.includes("authority"))).toBe(true);
  });

  it("filtered and empty: says so and links back to every authority", () => {
    renderBrowser("authority=ocr", listResponse({ pinned: [], items: [], total: 0 }));
    expect(screen.getByText("Nothing from this authority yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Show notices from every authority" })).toHaveAttribute(
      "href",
      "/resource-materials",
    );
  });
});

describe("pinned section", () => {
  it("shows pinned notices on page 1", () => {
    renderBrowser("");
    expect(within(screen.getByTestId("pinned-section")).getByText("Pinned circular")).toBeInTheDocument();
    expect(screen.queryByText(/^Showing/)).toBeNull();
  });

  it("hides them on later pages", () => {
    renderBrowser("page=2", listResponse({ pinned: [PINNED], total: 11 }));
    expect(screen.queryByTestId("pinned-section")).toBeNull();
    expect(screen.getByRole("heading", { name: "All Resource Materials" })).toBeInTheDocument();
  });
});

describe("month timeline", () => {
  it("groups notices under month headings in released order", () => {
    const items = [
      summary({ id: "1", slug: "a", title: "Dec two", releasedOn: "2026-12-14" }),
      summary({ id: "2", slug: "b", title: "Dec one", releasedOn: "2026-12-02" }),
      summary({ id: "3", slug: "c", title: "Nov one", releasedOn: "2026-11-29" }),
    ];
    renderBrowser("", listResponse({ items }));
    const headings = screen.getAllByRole("heading", { level: 3, name: /2026$/ }).map((h) => h.textContent);
    expect(headings).toEqual(["December 2026", "November 2026"]);
  });
});

describe("empty state", () => {
  it("shows 'Nothing yet' when there are none", () => {
    renderBrowser("", listResponse({ items: [], total: 0 }));
    expect(screen.getByText("Nothing yet")).toBeInTheDocument();
    expect(screen.getByText("New notices and circulars will appear here.")).toBeInTheDocument();
  });
});
