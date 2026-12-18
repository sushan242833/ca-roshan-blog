"use client";

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Download,
  ExternalLink,
  Link2,
  MoreVertical,
  Printer,
  Share2,
  X,
} from "lucide-react";
import { DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SITE_URL } from "@/config/site.config";
import { noticeDownloadUrl, noticeFileUrl, noticeShareUrl } from "@/lib/notices";
import type { NoticeDetail } from "@/types/notice";
import {
  NoticeAuthorityPill,
  NoticeFormatBadge,
  NoticePinnedBadge,
} from "./notice-badges";
import { releasedOnInline } from "./notice-dates";
import NoticeImageViewer from "./notice-image-viewer";
import NoticePdfBody from "./notice-pdf-body";
import NoticeTextBody from "./notice-text-body";

/** A notice as the popup shows it. */
export interface ModalNotice extends NoticeDetail {
  previousSlug?: string | null;
  nextSlug?: string | null;
  /** Text content already sanitised on the server, when it was rendered there. */
  html?: string;
}

export type NoticeModalState =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "error" }
  | { status: "ready"; notice: ModalNotice };

export type NoticeModalMode = "public" | "preview";

export interface NoticeModalPanelProps {
  state: NoticeModalState;
  mode?: NoticeModalMode;
  onClose: () => void;
  onNavigate?: (slug: string) => void;
  onRetry?: () => void;
  /** Inside a base-ui Dialog (title wired for a11y) or the server-rendered copy. */
  inDialog: boolean;
}

// The sanitiser only loads when a Text notice fetched in the browser opens.
const NoticeTextSanitized = dynamic(() => import("./notice-text-sanitized"), {
  loading: () => <BodySkeleton />,
});

const ICON_BUTTON =
  "flex h-9 w-9 items-center justify-center rounded-md text-gray-500 transition-colors hover:bg-gray-100 hover:text-brand-navy";
const NAV_LINK =
  "inline-flex items-center gap-1.5 text-sm font-medium text-gray-700 transition-colors hover:text-brand-teal disabled:cursor-not-allowed disabled:text-gray-300";

function useNoticeShare(notice: ModalNotice | null) {
  const url = notice ? noticeShareUrl(SITE_URL, notice.slug) : "";

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy the link.");
    }
  }

  async function share() {
    if (!notice) return;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: notice.title, url });
        return;
      } catch (err) {
        // Cancelled by the user: nothing to do.
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    await copyLink();
  }

  return { url, copyLink, share };
}

function fileLinks(notice: ModalNotice) {
  if (notice.format === "TEXT" || !notice.media) return null;
  return {
    open: noticeFileUrl(notice.media),
    download: noticeDownloadUrl(notice.media),
  };
}

function metaParts(notice: ModalNotice): string[] {
  const parts = [releasedOnInline(notice.releasedOn)];
  if (notice.referenceNo) parts.push(`Ref: ${notice.referenceNo}`);
  return parts;
}

function Badges({ notice }: { notice: ModalNotice }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <NoticeFormatBadge format={notice.format} />
      <NoticeAuthorityPill authority={notice.authority} />
      {notice.isPinned && <NoticePinnedBadge />}
    </div>
  );
}

function BodySkeleton() {
  return (
    <div className="space-y-3 px-5 py-6 md:px-8" aria-hidden="true">
      {[100, 92, 96, 70, 88, 60].map((width, index) => (
        <div key={index} className="h-4 animate-pulse rounded bg-gray-100" style={{ width: `${width}%` }} />
      ))}
    </div>
  );
}

function LoadingState() {
  return (
    <div className="flex-1 animate-pulse" role="status" aria-label="Loading notice">
      <div className="space-y-4 border-b border-gray-200 px-5 py-5 md:px-8">
        <div className="flex gap-2">
          <div className="h-5 w-14 rounded-full bg-gray-100" />
          <div className="h-5 w-12 rounded-full bg-gray-100" />
        </div>
        <div className="h-7 w-3/4 rounded bg-gray-100" />
        <div className="h-4 w-1/2 rounded bg-gray-100" />
      </div>
      <BodySkeleton />
      <div className="mx-5 mb-6 h-64 rounded-lg bg-gray-100 md:mx-8" />
    </div>
  );
}

