import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiRequestError } from "@/lib/api";
import { noticeTextHtml } from "../notice-text-html";
import NoticeModalHost from "../notice-modal-host";
import { openNotice } from "../notice-url-state";
import { modalNotice } from "./fixtures";

// useSearchParams follows window.location, as Next.js does for history calls.
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const fetchMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/notices", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/notices")>()),
  fetchPublicNotice: fetchMock,
}));
vi.mock("../pdf-support", () => ({ isPdfViewerSupported: () => true }));
vi.mock("../notice-pdf-viewer", () => ({ default: () => <div data-testid="pdf-viewer" /> }));

/** Re-renders the host whenever the History API changes the URL. */
function renderHost(props: Parameters<typeof NoticeModalHost>[0] = {}) {
  const utils = render(<NoticeModalHost {...props} />);
  const rerender = () => utils.rerender(<NoticeModalHost {...props} />);
  return { ...utils, rerender };
}

beforeEach(() => {
  window.history.replaceState(null, "", "/resource-materials?page=2");
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (slug: string) =>
    modalNotice({ slug, title: `Notice ${slug}`, previousSlug: "prev-slug", nextSlug: "next-slug" }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("NoticeModalHost and the URL", () => {
  it("renders nothing without ?n=", () => {
    renderHost();
    expect(screen.queryByTestId("notice-modal")).toBeNull();
  });

  it("opening sets ?n= with pushState, keeping the page, and fetches the notice live", async () => {
    const push = vi.spyOn(window.history, "pushState");
    const { rerender } = renderHost();
    act(() => openNotice("vat-return-deadline"));
    expect(push).toHaveBeenCalledWith(null, "", "/resource-materials?page=2&n=vat-return-deadline");
    rerender();

    const modal = await screen.findByTestId("notice-modal");
    expect(await within(modal).findByRole("heading", { name: "Notice vat-return-deadline" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "vat-return-deadline",
      expect.objectContaining({ live: true }),
    );
  });

  it("previous/next replace the history entry; close goes back to the page", async () => {
    const replace = vi.spyOn(window.history, "replaceState");
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {
      window.history.replaceState(null, "", "/resource-materials?page=2");
    });
    const { rerender } = renderHost();
    act(() => openNotice("first"));
    rerender();
    const modal = await screen.findByTestId("notice-modal");
    await within(modal).findByRole("heading", { name: "Notice first" });

    fireEvent.click(within(modal).getByRole("button", { name: /Next notice/ }));
    expect(replace).toHaveBeenLastCalledWith(null, "", "/resource-materials?page=2&n=next-slug");
    rerender();
    expect(await screen.findByRole("heading", { name: "Notice next-slug" })).toBeInTheDocument();

    fireEvent.click(within(screen.getByTestId("notice-modal")).getAllByRole("button", { name: "Close" })[0]);
    expect(back).toHaveBeenCalledTimes(1);
    rerender();
    await waitFor(() => expect(screen.queryByTestId("notice-modal")).toBeNull());
    expect(window.location.search).toBe("?page=2");
  });

  it("closing a shared link removes ?n= in place", async () => {
    window.history.replaceState(null, "", "/resource-materials?n=shared");
    const replace = vi.spyOn(window.history, "replaceState");
    const back = vi.spyOn(window.history, "back");
    renderHost();
    const modal = await screen.findByTestId("notice-modal");
    await within(modal).findByRole("heading", { name: "Notice shared" });
    fireEvent.click(within(modal).getAllByRole("button", { name: "Close" })[0]);
    expect(back).not.toHaveBeenCalled();
    expect(replace).toHaveBeenLastCalledWith(null, "", "/resource-materials");
  });

  it("shows the 404 state when the notice is gone", async () => {
    window.history.replaceState(null, "", "/resource-materials?n=gone");
    fetchMock.mockRejectedValue(new ApiRequestError("Not found", 404));
    renderHost();
    expect(await screen.findByText("This notice is no longer available")).toBeInTheDocument();
  });
});

describe("deep link /resource-materials?n=<slug>", () => {
  const TEXT_NOTICE = modalNotice({
    slug: "filing-guidance",
    title: "Filing guidance for FY 2082/83",
    format: "TEXT",
    media: null,
    content: "<p>Returns must be filed through the taxpayer portal.</p>",
  });
  const initialNotice = { ...TEXT_NOTICE, html: noticeTextHtml(TEXT_NOTICE.content) };

  it("server-rendered markup contains the notice title and its Text content", () => {
    window.history.replaceState(null, "", "/resource-materials?n=filing-guidance");
    const html = renderToString(<NoticeModalHost initialNotice={initialNotice} />);
    expect(html).toContain('data-testid="notice-modal-static"');
    expect(html).toContain('role="dialog"');
    expect(html).toContain("Filing guidance for FY 2082/83");
    expect(html).toContain("Returns must be filed through the taxpayer portal.");
  });

  it("hydrates into the dialog without a gap, then moves focus into it", async () => {
    window.history.replaceState(null, "", "/resource-materials?n=filing-guidance");
    const container = document.createElement("div");
    container.innerHTML = renderToString(<NoticeModalHost initialNotice={initialNotice} />);
    document.body.appendChild(container);
    const staticFrame = container.querySelector('[data-testid="notice-modal-static"] [role="dialog"]');
    expect(staticFrame).not.toBeNull();

    const consoleError = vi.spyOn(console, "error");
    const recoverable = vi.fn();
    let root: Root | undefined;
    await act(async () => {
      root = hydrateRoot(container, <NoticeModalHost initialNotice={initialNotice} />, {
        onRecoverableError: recoverable,
      });
    });
    // No hydration mismatch: the server markup matched the first client render.
    expect(recoverable).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();

    const modal = await screen.findByTestId("notice-modal");
    // Same frame classes, so the hand-off is invisible; the static copy is gone.
    expect(modal.className).toContain(staticFrame!.className.split(" ").slice(0, 6).join(" "));
    await waitFor(() => expect(container.querySelector('[data-testid="notice-modal-static"]')).toBeNull());
    expect(within(modal).getByText("Returns must be filed through the taxpayer portal.")).toBeInTheDocument();
    await waitFor(() => expect(modal.contains(document.activeElement)).toBe(true));
    // The server's copy was used: no refetch.
    expect(fetchMock).not.toHaveBeenCalled();

    act(() => root?.unmount());
    container.remove();
  });
});
