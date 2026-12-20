import { useEffect } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NoticeModal from "../notice-modal";
import type { NoticeModalState } from "../notice-modal-panel";
import { modalNotice } from "./fixtures";

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast: toastMock }));

// The real viewer needs pdf.js and a canvas; these tests drive its contract.
const pdf = vi.hoisted(() => ({
  supported: true,
  behaviour: "ok" as "ok" | "error" | "throw",
  props: [] as Record<string, unknown>[],
}));
vi.mock("../pdf-support", () => ({ isPdfViewerSupported: () => pdf.supported }));
vi.mock("../notice-pdf-viewer", () => ({
  default: function FakePdfViewer(props: { fileUrl: string; onError: () => void }) {
    pdf.props.push(props);
    useEffect(() => {
      if (pdf.behaviour === "error") props.onError();
    }, [props]);
    if (pdf.behaviour === "throw") throw new Error("pdf.js failed to initialise");
    return <div data-testid="pdf-viewer">{props.fileUrl}</div>;
  },
}));

const CLOUDINARY_PNG = "https://res.cloudinary.com/demo/image/upload/v17/notices/circular.png";

function renderModal(state: NoticeModalState, extra: { mode?: "public" | "preview" } = {}) {
  const onClose = vi.fn();
  const onNavigate = vi.fn();
  render(<NoticeModal open state={state} onClose={onClose} onNavigate={onNavigate} {...extra} />);
  return { onClose, onNavigate, modal: screen.getByTestId("notice-modal") };
}

beforeEach(() => {
  pdf.supported = true;
  pdf.behaviour = "ok";
  pdf.props = [];
  toastMock.success.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("NoticeModal formats", () => {
  it("PDF: renders the pdf.js viewer with the same-origin file URL, no iframe", async () => {
    const { modal } = renderModal({ status: "ready", notice: modalNotice() });
    expect(await within(modal).findByTestId("pdf-viewer")).toHaveTextContent("/files/v12/notices/vat.pdf");
    expect(modal.querySelector("iframe")).toBeNull();
    expect(within(modal).getByRole("heading", { name: "VAT return deadline extended" })).toBeInTheDocument();
    expect(within(modal).getByTestId("notice-meta")).toHaveTextContent(
      "Released on 12 Dec 2026 (26 Mangsir 2083 BS) · Ref: IRD/2083/45",
    );
    // Posted on is an admin-only date.
    expect(within(modal).queryByText(/Posted on/)).toBeNull();
    expect(within(modal).getByRole("link", { name: "Download" })).toHaveAttribute("download");
  });

  it("IMAGE: Cloudinary-optimised image; full size and download use the original file", () => {
    const { modal } = renderModal({
      status: "ready",
      notice: modalNotice({
        format: "IMAGE",
        media: { id: "m2", url: CLOUDINARY_PNG, mimeType: "image/png", size: 5000, originalName: "circular.png" },
      }),
    });
    const img = within(modal).getByRole("img", { name: "VAT return deadline extended" });
    expect(img.getAttribute("src")).toMatch(/\/upload\/f_auto,q_auto,w_\d+\/v17\/notices\/circular\.png$/);
    expect(within(modal).getByRole("link", { name: /View full size/ })).toHaveAttribute("href", CLOUDINARY_PNG);
    expect(within(modal).getByRole("link", { name: "Download" })).toHaveAttribute(
      "href",
      "https://res.cloudinary.com/demo/image/upload/fl_attachment/v17/notices/circular.png",
    );
    expect(within(modal).getByRole("link", { name: "Open in new tab" })).toHaveAttribute("href", CLOUDINARY_PNG);
  });

  it("TEXT: sanitised content, scrollable tables and attachment chips", async () => {
    const { modal } = renderModal({
      status: "ready",
      notice: modalNotice({
        format: "TEXT",
        media: null,
        content:
          '<p>Filing opens on Monday.</p><script>alert(1)</script><table><tr><td>Cell</td></tr></table>',
        attachments: [
          { id: "a1", url: "/uploads/notices/form.pdf", mimeType: "application/pdf", size: 2048, originalName: "form.pdf" },
        ],
      }),
    });
    const text = await within(modal).findByTestId("notice-text");
    expect(text).toHaveTextContent("Filing opens on Monday.");
    expect(text.querySelector("script")).toBeNull();
    expect(text.querySelector("table")?.parentElement).toHaveClass("table-scroll");
    const attachments = within(modal).getByRole("region", { name: "Attachments" });
    expect(within(attachments).getByText("form.pdf")).toBeInTheDocument();
    expect(within(modal).getByRole("button", { name: "Print" })).toBeInTheDocument();
  });
});

describe("NoticeModal actions", () => {
  it("copies /resource-materials?n=<slug> as the share link", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const { modal } = renderModal({ status: "ready", notice: modalNotice() });

    fireEvent.click(within(modal).getByRole("button", { name: "Copy link" }));
    await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith("Link copied"));
    expect(writeText.mock.calls[0][0]).toMatch(/^https?:\/\/[^/]+\/resource-materials\?n=vat-return-deadline$/);
  });

  it("disables Previous at the start and Next at the end", () => {
    const first = renderModal({ status: "ready", notice: modalNotice({ previousSlug: null }) });
    expect(within(first.modal).getByRole("button", { name: /Previous notice/ })).toBeDisabled();
    fireEvent.click(within(first.modal).getByRole("button", { name: /Next notice/ }));
    expect(first.onNavigate).toHaveBeenCalledWith("newer-notice");
  });

  it("disables Next at the end (mobile buttons too)", () => {
    const { modal, onNavigate } = renderModal({ status: "ready", notice: modalNotice({ nextSlug: null }) });
    expect(within(modal).getByRole("button", { name: /Next notice/ })).toBeDisabled();
    expect(within(modal).getByRole("button", { name: "Next" })).toBeDisabled();
    fireEvent.click(within(modal).getByRole("button", { name: "Previous" }));
    expect(onNavigate).toHaveBeenCalledWith("older-notice");
  });

  it("shows the 404 state", () => {
    const { modal, onClose } = renderModal({ status: "missing" });
    expect(within(modal).getByText("This notice is no longer available")).toBeInTheDocument();
    const closeButtons = within(modal).getAllByRole("button", { name: "Close" });
    fireEvent.click(closeButtons[closeButtons.length - 1]);
    expect(onClose).toHaveBeenCalled();
  });

  it("shows a loading skeleton", () => {
    const { modal } = renderModal({ status: "loading" });
    expect(within(modal).getByRole("status", { name: "Loading notice" })).toBeInTheDocument();
  });

  it("mobile sheet: sticky header with the title, overflow menu and Previous/Next", async () => {
    const { modal } = renderModal({ status: "ready", notice: modalNotice() });
    fireEvent.click(within(modal).getByRole("button", { name: "More actions" }));
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByRole("menuitem", { name: /Copy link/ })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: /Download/ })).toBeInTheDocument();
    expect(within(modal).getByRole("button", { name: "Previous" })).toBeInTheDocument();
  });
});

