"use client";

import type { ReactNode } from "react";
import { formatKathmanduDateTime } from "@/lib/nepali-date";
import type { AdminReaderPostState } from "@/types/reader-admin";

// Small pieces shared by the Readers and By post tabs.

export const HEAD_CLASS =
  "px-6 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500";
export const CELL_CLASS = "px-6 py-4 text-sm text-gray-500";

/** Nepal time, the same as the CSV export. */
export function formatReaderDate(iso: string | null): string {
  return iso ? formatKathmanduDateTime(iso) : "—";
}

function Badge({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${className}`}
    >
      {children}
    </span>
  );
}

export function NewsletterBadge({ subscribed }: { subscribed: boolean }) {
  return subscribed ? (
    <Badge className="border-brand-teal/20 bg-brand-teal/10 text-brand-teal">
      Subscriber
    </Badge>
  ) : (
    <Badge className="border-gray-200 bg-gray-100 text-gray-500">No</Badge>
  );
}

/**
 * What changed about a post since it was read: reading history keeps posts
 * that were later unpublished, unlocked or moved to the trash.
 */
export function PostStateBadges({ post }: { post: AdminReaderPostState }) {
  const badges: ReactNode[] = [];
  if (post.trashed) {
    badges.push(
      <Badge key="trash" className="border-red-200 bg-red-50 text-red-700">
        In trash
      </Badge>,
    );
  }
  if (post.status === "DRAFT") {
    badges.push(
      <Badge key="draft" className="border-amber-200 bg-amber-100 text-amber-700">
        Unpublished
      </Badge>,
    );
  }
  if (post.status === "ARCHIVED") {
    badges.push(
      <Badge key="archived" className="border-gray-200 bg-gray-100 text-gray-600">
        Archived
      </Badge>,
    );
  }
  if (!post.requiresLogin) {
    badges.push(
      <Badge key="unlocked" className="border-gray-200 bg-gray-100 text-gray-600">
        No longer locked
      </Badge>,
    );
  }
  if (badges.length === 0) return null;
  return <span className="ml-2 inline-flex flex-wrap gap-1 align-middle">{badges}</span>;
}

/** Hands a downloaded file to the browser under the given name. */
export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoked on the next tick, after the click has started the download.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
