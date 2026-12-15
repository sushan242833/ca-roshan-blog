"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, ChevronDown, FilePen, Megaphone, Pin, Plus, Search } from "lucide-react";
import FormMessage from "@/components/ui/form-message";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/components/providers/auth-provider";
import { getPageNumbers } from "@/components/blogs/pagination";
import { ApiRequestError } from "@/lib/api";
import {
  ADMIN_NOTICES_PER_PAGE,
  MIN_SEARCH_LENGTH,
  SEARCH_DEBOUNCE_MS,
} from "@/lib/constants";
import { NOTICE_API, NOTICE_FORMAT_FILTERS, NOTICE_TABS, isNoticeAdminTab } from "@/lib/notices";
import { queryKeys, type NoticeListFilters } from "@/lib/query-keys";
import type {
  AdminNoticeListResponse,
  AdminNoticeSummary,
  NoticeAdminTab,
  NoticeAuthority,
  NoticeStats,
  PinLimitDetail,
} from "@/types/notice";
import NoticeDeleteDialog from "./notice-delete-dialog";
import NoticeList, { NoticesEmptyState } from "./notice-list";
import PinLimitDialog, { pinLimitDetails } from "./pin-limit-dialog";
import { useNoticeActions } from "./use-notice-actions";

const FORMAT_VALUES = new Set(["pdf", "image", "text"]);

function appliedSearch(input: string): string {
  const trimmed = input.trim();
  return trimmed.length >= MIN_SEARCH_LENGTH ? trimmed : "";
}

function readFilters(params: URLSearchParams): NoticeListFilters {
  const tab = params.get("tab");
  const format = params.get("format") ?? "";
  return {
    tab: isNoticeAdminTab(tab) ? tab : "all",
    search: appliedSearch(params.get("search") ?? ""),
    format: FORMAT_VALUES.has(format) ? format : "",
    authority: params.get("authority") ?? "",
    page: Math.max(1, parseInt(params.get("page") ?? "1", 10) || 1),
  };
}

function toQueryString(filters: NoticeListFilters, includeLimit: boolean): string {
  const params = new URLSearchParams();
  if (filters.tab !== "all") params.set("tab", filters.tab);
  if (filters.search) params.set("search", filters.search);
  if (filters.format) params.set("format", filters.format);
  if (filters.authority) params.set("authority", filters.authority);
  if (filters.page > 1 || includeLimit) params.set("page", String(filters.page));
  if (includeLimit) params.set("limit", String(ADMIN_NOTICES_PER_PAGE));
  return params.toString();
}

const STAT_CARDS: {
  key: keyof NoticeStats;
  label: string;
  icon: typeof Megaphone;
  iconClass: string;
}[] = [
  { key: "total", label: "Total Notices", icon: Megaphone, iconClass: "bg-blue-50 text-blue-700" },
  { key: "published", label: "Published", icon: CheckCircle2, iconClass: "bg-green-50 text-green-700" },
  { key: "pinned", label: "Pinned", icon: Pin, iconClass: "bg-brand-teal/10 text-brand-teal" },
  { key: "draft", label: "Drafts", icon: FilePen, iconClass: "bg-gray-100 text-gray-600" },
];

const selectClass =
  "h-9 w-full appearance-none rounded-md border border-gray-200 bg-white pl-3 pr-10 text-sm text-gray-700 focus:border-brand-teal focus:outline-none focus:ring-1 focus:ring-brand-teal";

// The browser's own arrow sits against the edge; this one leaves a gap.
function SelectChevron() {
  return (
    <ChevronDown
      size={16}
      aria-hidden="true"
      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
    />
  );
}

interface PinLimitState {
  notice: AdminNoticeSummary;
  details: PinLimitDetail[];
  /** Re-mounts the dialog when a retry returns a fresh list. */
  attempt: number;
}