function Message({
  title,
  text,
  onClose,
  onRetry,
}: {
  title: string;
  text: string;
  onClose: () => void;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <p className="font-serif text-xl font-bold text-brand-navy">{title}</p>
      <p className="max-w-sm text-sm text-gray-500">{text}</p>
      <div className="mt-2 flex gap-3">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-md border border-gray-300 px-4 py-2 text-sm font-semibold text-brand-navy hover:border-brand-teal hover:text-brand-teal"
          >
            Try again
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="rounded-md bg-brand-teal px-4 py-2 text-sm font-semibold text-white hover:bg-brand-teal-dark"
        >
          Close
        </button>
      </div>
    </div>
  );
}

function NoticeBody({ notice }: { notice: ModalNotice }) {
  if (notice.format === "TEXT") {
    return notice.html !== undefined ? (
      <NoticeTextBody html={notice.html} attachments={notice.attachments} />
    ) : (
      <NoticeTextSanitized content={notice.content} attachments={notice.attachments} />
    );
  }
  if (!notice.media) {
    return <p className="px-6 py-12 text-center text-sm text-gray-500">The file is not available.</p>;
  }
  if (notice.format === "IMAGE") {
    return <NoticeImageViewer media={notice.media} title={notice.title} />;
  }
  return (
    <NoticePdfBody
      fileUrl={noticeFileUrl(notice.media)}
      downloadUrl={noticeDownloadUrl(notice.media)}
      title={notice.title}
    />
  );
}

/**
 * Everything inside the popup. Rendered both in the base-ui Dialog and, for a
 * deep link, as the server-rendered overlay, so the two look identical.
 */
