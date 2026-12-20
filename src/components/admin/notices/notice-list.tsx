"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  Megaphone,
  MoreVertical,
  Pencil,
  Pin,
  Plus,
  SearchX,
  Trash2,
} from "lucide-react";
import Spinner from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NOTICE_FORMAT_BADGE } from "@/lib/notices";
import { adToBs, formatAdDate, formatKathmanduDateTime, kathmanduDateOf } from "@/lib/nepali-date";
import type { AdminNoticeSummary } from "@/types/notice";
import { NoticeFormatBadge, NoticeStatusPill } from "./notice-badges";

export interface NoticeRowActions {
  /** Id of the row whose action is in flight; its controls are disabled. */
  pendingId: string | null;
  onTogglePin: (notice: AdminNoticeSummary) => void;
  onArchive: (notice: AdminNoticeSummary) => void;
  onRestore: (notice: AdminNoticeSummary) => void;
  onDelete: (notice: AdminNoticeSummary) => void;
}

interface NoticeListProps extends NoticeRowActions {
  notices: AdminNoticeSummary[];
}

/** Effectively pinned rows first; otherwise the API's order is kept. */
export function orderPinnedFirst(notices: AdminNoticeSummary[]): AdminNoticeSummary[] {
  return [
    ...notices.filter((notice) => notice.isEffectivelyPinned),
    ...notices.filter((notice) => !notice.isEffectivelyPinned),
  ];
}

const editHref = (notice: AdminNoticeSummary) => `/admin/notices/${notice.id}/edit`;

function isArchived(notice: AdminNoticeSummary): boolean {
  return notice.displayStatus === "ARCHIVED";
}