function NoticesManagerInner() {
  const searchParams = useSearchParams();
  const { authedFetch } = useAuth();
  const actions = useNoticeActions();

  const [filters, setFilters] = useState<NoticeListFilters>(() =>
    readFilters(new URLSearchParams(searchParams.toString())),
  );
  const [searchInput, setSearchInput] = useState(() => searchParams.get("search") ?? "");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminNoticeSummary | null>(null);
  const [pinLimit, setPinLimit] = useState<PinLimitState | null>(null);

  // Keep the URL in step so a refresh restores the same view.
  useEffect(() => {
    const qs = toQueryString(filters, false);
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [filters]);

  // Debounced search; under MIN_SEARCH_LENGTH characters means "no search".
  useEffect(() => {
    const next = appliedSearch(searchInput);
    if (next === filters.search) return;
    const handle = setTimeout(() => {
      setFilters((current) => ({ ...current, search: next, page: 1 }));
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [searchInput, filters.search]);

  const listQuery = useQuery({
    queryKey: queryKeys.notices(filters),
    queryFn: () =>
      authedFetch<AdminNoticeListResponse>(`${NOTICE_API.list}?${toQueryString(filters, true)}`),
  });
  const statsQuery = useQuery({
    queryKey: queryKeys.noticeStats,
    queryFn: () => authedFetch<NoticeStats>(NOTICE_API.stats),
  });
  const authoritiesQuery = useQuery({
    queryKey: queryKeys.noticeAuthorities,
    queryFn: () => authedFetch<NoticeAuthority[]>(NOTICE_API.authorities),
  });

  const stats = statsQuery.data ?? null;
  const notices = listQuery.data?.items ?? [];
  const pagination = listQuery.data?.pagination ?? null;
  const authorities = authoritiesQuery.data ?? [];
  const error = listQuery.isError
    ? listQuery.error instanceof ApiRequestError
      ? listQuery.error.message
      : "Failed to load notices."
    : "";

  // Deleting the last row of the last page: step back to a page with rows.
  if (
    listQuery.data &&
    listQuery.data.items.length === 0 &&
    filters.page > 1 &&
    listQuery.data.pagination.total > 0
  ) {
    setFilters((current) => ({
      ...current,
      page: Math.max(1, listQuery.data.pagination.totalPages),
    }));
  }

  const hasFilters = Boolean(filters.search || filters.format || filters.authority);
  const noNoticesAtAll = stats?.total === 0;

  function update(patch: Partial<NoticeListFilters>) {
    setFilters((current) => ({ ...current, page: 1, ...patch }));
  }

  function clearFilters() {
    setSearchInput("");
    update({ search: "", format: "", authority: "" });
  }

  async function runRowAction(
    notice: AdminNoticeSummary,
    action: () => Promise<unknown>,
    success: string,
    failure: string,
  ) {
    setPendingId(notice.id);
    try {
      await action();
      toast.success(success);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : failure);
    } finally {
      setPendingId(null);
    }
  }

  async function togglePin(notice: AdminNoticeSummary) {
    if (notice.isEffectivelyPinned) {
      await runRowAction(notice, () => actions.unpin(notice.id), "Notice unpinned", "Failed to unpin notice.");
      return;
    }
    setPendingId(notice.id);
    try {
      await actions.pin(notice.id);
      toast.success("Notice pinned");
    } catch (err) {
      const details = pinLimitDetails(err);
      if (details) {
        setPinLimit({ notice, details, attempt: 0 });
      } else {
        toast.error(err instanceof ApiRequestError ? err.message : "Failed to pin notice.");
      }
    } finally {
      setPendingId(null);
    }
  }

  async function retryPin() {
    if (!pinLimit) return;
    try {
      await actions.pin(pinLimit.notice.id);
      toast.success("Notice pinned");
      setPinLimit(null);
    } catch (err) {
      const details = pinLimitDetails(err);
      if (details) {
        setPinLimit({ ...pinLimit, details, attempt: pinLimit.attempt + 1 });
      } else {
        toast.error(err instanceof ApiRequestError ? err.message : "Failed to pin notice.");
      }
    }
  }

  const totalPages = pagination?.totalPages ?? 0;
  const rangeStart = pagination ? (pagination.page - 1) * pagination.limit + 1 : 0;
  const rangeEnd = pagination ? Math.min(pagination.page * pagination.limit, pagination.total) : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 pb-24 sm:px-6 md:pb-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-brand-navy">Notices</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage notices and circulars shown on the website
          </p>
        </div>
        <Link
          href="/admin/notices/new"
          className="hidden items-center gap-2 rounded-md bg-brand-teal-dark px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-teal md:inline-flex"
        >
          <Plus size={16} aria-hidden="true" />
          New Notice
        </Link>
      </div>

      {/* Stats */}
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STAT_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.key} className="flex items-start justify-between rounded-lg border border-gray-200 bg-white p-4">
              <div>
                <p className="text-xs font-medium text-gray-500">{card.label}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-brand-navy">
                  {stats ? stats[card.key] : "–"}
                </p>
              </div>
              <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${card.iconClass}`}>
                <Icon size={18} aria-hidden="true" />
              </span>
            </div>
          );
        })}
      </div>

      {noNoticesAtAll ? (
        <div className="mt-6 rounded-lg border border-gray-200 bg-white">
          <NoticesEmptyState variant="none" />
        </div>
      ) : (
        <>
          {/* Tabs */}
          <div className="mt-6 flex overflow-x-auto border-b border-gray-200">
            {NOTICE_TABS.map((tab) => {
              const active = tab.key === filters.tab;
              const count = stats ? stats[tab.key === "all" ? "total" : tab.key] : null;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => update({ tab: tab.key as NoticeAdminTab })}
                  aria-current={active ? "page" : undefined}
                  className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                    active
                      ? "border-brand-teal text-brand-teal"
                      : "border-transparent text-gray-500 hover:text-brand-teal"
                  }`}
                >
                  {tab.label}
                  {count !== null && (
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs tabular-nums text-gray-500">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Toolbar */}
          <div className="mt-4 grid gap-3 rounded-lg border border-gray-200 bg-white p-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] sm:items-center">
            <div className="relative">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <Input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search notices…"
                aria-label="Search notices"
                className="pl-9"
              />
            </div>
            <div className="relative">
              <select
                aria-label="Type"
                value={filters.format}
                onChange={(event) => update({ format: event.target.value })}
                className={selectClass}
              >
                {NOTICE_FORMAT_FILTERS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.value ? option.label : "Type: All"}
                  </option>
                ))}
              </select>
              <SelectChevron />
            </div>
            <div className="relative">
              <select
                aria-label="Authority"
                value={filters.authority}
                onChange={(event) => update({ authority: event.target.value })}
                className={selectClass}
              >
                <option value="">Authority: All</option>
                {authorities.map((authority) => (
                  <option key={authority.id} value={authority.slug}>
                    {authority.shortName} – {authority.name}
                  </option>
                ))}
              </select>
              <SelectChevron />
            </div>
          </div>

          {error && <FormMessage type="error" className="mt-4" message={error} />}

          {listQuery.isPending ? (
            <div className="mt-4 space-y-2 rounded-lg border border-gray-200 bg-white p-4" aria-busy="true">
              <span className="sr-only">Loading notices…</span>
              {Array.from({ length: 5 }, (_, index) => (
                <div key={index} className="flex animate-pulse items-center gap-4 py-3">
                  <div className="h-7 w-7 rounded-full bg-gray-100" />
                  <div className="h-4 flex-1 rounded bg-gray-100" />
                  <div className="hidden h-4 w-16 rounded bg-gray-100 md:block" />
                  <div className="hidden h-4 w-24 rounded bg-gray-100 md:block" />
                  <div className="h-5 w-20 rounded-full bg-gray-100" />
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-4 rounded-lg border border-gray-200 bg-white">
              {notices.length === 0 ? (
                hasFilters ? (
                  <NoticesEmptyState variant="no-results" onClearFilters={clearFilters} />
                ) : (
                  <p className="px-6 py-12 text-center text-sm text-gray-400">
                    No notices in this tab.
                  </p>
                )
              ) : (
                <>
                  <NoticeList
                    notices={notices}
                    pendingId={pendingId}
                    onTogglePin={(notice) => {
                      void togglePin(notice);
                    }}
                    onArchive={(notice) => {
                      void runRowAction(
                        notice,
                        () => actions.archive(notice.id),
                        "Notice archived",
                        "Failed to archive notice.",
                      );
                    }}
                    onRestore={(notice) => {
                      void runRowAction(
                        notice,
                        () => actions.restore(notice),
                        "Notice restored to draft",
                        "Failed to restore notice.",
                      );
                    }}
                    onDelete={setDeleteTarget}
                  />

                  {pagination && (
                    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-200 px-4 py-4 sm:px-6">
                      <p className="text-sm tabular-nums text-gray-500">
                        Showing {rangeStart} to {rangeEnd} of {pagination.total} notices
                      </p>
                      {totalPages > 1 && (
                        <nav className="flex items-center gap-1" aria-label="Pagination">
                          <button
                            type="button"
                            onClick={() => setFilters((c) => ({ ...c, page: c.page - 1 }))}
                            disabled={filters.page === 1}
                            className="rounded-md border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Prev
                          </button>
                          {getPageNumbers(filters.page, totalPages).map((p, index) =>
                            p === "…" ? (
                              <span key={`ellipsis-${index}`} className="px-2 text-sm text-gray-400" aria-hidden="true">
                                …
                              </span>
                            ) : (
                              <button
                                key={p}
                                type="button"
                                onClick={() => setFilters((c) => ({ ...c, page: p }))}
                                aria-current={p === filters.page ? "page" : undefined}
                                aria-label={`Page ${p}`}
                                className={`rounded-md border px-3 py-1.5 text-sm font-medium tabular-nums transition-colors ${
                                  p === filters.page
                                    ? "border-brand-teal-dark bg-brand-teal-dark text-white"
                                    : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                                }`}
                              >
                                {p}
                              </button>
                            ),
                          )}
                          <button
                            type="button"
                            onClick={() => setFilters((c) => ({ ...c, page: c.page + 1 }))}
                            disabled={filters.page === totalPages}
                            className="rounded-md border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Next
                          </button>
                        </nav>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </>
      )}

      {/* Mobile: floating New Notice button */}
      <Link
        href="/admin/notices/new"
        aria-label="New notice"
        className="fixed bottom-6 right-6 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-brand-teal-dark text-white shadow-lg transition-colors hover:bg-brand-teal md:hidden"
      >
        <Plus size={24} aria-hidden="true" />
      </Link>

      {deleteTarget && (
        <NoticeDeleteDialog
          noticeTitle={deleteTarget.title}
          canArchive={deleteTarget.displayStatus !== "ARCHIVED"}
          onOpenChange={(open) => {
            if (!open) setDeleteTarget(null);
          }}
          onDelete={async () => {
            try {
              await actions.remove(deleteTarget.id);
              toast.success("Notice deleted");
              setDeleteTarget(null);
            } catch (err) {
              toast.error(err instanceof ApiRequestError ? err.message : "Failed to delete notice.");
            }
          }}
          onArchive={async () => {
            try {
              await actions.archive(deleteTarget.id);
              toast.success("Notice archived");
              setDeleteTarget(null);
            } catch (err) {
              toast.error(err instanceof ApiRequestError ? err.message : "Failed to archive notice.");
            }
          }}
        />
      )}

      {pinLimit && (
        <PinLimitDialog
          key={pinLimit.attempt}
          pinned={pinLimit.details}
          onUnpin={async (id) => {
            await actions.unpin(id);
          }}
          onConfirm={retryPin}
          onOpenChange={(open) => {
            if (!open) setPinLimit(null);
          }}
        />
      )}
    </div>
  );
}

// useSearchParams needs a Suspense boundary for the static shell.
export default function NoticesManager() {
  return (
    <Suspense fallback={null}>
      <NoticesManagerInner />
    </Suspense>
  );
}
