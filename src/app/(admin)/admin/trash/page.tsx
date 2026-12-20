"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArchiveRestore, Trash2, X } from "lucide-react";
import Spinner from "@/components/ui/spinner";
import FormMessage from "@/components/ui/form-message";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import AdminPagination from "@/components/admin/admin-pagination";
import DeleteEntityDialog from "@/components/admin/delete-entity-dialog";
import PostStatusBadge from "@/components/admin/post-status-badge";
import { useAuth } from "@/components/providers/auth-provider";
import { FEATURES } from "@/config/features";
import { apiErrorMessage } from "@/lib/api";
import { ADMIN_TRASH_PER_PAGE } from "@/lib/constants";
import { formatPostDate } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { revalidatePublicContent } from "@/lib/revalidate";
import type { PaginatedResponse, PaginationMeta, PostStatus } from "@/types/post";
import type { TrashedNotice, TrashedPost } from "@/types/trash";

type TrashKind = "posts" | "notices";

interface TabDefinition {
  key: TrashKind;
  label: string;
  noun: string;
}

const TABS: TabDefinition[] = [
  { key: "posts", label: "Posts", noun: "post" },
  ...(FEATURES.notices
    ? [{ key: "notices" as const, label: "Resource Materials", noun: "notice" }]
    : []),
];

// Posts and notices share one table: the fields both have, plus a detail line
// and, for a notice whose authority is gone, why it cannot be restored.
interface TrashRow {
  id: string;
  title: string;
  status: PostStatus;
  deletedAt: string;
  detail: string | null;
  restoreBlockedReason: string | null;
}

function postRow(post: TrashedPost): TrashRow {
  return {
    id: post.id,
    title: post.title,
    status: post.status,
    deletedAt: post.deletedAt,
    detail: null,
    restoreBlockedReason: null,
  };
}

function noticeRow(notice: TrashedNotice): TrashRow {
  const authority = notice.authority;
  return {
    id: notice.id,
    title: notice.title,
    status: notice.status,
    deletedAt: notice.deletedAt,
    detail: authority
      ? `${authority.shortName || authority.name}${authority.deleted ? " (authority deleted)" : ""}`
      : null,
    restoreBlockedReason:
      authority && !authority.deleted
        ? null
        : "Its issuing authority has been deleted, so it cannot be restored.",
  };
}

const ENDPOINTS: Record<TrashKind, { list: string; item: (id: string) => string }> = {
  posts: { list: "/v1/posts/admin/trash", item: (id) => `/v1/posts/${id}` },
  notices: { list: "/v1/admin/notices/trash", item: (id) => `/v1/admin/notices/${id}` },
};

const EMPTY_ROWS: TrashRow[] = [];

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

const TH = "px-6 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500";