describe("PDF fallback, never a blank area", () => {
  it("shows Open full PDF / Download PDF when the browser is unsupported", async () => {
    pdf.supported = false;
    const { modal } = renderModal({ status: "ready", notice: modalNotice() });
    const fallback = within(modal).getByTestId("pdf-fallback");
    expect(within(fallback).getByRole("link", { name: /Open full PDF/ })).toHaveAttribute(
      "href",
      "/files/v12/notices/vat.pdf",
    );
    expect(within(fallback).getByRole("link", { name: /Download PDF/ })).toHaveAttribute("download");
    expect(pdf.props).toHaveLength(0);
  });

  it("falls back when pdf.js reports a load error", async () => {
    pdf.behaviour = "error";
    const { modal } = renderModal({ status: "ready", notice: modalNotice() });
    expect(await within(modal).findByTestId("pdf-fallback")).toBeInTheDocument();
    expect(within(modal).queryByTestId("pdf-viewer")).toBeNull();
  });

  it("falls back when pdf.js throws while initialising", async () => {
    pdf.behaviour = "throw";
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { modal } = renderModal({ status: "ready", notice: modalNotice() });
    expect(await within(modal).findByTestId("pdf-fallback")).toBeInTheDocument();
  });
});

describe("preview mode", () => {
  it("shows the banner and Back to edit, and hides share and prev/next", () => {
    const { modal, onClose } = renderModal({ status: "ready", notice: modalNotice() }, { mode: "preview" });
    expect(within(modal).getByText("Preview, not yet published")).toBeInTheDocument();
    expect(within(modal).queryByRole("button", { name: "Copy link" })).toBeNull();
    expect(within(modal).queryByRole("button", { name: "Share" })).toBeNull();
    expect(within(modal).queryByRole("button", { name: /Next notice/ })).toBeNull();
    fireEvent.click(within(modal).getByRole("button", { name: /Back to edit/ }));
    expect(onClose).toHaveBeenCalled();
  });
});