function PinToggle({
  notice,
  pendingId,
  onTogglePin,
}: {
  notice: AdminNoticeSummary;
  pendingId: string | null;
  onTogglePin: (notice: AdminNoticeSummary) => void;
}) {
  const pinned = notice.isEffectivelyPinned;
  const archived = isArchived(notice);
  const pending = pendingId === notice.id;
  return (
    <button
      type="button"
      onClick={() => onTogglePin(notice)}
      disabled={archived || pending}
      aria-pressed={pinned}
      aria-label={pinned ? `Unpin ${notice.title}` : `Pin ${notice.title}`}
      title={archived ? "Archived notices cannot be pinned" : pinned ? "Unpin" : "Pin to top"}
      className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        pinned
          ? "bg-brand-teal text-white hover:bg-brand-teal-dark"
          : "text-gray-400 hover:bg-brand-teal/10 hover:text-brand-teal"
      }`}
    >
      {pending ? (
        <Spinner size={14} />
      ) : (
        <Pin size={15} fill={pinned ? "currentColor" : "none"} aria-hidden="true" />
      )}
    </button>
  );
}

function ReleasedDate({ releasedOn }: { releasedOn: string }) {
  const bs = adToBs(releasedOn);
  return (
    <div className="tabular-nums">
      <div className="text-sm text-brand-navy">{formatAdDate(releasedOn)}</div>
      {bs && <div className="text-xs text-gray-400">{bs.label} BS</div>}
    </div>
  );
}

function PostedDate({ postedAt }: { postedAt: string | null }) {
  const date = postedAt ? kathmanduDateOf(postedAt) : null;
  if (!postedAt || !date) return <span className="text-sm text-gray-400">—</span>;
  const time = formatKathmanduDateTime(postedAt).split(", ")[1] ?? "";
  return (
    <div className="tabular-nums">
      <div className="text-sm text-gray-600">{formatAdDate(date)}</div>
      <div className="text-xs text-gray-400">{time}</div>
    </div>
  );
}

const HEAD = "px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500";

export default function NoticeList({
  notices,
  pendingId,
  onTogglePin,
  onArchive,
  onRestore,
  onDelete,
}: NoticeListProps) {
  const router = useRouter();
  const rows = orderPinnedFirst(notices);

  return (
    <>
      {/* md and up: table */}
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className={`${HEAD} w-14`}>Pin</TableHead>
              <TableHead className={`${HEAD} min-w-[360px]`}>Title</TableHead>
              <TableHead className={HEAD}>Type</TableHead>
              <TableHead className={HEAD}>Authority</TableHead>
              <TableHead className={HEAD}>Released on</TableHead>
              <TableHead className={HEAD}>Posted on</TableHead>
              <TableHead className={HEAD}>Status</TableHead>
              <TableHead className={`${HEAD} text-right`}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((notice) => {
              const pending = pendingId === notice.id;
              const archived = isArchived(notice);
              return (
                <TableRow
                  key={notice.id}
                  data-testid="notice-row"
                  data-pinned={notice.isEffectivelyPinned || undefined}
                  className={notice.isEffectivelyPinned ? "bg-[#E6F4F0]/60 hover:bg-[#E6F4F0]" : undefined}
                >
                  <TableCell className="px-4 py-4 align-middle">
                    <PinToggle notice={notice} pendingId={pendingId} onTogglePin={onTogglePin} />
                  </TableCell>
                  <TableCell className="min-w-[360px] whitespace-normal px-4 py-4 align-middle">
                    <Link
                      href={editHref(notice)}
                      className="text-sm font-medium text-brand-navy hover:text-brand-teal"
                    >
                      {notice.title}
                    </Link>
                    {notice.referenceNo && (
                      <p className="mt-1 text-xs text-gray-400">Ref: {notice.referenceNo}</p>
                    )}
                  </TableCell>
                  <TableCell className="px-4 py-4 align-middle">
                    <NoticeFormatBadge format={notice.format} />
                  </TableCell>
                  <TableCell
                    className="px-4 py-4 align-middle text-sm text-gray-600"
                    title={notice.authority?.name}
                  >
                    {notice.authority?.shortName ?? "—"}
                  </TableCell>
                  <TableCell className="px-4 py-4 align-middle">
                    <ReleasedDate releasedOn={notice.releasedOn} />
                  </TableCell>
                  <TableCell className="px-4 py-4 align-middle">
                    <PostedDate postedAt={notice.postedAt} />
                  </TableCell>
                  <TableCell className="px-4 py-4 align-middle">
                    <NoticeStatusPill status={notice.displayStatus} />
                  </TableCell>
                  <TableCell className="px-4 py-4 text-right align-middle">
                    <div className="flex items-center justify-end gap-1">
                      <Link
                        href={editHref(notice)}
                        aria-label={`Edit ${notice.title}`}
                        title="Edit"
                        className="inline-flex h-8 w-8 items-center justify-center rounded text-gray-400 transition-colors hover:text-brand-teal"
                      >
                        <Pencil size={16} />
                      </Link>
                      <button
                        type="button"
                        onClick={() => (archived ? onRestore(notice) : onArchive(notice))}
                        disabled={pending}
                        aria-label={`${archived ? "Restore" : "Archive"} ${notice.title}`}
                        title={archived ? "Restore to draft" : "Archive"}
                        className="inline-flex h-8 w-8 items-center justify-center rounded text-gray-400 transition-colors hover:text-brand-navy disabled:opacity-50"
                      >
                        {archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(notice)}
                        disabled={pending}
                        aria-label={`Delete ${notice.title}`}
                        title="Delete"
                        className="inline-flex h-8 w-8 items-center justify-center rounded text-gray-400 transition-colors hover:text-red-600 disabled:opacity-50"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Below md: stacked cards */}
      <ul className="divide-y divide-gray-100 md:hidden">
        {rows.map((notice) => {
          const FormatIcon = NOTICE_FORMAT_BADGE[notice.format].icon;
          const archived = isArchived(notice);
          const pending = pendingId === notice.id;
          const bs = adToBs(notice.releasedOn);
          return (
            <li
              key={notice.id}
              data-testid="notice-card"
              className={`flex gap-3 px-4 py-4 ${notice.isEffectivelyPinned ? "bg-[#E6F4F0]/60" : ""}`}
            >
              <span
                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${NOTICE_FORMAT_BADGE[notice.format].className}`}
                aria-label={NOTICE_FORMAT_BADGE[notice.format].label}
                role="img"
              >
                <FormatIcon size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <Link
                  href={editHref(notice)}
                  className="text-sm font-medium text-brand-navy hover:text-brand-teal"
                >
                  {notice.title}
                </Link>
                {notice.referenceNo && (
                  <p className="mt-0.5 text-xs text-gray-400">Ref: {notice.referenceNo}</p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {notice.authority && (
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                      {notice.authority.shortName}
                    </span>
                  )}
                  <NoticeStatusPill status={notice.displayStatus} />
                </div>
                <p className="mt-2 text-xs tabular-nums text-gray-500">
                  Released {formatAdDate(notice.releasedOn)}
                  {bs && <span className="text-gray-400"> · {bs.label} BS</span>}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-center gap-1">
                <PinToggle notice={notice} pendingId={pendingId} onTogglePin={onTogglePin} />
                <DropdownMenu>
                  <DropdownMenuTrigger
                    disabled={pending}
                    aria-label={`More actions for ${notice.title}`}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 transition-colors hover:text-brand-navy disabled:opacity-50"
                  >
                    <MoreVertical size={16} />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem onClick={() => router.push(editHref(notice))}>
                      <Pencil size={16} />
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => (archived ? onRestore(notice) : onArchive(notice))}
                    >
                      {archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}
                      {archived ? "Restore to draft" : "Archive"}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onClick={() => onDelete(notice)}>
                      <Trash2 size={16} />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

interface NoticesEmptyStateProps {
  /** "none": no notice exists at all; "no-results": the filters hide them all. */
  variant: "none" | "no-results";
  onClearFilters?: () => void;
}

export function NoticesEmptyState({ variant, onClearFilters }: NoticesEmptyStateProps) {
  if (variant === "none") {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal">
          <Megaphone size={24} aria-hidden="true" />
        </span>
        <h2 className="font-serif text-xl font-bold text-brand-navy">No resource materials created yet</h2>
        <p className="max-w-sm text-sm text-gray-500">
          Notices and circulars you add here appear on the website&apos;s Resource Materials page.
        </p>
        <Link
          href="/admin/notices/new"
          className="mt-2 inline-flex items-center gap-2 rounded-md bg-brand-teal-dark px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-teal"
        >
          <Plus size={16} aria-hidden="true" />
          Create your first notice
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <SearchX size={28} className="text-gray-300" aria-hidden="true" />
      <p className="text-sm text-gray-500">No notices match your filters</p>
      {onClearFilters && (
        <button
          type="button"
          onClick={onClearFilters}
          className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-brand-navy transition-colors hover:bg-gray-50"
        >
          Clear filters
        </button>
      )}
    </div>
  );
}
