import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NoticeEditor, {
  UNPUBLISH_CONFIRM_MESSAGE,
} from "@/components/admin/notices/notice-editor";
import type { AdminNoticeDetail } from "@/types/notice";

const fetchMock = vi.fn();

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/revalidate", () => ({ revalidatePublicContent: vi.fn() }));
vi.mock("@/components/admin/rich-text-editor", () => ({ default: () => null }));
vi.mock("@/components/admin/notices/notice-file-field", () => ({ default: () => null }));
vi.mock("@/components/notices/pdf-support", () => ({ isPdfViewerSupported: () => true }));
vi.mock("@/components/notices/notice-pdf-viewer", () => ({
  default: ({ fileUrl }: { fileUrl: string }) => <div data-testid="pdf-viewer">{fileUrl}</div>,
}));
vi.mock("@/components/providers/auth-provider", () => ({
  useAuth: () => ({ authedFetch: fetchMock, getAccessToken: () => "token" }),
}));

/** 15 Dec 2026, 4:00 PM in Kathmandu. */
const NOW = new Date("2026-12-15T16:00:00+05:45");

const AUTHORITY = { id: "a1", name: "Inland Revenue Department", shortName: "IRD", slug: "ird" };

// The notice from the bug report: released 14 Dec, live since 15 Dec 3:46 PM.
const LIVE: AdminNoticeDetail = {
  id: "n1",
  slug: "notice",
  title: "notice",
  format: "PDF",
  summary: null,
  metaTitle: null,
  metaDescription: null,
  referenceNo: null,
  releasedOn: "2026-12-14",
  postedAt: "2026-12-15T10:01:08.831Z",
  isPinned: false,
  authority: AUTHORITY,
  status: "PUBLISHED",
  displayStatus: "PUBLISHED",
  isEffectivelyPinned: false,
  pinUntil: null,
  archiveAfter: null,
  pinnedAt: null,
  createdAt: "2026-12-15T10:01:08.852Z",
  updatedAt: "2026-12-15T10:01:08.852Z",
  content: null,
  media: { id: "m1", url: "/n.pdf", mimeType: "application/pdf", size: 10, originalName: "n.pdf" },
  attachments: [],
};

const DRAFT: AdminNoticeDetail = {
  ...LIVE,
  status: "DRAFT",
  displayStatus: "DRAFT",
  postedAt: null,
};

let served: AdminNoticeDetail;

function patches(): Record<string, unknown>[] {
  return fetchMock.mock.calls
    .filter(([, init]) => (init as RequestInit | undefined)?.method === "PATCH")
    .map(([, init]) => JSON.parse(String((init as RequestInit).body)) as Record<string, unknown>);
}

function renderEditor(noticeId?: string, cached?: AdminNoticeDetail) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: false } },
  });
  if (cached) client.setQueryData(["notice", cached.id], cached);
  render(
    <QueryClientProvider client={client}>
      <NoticeEditor noticeId={noticeId} />
    </QueryClientProvider>,
  );
}

const buttonNames = () =>
  screen
    .getAllByRole("button")
    .map((button) => button.textContent?.trim())
    .filter((name) => ["Save Draft", "Save Changes", "Publish", "Schedule"].includes(name ?? ""));