export default function NoticeModalPanel({
  state,
  mode = "public",
  onClose,
  onNavigate,
  onRetry,
  inDialog,
}: NoticeModalPanelProps) {
  const notice = state.status === "ready" ? state.notice : null;
  const isPreview = mode === "preview";
  const { copyLink, share } = useNoticeShare(notice);
  const [menuOpen, setMenuOpen] = useState(false);
  const links = notice ? fileLinks(notice) : null;
  const canPrint = notice?.format === "TEXT";

  function title(className: string, children: ReactNode) {
    return inDialog ? (
      <DialogTitle className={className}>{children}</DialogTitle>
    ) : (
      <h2 className={className}>{children}</h2>
    );
  }

  // The menu closes first; the toast follows once it has gone.
  function fromMenu(action: () => void) {
    setMenuOpen(false);
    window.setTimeout(action, 0);
  }

  const closeButton = (
    <button type="button" onClick={onClose} className={ICON_BUTTON} aria-label="Close">
      <X size={18} />
    </button>
  );

  const desktopActions = notice && (
    <div data-print-hide className="flex shrink-0 items-center gap-0.5">
      {!isPreview && (
        <>
          <button type="button" onClick={() => void copyLink()} className={ICON_BUTTON} aria-label="Copy link" title="Copy link">
            <Link2 size={17} />
          </button>
          <button type="button" onClick={() => void share()} className={ICON_BUTTON} aria-label="Share" title="Share">
            <Share2 size={17} />
          </button>
        </>
      )}
      {links && (
        <>
          <a href={links.download} download className={ICON_BUTTON} aria-label="Download" title="Download">
            <Download size={17} />
          </a>
          <a href={links.open} target="_blank" rel="noopener noreferrer" className={ICON_BUTTON} aria-label="Open in new tab" title="Open in new tab">
            <ExternalLink size={17} />
          </a>
        </>
      )}
      {canPrint && (
        <button type="button" onClick={() => window.print()} className={ICON_BUTTON} aria-label="Print" title="Print">
          <Printer size={17} />
        </button>
      )}
      {closeButton}
    </div>
  );

  const previousSlug = notice?.previousSlug ?? null;
  const nextSlug = notice?.nextSlug ?? null;
  const showNav = Boolean(notice) && !isPreview && Boolean(onNavigate);

  return (
    <div data-notice-print-root className="flex min-h-0 flex-1 flex-col bg-white">
      {isPreview && (
        <div
          data-print-hide
          className="flex items-center justify-between gap-3 bg-amber-50 px-5 py-2.5 text-sm text-amber-900 md:rounded-t-xl md:px-8"
        >
          <span className="font-medium">Preview, not yet published</span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-white px-3 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
          >
            <ArrowLeft size={13} aria-hidden="true" />
            Back to edit
          </button>
        </div>
      )}

      {/* Mobile: sticky header with a short title and an overflow menu. */}
      <div
        data-print-hide
        className="sticky top-0 z-20 flex items-center gap-2 border-b border-gray-200 bg-white px-2 py-2 md:hidden"
      >
        {closeButton}
        <p className="min-w-0 flex-1 truncate text-base font-semibold text-brand-navy">
          {notice?.title ?? "Notice"}
        </p>
        {notice && (!isPreview || links || canPrint) && (
          <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
            <DropdownMenuTrigger className={ICON_BUTTON} aria-label="More actions">
              <MoreVertical size={18} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {!isPreview && (
                <>
                  <DropdownMenuItem onClick={() => fromMenu(() => void copyLink())}>
                    <Link2 /> Copy link
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => fromMenu(() => void share())}>
                    <Share2 /> Share
                  </DropdownMenuItem>
                </>
              )}
              {links && (
                <>
                  <DropdownMenuItem render={<a href={links.download} download />}>
                    <Download /> Download
                  </DropdownMenuItem>
                  <DropdownMenuItem render={<a href={links.open} target="_blank" rel="noopener noreferrer" />}>
                    <ExternalLink /> Open in new tab
                  </DropdownMenuItem>
                </>
              )}
              {canPrint && (
                <DropdownMenuItem onClick={() => fromMenu(() => window.print())}>
                  <Printer /> Print
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Desktop header */}
      {notice ? (
        <div className="hidden border-b border-gray-200 px-8 pb-4 pt-5 md:block">
          <div className="flex items-start justify-between gap-4">
            <Badges notice={notice} />
            {desktopActions}
          </div>
          {title("mt-3 font-serif text-2xl font-bold leading-snug text-brand-navy", notice.title)}
          <p className="mt-2 text-sm text-gray-500" data-testid="notice-meta">
            {metaParts(notice).join(" · ")}
          </p>
        </div>
      ) : (
        <div data-print-hide className="hidden justify-end px-4 pt-3 md:flex">
          {closeButton}
        </div>
      )}

      {state.status === "loading" && <LoadingState />}
      {state.status === "missing" && (
        <Message
          title="This notice is no longer available"
          text="It may have been removed or archived."
          onClose={onClose}
        />
      )}
      {state.status === "error" && (
        <Message
          title="This notice could not be loaded"
          text="Please check your connection and try again."
          onClose={onClose}
          onRetry={onRetry}
        />
      )}

      {notice && (
        <div data-print-scroll className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
          {/* Mobile: badges, the full title and the dates on their own lines. */}
          <div className="space-y-3 border-b border-gray-200 px-5 py-5 md:hidden">
            <Badges notice={notice} />
            <p className="font-serif text-[22px] font-bold leading-snug text-brand-navy">{notice.title}</p>
            <div className="space-y-0.5 text-sm text-gray-500">
              {metaParts(notice).map((part) => (
                <p key={part}>{part}</p>
              ))}
            </div>
          </div>
          <NoticeBody notice={notice} />
        </div>
      )}

      {showNav && (
        <>
          <div data-print-hide className="hidden items-center justify-between border-t border-gray-200 px-8 py-3 md:flex">
            <button
              type="button"
              className={NAV_LINK}
              disabled={!previousSlug}
              onClick={() => previousSlug && onNavigate?.(previousSlug)}
            >
              <ArrowLeft size={15} aria-hidden="true" />
              Previous notice
            </button>
            <button
              type="button"
              className={NAV_LINK}
              disabled={!nextSlug}
              onClick={() => nextSlug && onNavigate?.(nextSlug)}
            >
              Next notice
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
          <div
            data-print-hide
            className="sticky bottom-0 grid grid-cols-2 gap-3 border-t border-gray-200 bg-white px-4 py-3 md:hidden"
          >
            <button
              type="button"
              disabled={!previousSlug}
              onClick={() => previousSlug && onNavigate?.(previousSlug)}
              className="rounded-md border border-gray-300 px-4 py-2.5 text-sm font-semibold text-brand-navy disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={!nextSlug}
              onClick={() => nextSlug && onNavigate?.(nextSlug)}
              className="rounded-md bg-brand-teal px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </>
      )}
    </div>
  );
}
