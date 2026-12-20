import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import NoticeList, {
  NoticesEmptyState,
  orderPinnedFirst,
} from "@/components/admin/notices/notice-list";
import type { AdminNoticeSummary } from "@/types/notice";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

function makeNotice(id: string, overrides: Partial<AdminNoticeSummary> = {}): AdminNoticeSummary {
  return {
    id,
    slug: id,
    title: `Notice ${id}`,
    format: "PDF",
    summary: null,
    referenceNo: `REF/${id}`,
    releasedOn: "2026-12-12",
    postedAt: "2026-12-13T04:45:00.000Z",
    isPinned: false,
    authority: { id: "a1", name: "Inland Revenue Department", shortName: "IRD", slug: "ird" },
    status: "PUBLISHED",
    displayStatus: "PUBLISHED",
    isEffectivelyPinned: false,
    pinUntil: null,
    archiveAfter: null,
    pinnedAt: null,
    createdAt: "2026-12-13T04:45:00.000Z",
    updatedAt: "2026-12-13T04:45:00.000Z",
    ...overrides,
  };
}

const pinned = (id: string, overrides: Partial<AdminNoticeSummary> = {}) =>
  makeNotice(id, { isPinned: true, isEffectivelyPinned: true, ...overrides });

function renderList(notices: AdminNoticeSummary[]) {
  const handlers = {
    onTogglePin: vi.fn(),
    onArchive: vi.fn(),
    onRestore: vi.fn(),
    onDelete: vi.fn(),
  };
  render(<NoticeList notices={notices} pendingId={null} {...handlers} />);
  return handlers;
}

const tableRows = () => screen.getAllByTestId("notice-row");

describe("NoticeList", () => {
  it("shows a status pill for each display status, including Scheduled", () => {
    renderList([
      makeNotice("p", { displayStatus: "PUBLISHED" }),
      makeNotice("s", { displayStatus: "SCHEDULED", postedAt: "2026-12-20T04:45:00.000Z" }),
      makeNotice("d", { status: "DRAFT", displayStatus: "DRAFT", postedAt: null }),
      makeNotice("a", { status: "ARCHIVED", displayStatus: "ARCHIVED" }),
    ]);
    const [published, scheduled, draft, archived] = tableRows();
    expect(within(published).getByText("Published")).toBeInTheDocument();
    expect(within(scheduled).getByText("Scheduled")).toBeInTheDocument();
    expect(within(draft).getByText("Draft")).toBeInTheDocument();
    expect(within(archived).getByText("Archived")).toBeInTheDocument();
  });

  it("puts effectively pinned rows first, tinted, keeping the API order otherwise", () => {
    renderList([makeNotice("a"), pinned("b"), makeNotice("c"), pinned("d")]);
    const rows = tableRows();
    expect(rows.map((row) => within(row).getByRole("link", { name: /^Notice / }).textContent)).toEqual([
      "Notice b",
      "Notice d",
      "Notice a",
      "Notice c",
    ]);
    expect(rows[0]).toHaveAttribute("data-pinned", "true");
    expect(rows[2]).not.toHaveAttribute("data-pinned");
  });

  it("has exactly one pin control per row, and none among the actions", () => {
    renderList([makeNotice("a"), pinned("b")]);
    for (const row of tableRows()) {
      expect(within(row).getAllByRole("button", { name: /^(Pin|Unpin) / })).toHaveLength(1);
      const actionsCell = row.lastElementChild as HTMLElement;
      expect(within(actionsCell).queryByRole("button", { name: /pin/i })).toBeNull();
    }
    const unpin = within(tableRows()[0]).getByRole("button", { name: "Unpin Notice b" });
    expect(unpin).toHaveAttribute("aria-pressed", "true");
  });

  it("toggles the pin from the Pin column", async () => {
    const user = userEvent.setup();
    const notice = makeNotice("a");
    const handlers = renderList([notice]);
    await user.click(within(tableRows()[0]).getByRole("button", { name: "Pin Notice a" }));
    expect(handlers.onTogglePin).toHaveBeenCalledWith(notice);
  });

  it("disables the pin for archived rows, including those archived by date", () => {
    renderList([
      makeNotice("by-date", { status: "PUBLISHED", displayStatus: "ARCHIVED", archiveAfter: "2026-12-01" }),
      makeNotice("by-status", { status: "ARCHIVED", displayStatus: "ARCHIVED" }),
    ]);
    for (const row of tableRows()) {
      expect(within(row).getByRole("button", { name: /^Pin / })).toBeDisabled();
      expect(within(row).getByRole("button", { name: /^Restore / })).toBeInTheDocument();
    }
  });

  it("shows the released date in AD with BS below, and the authority short name", () => {
    renderList([makeNotice("a")]);
    const row = tableRows()[0];
    expect(within(row).getByText("12 Dec 2026")).toBeInTheDocument();
    expect(within(row).getByText("26 Mangsir 2083 BS")).toBeInTheDocument();
    expect(within(row).getByText("IRD")).toBeInTheDocument();
    expect(within(row).getByText("Ref: REF/a")).toBeInTheDocument();
  });

  it("renders a stacked card per notice for small screens", () => {
    renderList([makeNotice("a"), pinned("b")]);
    const cards = screen.getAllByTestId("notice-card");
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getAllByRole("button", { name: /^(Pin|Unpin) / })).toHaveLength(1);
    expect(within(cards[0]).getByRole("button", { name: "More actions for Notice b" })).toBeInTheDocument();
  });
});

describe("orderPinnedFirst", () => {
  it("is stable within each group", () => {
    const ids = orderPinnedFirst([pinned("1"), makeNotice("2"), pinned("3"), makeNotice("4")]).map(
      (notice) => notice.id,
    );
    expect(ids).toEqual(["1", "3", "2", "4"]);
  });
});

describe("NoticesEmptyState", () => {
  it("invites creating the first notice, with a single plus icon", () => {
    render(<NoticesEmptyState variant="none" />);
    expect(screen.getByText("No resource materials created yet")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Create your first notice" });
    expect(link).toHaveAttribute("href", "/admin/notices/new");
    expect(link.querySelectorAll("svg")).toHaveLength(1);
    expect(link.textContent).not.toMatch(/\+/);
  });

  it("offers to clear filters when nothing matches", async () => {
    const user = userEvent.setup();
    const onClearFilters = vi.fn();
    render(<NoticesEmptyState variant="no-results" onClearFilters={onClearFilters} />);
    expect(screen.getByText("No notices match your filters")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(onClearFilters).toHaveBeenCalled();
  });
});