describe("NoticeEditor", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ["Date"] });
    vi.setSystemTime(NOW);
    served = LIVE;
    fetchMock.mockReset();
    router.push.mockReset();
    router.replace.mockReset();
    fetchMock.mockImplementation(async (path: string, init?: RequestInit) => {
      if (path.includes("authorities")) return [AUTHORITY];
      if (init?.method === "PATCH") {
        return { ...served, ...(JSON.parse(String(init.body)) as object) };
      }
      return served;
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe("a live notice (regression: Released on error on Update)", () => {
    it("shows the saved posted time read-only and saves unchanged without errors", async () => {
      renderEditor("n1");
      expect(await screen.findByTestId("posted-on-fixed")).toHaveTextContent(
        "Posted on 15 Dec 2026, 3:46 PM",
      );
      expect(screen.queryByLabelText("Posted on (Nepal time)")).toBeNull();

      await userEvent.click(screen.getAllByRole("button", { name: "Save Changes" })[0]);

      await waitFor(() => expect(patches()).toHaveLength(1));
      expect(screen.queryByText(/Please fix the highlighted/)).toBeNull();
      expect(patches()[0]).not.toHaveProperty("postedAt");
      expect(patches()[0]).toMatchObject({ status: "PUBLISHED", releasedOn: "2026-12-14" });
    });

    it("loads the notice fresh even when an older copy is cached", async () => {
      renderEditor("n1", DRAFT);
      expect(await screen.findByTestId("posted-on-fixed")).toHaveTextContent("3:46 PM");
      expect(buttonNames()).toEqual(["Save Changes", "Save Changes"]);
    });
  });

  describe("buttons", () => {
    it("a new notice offers Save Draft and Publish, and no Status select", async () => {
      renderEditor();
      await screen.findByText("New Notice", { selector: "h1" });
      expect(buttonNames()).toEqual(["Save Draft", "Publish", "Save Draft", "Publish"]);
      expect(screen.queryByLabelText("Status")).toBeNull();
    });

    it("a draft offers Save Changes and Publish, which becomes Schedule for a future time", async () => {
      served = DRAFT;
      renderEditor("n1");
      const field = await screen.findByLabelText("Posted on (Nepal time)");
      expect(buttonNames()).toEqual(["Save Changes", "Publish", "Save Changes", "Publish"]);

      fireEvent.change(field, { target: { value: "2026-12-20T10:00" } });
      expect(buttonNames()).toEqual(["Save Changes", "Schedule", "Save Changes", "Schedule"]);
      expect(screen.getByText(/Scheduled: goes live on 20 Dec 2026, 10:00 AM/)).toBeInTheDocument();
    });

    it("Save Changes on a draft keeps it a draft, in the editor", async () => {
      served = DRAFT;
      renderEditor("n1");
      await screen.findByLabelText("Posted on (Nepal time)");
      await userEvent.click(screen.getAllByRole("button", { name: "Save Changes" })[0]);
      await waitFor(() => expect(patches()).toHaveLength(1));
      expect(patches()[0]).toMatchObject({ status: "DRAFT" });
      expect(router.push).not.toHaveBeenCalled();
    });

    it("Publish goes back to the notices table", async () => {
      served = DRAFT;
      renderEditor("n1");
      await screen.findByLabelText("Posted on (Nepal time)");
      await userEvent.click(screen.getAllByRole("button", { name: "Publish" })[0]);
      await waitFor(() => expect(router.push).toHaveBeenCalledWith("/admin/notices"));
      expect(patches()[0]).toMatchObject({ status: "PUBLISHED" });
    });

    it("rejects a Posted on time in the past", async () => {
      served = DRAFT;
      renderEditor("n1");
      const field = await screen.findByLabelText("Posted on (Nepal time)");
      fireEvent.change(field, { target: { value: "2026-12-15T09:00" } });
      await userEvent.click(screen.getAllByRole("button", { name: "Publish" })[0]);
      expect(await screen.findByText("Posted on cannot be in the past.")).toBeInTheDocument();
      expect(patches()).toHaveLength(0);
    });

    it("an archived notice offers only Save Changes, keeping it archived", async () => {
      served = { ...LIVE, status: "ARCHIVED", displayStatus: "ARCHIVED" };
      renderEditor("n1");
      await screen.findByText("Edit Notice", { selector: "h1" });
      expect(buttonNames()).toEqual(["Save Changes", "Save Changes"]);
      await userEvent.click(screen.getAllByRole("button", { name: "Save Changes" })[0]);
      await waitFor(() => expect(patches()).toHaveLength(1));
      expect(patches()[0]).toMatchObject({ status: "ARCHIVED" });
    });
  });

  describe("unpublishing", () => {
    it("asks before a published notice is moved to Draft, and stops if declined", async () => {
      const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
      renderEditor("n1");
      await screen.findByTestId("posted-on-fixed");

      await userEvent.selectOptions(screen.getByLabelText("Status"), "DRAFT");
      await userEvent.click(screen.getAllByRole("button", { name: "Save Changes" })[0]);

      await waitFor(() => expect(confirm).toHaveBeenCalledWith(UNPUBLISH_CONFIRM_MESSAGE));
      expect(patches()).toHaveLength(0);
    });

    it("saves as archived once confirmed", async () => {
      vi.spyOn(window, "confirm").mockReturnValue(true);
      renderEditor("n1");
      await screen.findByTestId("posted-on-fixed");

      await userEvent.selectOptions(screen.getByLabelText("Status"), "ARCHIVED");
      await userEvent.click(screen.getAllByRole("button", { name: "Save Changes" })[0]);

      await waitFor(() => expect(patches()).toHaveLength(1));
      expect(patches()[0]).toMatchObject({ status: "ARCHIVED", isPinned: false });
    });

    it("does not ask when a published notice is saved as published", async () => {
      const confirm = vi.spyOn(window, "confirm");
      renderEditor("n1");
      await screen.findByTestId("posted-on-fixed");
      await userEvent.click(screen.getAllByRole("button", { name: "Save Changes" })[0]);
      await waitFor(() => expect(patches()).toHaveLength(1));
      expect(confirm).not.toHaveBeenCalled();
    });
  });

  describe("Preview", () => {
    it("shows the popup with the unsaved form values, without saving", async () => {
      renderEditor("n1");
      const title = await screen.findByLabelText(/Notice Title/);
      fireEvent.change(title, { target: { value: "Unsaved new title" } });
      fireEvent.change(screen.getByLabelText("Reference / Notice No."), { target: { value: "IRD/99" } });

      await userEvent.click(screen.getAllByRole("button", { name: "Preview" })[0]);

      const modal = await screen.findByTestId("notice-modal");
      expect(within(modal).getByText("Preview, not yet published")).toBeInTheDocument();
      expect(within(modal).getByRole("heading", { name: "Unsaved new title" })).toBeInTheDocument();
      expect(within(modal).getByTestId("notice-meta")).toHaveTextContent("Ref: IRD/99");
      expect(within(modal).getAllByTestId("authority-pill")[0]).toHaveTextContent("IRD");
      expect(await within(modal).findByTestId("pdf-viewer")).toHaveTextContent("/n.pdf");
      expect(within(modal).queryByRole("button", { name: /Next notice/ })).toBeNull();
      expect(within(modal).queryByRole("button", { name: "Copy link" })).toBeNull();
      expect(patches()).toHaveLength(0);

      await userEvent.click(within(modal).getByRole("button", { name: /Back to edit/ }));
      await waitFor(() => expect(screen.queryByTestId("notice-modal")).toBeNull());
      expect(screen.getByLabelText(/Notice Title/)).toHaveValue("Unsaved new title");
    });
  });
});