export default function AdminTrashPage() {
  const { authedFetch, getAccessToken } = useAuth();
  const queryClient = useQueryClient();

  const [kind, setKind] = useState<TrashKind>("posts");
  const [page, setPage] = useState(1);
  const [pendingId, setPendingId] = useState<string | null>(null);
  // One row (its own button) or the current selection (the toolbar).
  const [deleteTargets, setDeleteTargets] = useState<TrashRow[] | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkAction, setBulkAction] = useState<"restore" | "delete" | null>(null);

  const tab = TABS.find((entry) => entry.key === kind) ?? TABS[0]!;

  const trashQuery = useQuery({
    queryKey:
      kind === "posts" ? queryKeys.trashPosts(page) : queryKeys.trashNotices(page),
    queryFn: async (): Promise<{ rows: TrashRow[]; pagination: PaginationMeta }> => {
      const path = `${ENDPOINTS[kind].list}?page=${page}&limit=${ADMIN_TRASH_PER_PAGE}`;
      if (kind === "posts") {
        const data = await authedFetch<PaginatedResponse<TrashedPost>>(path);
        return { rows: data.items.map(postRow), pagination: data.pagination };
      }
      const data = await authedFetch<PaginatedResponse<TrashedNotice>>(path);
      return { rows: data.items.map(noticeRow), pagination: data.pagination };
    },
  });

  const rows = trashQuery.data?.rows ?? EMPTY_ROWS;
  const pagination = trashQuery.data?.pagination ?? null;

  // Selection is per page: only rows on screen can be selected.
  const selectedRows = rows.filter((row) => selectedIds.has(row.id));
  const selectedCount = selectedRows.length;
  const allSelected = rows.length > 0 && selectedCount === rows.length;
  const someSelected = selectedCount > 0 && !allSelected;
  const busy = bulkAction !== null || pendingId !== null;

  // The last row of a later page was restored or deleted: step back a page
  // rather than show an empty one.
  if (pagination && rows.length === 0 && page > 1 && page > pagination.totalPages) {
    setPage(Math.max(1, pagination.totalPages));
  }

  const restoreMutation = useMutation({
    mutationFn: (id: string) =>
      authedFetch<unknown>(`${ENDPOINTS[kind].item(id)}/restore`, { method: "POST" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      authedFetch<void>(`${ENDPOINTS[kind].item(id)}/permanent`, { method: "DELETE" }),
  });

  function selectTab(next: TrashKind) {
    setKind(next);
    setPage(1);
    setSelectedIds(new Set());
  }

  function changePage(next: number) {
    setPage(next);
    setSelectedIds(new Set());
  }

  function toggleRow(id: string, checked: boolean) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function toggleAll(checked: boolean) {
    setSelectedIds(checked ? new Set(rows.map((row) => row.id)) : new Set());
  }

  function dropFromSelection(ids: string[]) {
    setSelectedIds((current) => {
      const next = new Set(current);
      ids.forEach((id) => next.delete(id));
      return next;
    });
  }

  // One at a time rather than all at once: every notice write takes the same
  // lock on the server, and the summary toast needs each outcome anyway.
  async function runEach(
    targets: TrashRow[],
    action: (id: string) => Promise<unknown>,
  ): Promise<{ done: string[]; failed: number }> {
    const done: string[] = [];
    let failed = 0;
    for (const row of targets) {
      try {
        await action(row.id);
        done.push(row.id);
      } catch {
        failed += 1;
      }
    }
    return { done, failed };
  }

  function plural(count: number): string {
    return `${count} ${tab.noun}${count === 1 ? "" : "s"}`;
  }

  function refreshAfterRestore() {
    void queryClient.invalidateQueries({ queryKey: queryKeys.trashAll });
    void queryClient.invalidateQueries({ queryKey: queryKeys.media });
    if (kind === "posts") {
      void queryClient.invalidateQueries({ queryKey: queryKeys.postsAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.postStats });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboardRecent });
      void queryClient.invalidateQueries({ queryKey: queryKeys.featuredSlots });
    } else {
      void queryClient.invalidateQueries({ queryKey: queryKeys.noticesAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.noticeStats });
    }
  }

  async function handleRestore(row: TrashRow) {
    setPendingId(row.id);
    try {
      await restoreMutation.mutateAsync(row.id);
      // A published item is live again, so the public pages need refreshing.
      await revalidatePublicContent(kind, getAccessToken());
      toast.success(`“${row.title}” restored as ${row.status.toLowerCase()}.`);
      refreshAfterRestore();
    } catch (err) {
      toast.error(apiErrorMessage(err, `Failed to restore ${tab.noun}.`));
    } finally {
      setPendingId(null);
    }
  }

  async function handleBulkRestore() {
    const targets = selectedRows.filter((row) => row.restoreBlockedReason === null);
    const blocked = selectedCount - targets.length;
    if (targets.length === 0) {
      toast.error(
        `Nothing restored: ${blocked === 1 ? "its" : "their"} issuing authority has been deleted.`,
      );
      return;
    }
    setBulkAction("restore");
    try {
      const { done, failed } = await runEach(targets, (id) =>
        restoreMutation.mutateAsync(id),
      );
      if (done.length > 0) {
        await revalidatePublicContent(kind, getAccessToken());
        refreshAfterRestore();
        dropFromSelection(done);
      }
      const problems = [
        blocked > 0 ? `${blocked} skipped (authority deleted)` : null,
        failed > 0 ? `${failed} failed` : null,
      ].filter(Boolean);
      if (problems.length > 0) {
        toast.error(`${plural(done.length)} restored, ${problems.join(", ")}.`);
      } else {
        toast.success(`${plural(done.length)} restored.`);
      }
    } finally {
      setBulkAction(null);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTargets || deleteTargets.length === 0) return;
    const single = deleteTargets.length === 1 ? deleteTargets[0]! : null;
    if (single) setPendingId(single.id);
    else setBulkAction("delete");
    try {
      const { done, failed } = await runEach(deleteTargets, (id) =>
        deleteMutation.mutateAsync(id),
      );
      if (done.length > 0) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.trashAll });
        // Files they used may now be free to delete from the Media Library.
        void queryClient.invalidateQueries({ queryKey: queryKeys.media });
        dropFromSelection(done);
      }
      if (failed > 0) {
        toast.error(
          single
            ? `Failed to delete ${tab.noun}.`
            : `${plural(done.length)} deleted permanently, ${failed} failed.`,
        );
      } else {
        toast.success(
          single
            ? `“${single.title}” deleted permanently.`
            : `${plural(done.length)} deleted permanently.`,
        );
      }
      setDeleteTargets(null);
    } finally {
      setPendingId(null);
      setBulkAction(null);
    }
  }

  const error = trashQuery.isError
    ? apiErrorMessage(trashQuery.error, "Failed to load the Trash.")
    : "";

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <h1 className="font-serif text-3xl font-bold text-brand-navy">Trash</h1>
      <p className="mt-1 text-sm text-gray-500">
        Deleted {TABS.length > 1 ? "posts and notices" : "posts"} stay here until
        you restore them or delete them permanently. Files they use stay in the
        Media Library until they are deleted permanently.
      </p>

      {TABS.length > 1 && (
        <div className="mt-6 flex overflow-x-auto border-b border-gray-200">
          {TABS.map((entry) => {
            const active = entry.key === kind;
            return (
              <button
                key={entry.key}
                type="button"
                onClick={() => selectTab(entry.key)}
                className={`-mb-px whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                  active
                    ? "border-brand-teal text-brand-teal"
                    : "border-transparent text-gray-500 hover:text-brand-teal"
                }`}
              >
                {entry.label}
              </button>
            );
          })}
        </div>
      )}

      {selectedCount > 0 && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-4 py-2">
          <span className="text-sm text-gray-500">{selectedCount} selected</span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-brand-navy disabled:opacity-50"
            >
              <X size={14} />
              Clear
            </button>
            <button
              type="button"
              onClick={() => void handleBulkRestore()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-brand-navy transition-colors hover:bg-gray-50 disabled:opacity-50"
            >
              {bulkAction === "restore" ? <Spinner size={14} /> : <ArchiveRestore size={14} />}
              Restore selected
            </button>
            <button
              type="button"
              onClick={() => setDeleteTargets(selectedRows)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
            >
              {bulkAction === "delete" ? <Spinner size={14} /> : <Trash2 size={14} />}
              Delete selected permanently
            </button>
          </div>
        </div>
      )}

      {error && <FormMessage type="error" className="mt-6" message={error} />}

      {trashQuery.isPending ? (
        <div className="mt-10 flex items-center justify-center gap-2 text-sm text-gray-400">
          <Spinner size={18} />
          Loading…
        </div>
      ) : (
        !error && (
          <div className="mt-6 rounded-lg border border-gray-200 bg-white">
            {rows.length === 0 ? (
              <p className="px-6 py-12 text-center text-sm text-gray-400">
                No deleted {tab.noun}s.
              </p>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-10 py-3 pl-6 pr-0">
                        <input
                          type="checkbox"
                          checked={allSelected}
                          ref={(element) => {
                            if (element) element.indeterminate = someSelected;
                          }}
                          onChange={(event) => toggleAll(event.target.checked)}
                          disabled={busy}
                          aria-label={`Select all ${tab.noun}s on this page`}
                          className="size-4 accent-brand-teal-dark"
                        />
                      </TableHead>
                      <TableHead className={TH}>Title</TableHead>
                      <TableHead className={TH}>Status when deleted</TableHead>
                      <TableHead className={TH}>Deleted</TableHead>
                      <TableHead className={`${TH} text-right`}>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => {
                      const rowBusy = pendingId === row.id;
                      const selected = selectedIds.has(row.id);
                      return (
                        <TableRow key={row.id} data-state={selected ? "selected" : undefined}>
                          <TableCell className="w-10 py-4 pl-6 pr-0">
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={(event) => toggleRow(row.id, event.target.checked)}
                              disabled={busy}
                              aria-label={`Select ${row.title}`}
                              className="size-4 accent-brand-teal-dark"
                            />
                          </TableCell>
                          <TableCell className="max-w-md px-6 py-4">
                            <p className="truncate text-sm font-medium text-brand-navy">
                              {row.title}
                            </p>
                            {row.detail && (
                              <p className="mt-0.5 truncate text-xs text-gray-500">
                                {row.detail}
                              </p>
                            )}
                          </TableCell>
                          <TableCell className="px-6 py-4">
                            <PostStatusBadge status={row.status} />
                          </TableCell>
                          <TableCell className="px-6 py-4 text-sm text-gray-500">
                            {formatPostDate(row.deletedAt)}
                          </TableCell>
                          <TableCell className="px-6 py-4">
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => void handleRestore(row)}
                                disabled={busy || row.restoreBlockedReason !== null}
                                title={row.restoreBlockedReason ?? undefined}
                                className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-brand-navy transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {rowBusy && !deleteTargets ? (
                                  <Spinner size={14} />
                                ) : (
                                  <ArchiveRestore size={14} />
                                )}
                                Restore
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTargets([row])}
                                disabled={busy}
                                className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-1.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <Trash2 size={14} />
                                Delete permanently
                              </button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>

                {pagination && (
                  <AdminPagination
                    page={page}
                    pagination={pagination}
                    noun={`${tab.noun}s`}
                    onPageChange={changePage}
                  />
                )}
              </>
            )}
          </div>
        )
      )}

      {deleteTargets && deleteTargets.length > 0 && (
        <DeleteEntityDialog
          entityLabel={
            deleteTargets.length === 1
              ? `${capitalize(tab.noun)} Permanently`
              : `${capitalize(tab.noun)}s Permanently`
          }
          entityName={
            deleteTargets.length === 1
              ? deleteTargets[0]!.title
              : `${deleteTargets.length} selected ${tab.noun}s`
          }
          warning={
            deleteTargets.length === 1
              ? `The ${tab.noun} is removed for good and cannot be restored. The files it used stay in the Media Library, where you can then delete them if nothing else uses them.`
              : `These ${tab.noun}s are removed for good and cannot be restored. The files they used stay in the Media Library, where you can then delete them if nothing else uses them.`
          }
          onOpenChange={(open) => {
            if (!open) setDeleteTargets(null);
          }}
          onConfirm={handleDeleteConfirm}
        />
      )}
    </div>
  );
}
