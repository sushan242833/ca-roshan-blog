import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isNewNotice } from "@/lib/notices";
import { NoticeTimelineRow, PinnedNoticeCard } from "../notice-cards";
import { NOW, summary } from "./fixtures";

function renderRow(overrides: Parameters<typeof summary>[0] = {}) {
  return render(
    <ol>
      <NoticeTimelineRow notice={summary(overrides)} now={NOW} />
    </ol>,
  );
}

describe("New badge rule (posted within the last 7 days, Kathmandu time)", () => {
  it.each([
    ["today", "2026-12-15T04:00:00.000Z", true],
    ["6 days ago, just after midnight Kathmandu", "2026-12-08T18:20:00.000Z", true],
    ["7 days ago, 11:55 PM Kathmandu", "2026-12-08T18:10:00.000Z", false],
    ["a month ago", "2026-11-15T05:00:00.000Z", false],
    ["in the future", "2026-12-16T05:00:00.000Z", false],
  ])("%s", (_label, postedAt, expected) => {
    expect(isNewNotice(postedAt, NOW)).toBe(expected);
  });

  it("never marks a notice without a posted date as new", () => {
    expect(isNewNotice(null, NOW)).toBe(false);
  });

  it("shows the badge on rows and pinned cards only when new", () => {
    renderRow({ postedAt: "2026-12-14T05:00:00.000Z" });
    expect(screen.getAllByText("New").length).toBeGreaterThan(0);

    render(<PinnedNoticeCard notice={summary({ postedAt: "2026-11-01T05:00:00.000Z" })} now={NOW} />);
    const cards = screen.getAllByTestId("notice-link");
    expect(within(cards[1]).queryByText("New")).toBeNull();
    expect(within(cards[1]).getByText("Pinned")).toBeInTheDocument();
  });
});

describe("NoticeTimelineRow", () => {
  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("shows the authority pill with the full name as its tooltip", () => {
    renderRow();
    const pill = screen.getByTestId("authority-pill");
    expect(pill).toHaveTextContent("IRD");
    expect(pill).toHaveAttribute("title", "Inland Revenue Department");
  });

  it("shows the released date in AD and BS", () => {
    renderRow();
    expect(screen.getByText("Released on 12 Dec 2026 (26 Mangsir 2083 BS)")).toBeInTheDocument();
    const stack = screen.getByTestId("notice-dates");
    expect(stack).toHaveTextContent("12 Dec 2026");
    expect(stack).toHaveTextContent("26 Mangsir 2083");
  });

  it("marks the timeline dot teal only for new notices", () => {
    renderRow({ postedAt: "2026-12-14T05:00:00.000Z" });
    expect(screen.getByTestId("timeline-dot")).toHaveClass("bg-brand-teal");
  });

  it("pinned cards show the released date as AD / BS", () => {
    render(<PinnedNoticeCard notice={summary({ isPinned: true })} now={NOW} />);
    expect(screen.getByTestId("notice-dates")).toHaveTextContent("12 Dec 2026 / 26 Mangsir 2083 BS");
  });

  it("never shows the Posted on date (admin only)", () => {
    renderRow();
    render(<PinnedNoticeCard notice={summary({ isPinned: true })} now={NOW} />);
    expect(screen.queryByText(/Posted on/)).toBeNull();
  });

  it("is a real link to the notice, and a plain click opens the popup with ?n=", () => {
    const push = vi.spyOn(window.history, "pushState");
    window.history.replaceState(null, "", "/resource-materials?authority=ird");
    renderRow();
    const link = screen.getByTestId("notice-link");
    expect(link).toHaveAttribute("href", "/resource-materials?n=vat-return-deadline");

    fireEvent.click(link);
    expect(push).toHaveBeenCalledWith(null, "", "/resource-materials?authority=ird&n=vat-return-deadline");

    push.mockClear();
    fireEvent.click(link, { metaKey: true });
    expect(push).not.toHaveBeenCalled();
    push.mockRestore();
  });
});
