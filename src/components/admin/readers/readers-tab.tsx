"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Search } from "lucide-react";
import Spinner from "@/components/ui/spinner";
import FormMessage from "@/components/ui/form-message";
import { Input } from "@/components/ui/input";
import AdminPagination from "@/components/admin/admin-pagination";
import { useDebouncedValue } from "@/components/admin/use-debounced-value";
import { useAuth } from "@/components/providers/auth-provider";
import { apiErrorMessage } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { todayInKathmandu } from "@/lib/nepali-date";
import { ADMIN_READERS_PER_PAGE, SEARCH_DEBOUNCE_MS } from "@/lib/constants";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { PaginatedResponse } from "@/types/post";
import type { AdminReader, ReaderSort } from "@/types/reader-admin";
import ReaderDetail from "./reader-detail";
import {
  CELL_CLASS,
  HEAD_CLASS,
  NewsletterBadge,
  formatReaderDate,
  saveBlob,
} from "./reader-shared";

const SORT_OPTIONS: Array<{ value: ReaderSort; label: string }> = [
  { value: "newest", label: "Newest" },
  { value: "lastSignIn", label: "Last sign-in" },
  { value: "mostRead", label: "Most posts read" },
];

/** The export's file name, dated in Nepal. The API's own header is not readable cross-origin. */
export function readersCsvFileName(now: Date = new Date()): string {
  return `readers-${todayInKathmandu(now)}.csv`;
}

export default function ReadersTab() {
  const { authedFetch, authedDownload } = useAuth();

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<ReaderSort>("newest");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  // Debounced search, as on the subscribers page: once the input settles,
  // apply it and go back to page 1.
  const settledSearch = useDebouncedValue(searchInput, SEARCH_DEBOUNCE_MS).trim();
  const [lastSettled, setLastSettled] = useState(settledSearch);
  if (settledSearch !== lastSettled) {
    setLastSettled(settledSearch);
    if (settledSearch !== search) {
      setSearch(settledSearch);
      setPage(1);
    }
  }

  const filterQuery = [
    `sort=${sort}`,
    search && `search=${encodeURIComponent(search)}`,
  ]
    .filter(Boolean)
    .join("&");

  const readersQuery = useQuery({
    queryKey: queryKeys.readers({ search, sort, page }),
    queryFn: () =>
      authedFetch<PaginatedResponse<AdminReader>>(
        `/v1/admin/readers?page=${page}&limit=${ADMIN_READERS_PER_PAGE}&${filterQuery}`,
      ),
    enabled: selectedId === null,
  });

  async function exportCsv() {
    setExportError("");
    setIsExporting(true);
    try {
      // The normal authenticated request: the token is in the header, never
      // the URL. An error response rejects here and is never saved.
      const blob = await authedDownload(`/v1/admin/readers/export?${filterQuery}`);
      saveBlob(blob, readersCsvFileName());
    } catch (err) {
      setExportError(apiErrorMessage(err, "Could not export readers. Please try again."));
    } finally {
      setIsExporting(false);
    }
  }

  if (selectedId !== null) {
    return <ReaderDetail readerId={selectedId} onBack={() => setSelectedId(null)} />;
  }

  const readers = readersQuery.data?.items ?? [];
  const pagination = readersQuery.data?.pagination ?? null;
  const error = readersQuery.isError
    ? apiErrorMessage(readersQuery.error, "Failed to load readers.")
    : "";

  return (
    <div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <Input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search name or email…"
            aria-label="Search readers by name or email"
            className="pl-9"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-500">
          Sort by
          <select
            value={sort}
            onChange={(event) => {
              setSort(event.target.value as ReaderSort);
              setPage(1);
            }}
            className="h-9 rounded-md border border-gray-300 bg-white px-2 text-sm text-brand-navy"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => {
            void exportCsv();
          }}
          disabled={isExporting}
          className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-brand-navy transition-colors hover:bg-gray-50 disabled:opacity-50"
        >
          {isExporting ? <Spinner size={16} /> : <Download size={16} />}
          Export CSV
        </button>
      </div>

      {exportError && <FormMessage type="error" className="mt-4" message={exportError} />}
      {error && <FormMessage type="error" className="mt-6" message={error} />}

      {readersQuery.isPending ? (
        <div className="mt-10 flex items-center justify-center gap-2 text-sm text-gray-400">
          <Spinner size={18} />
          Loading readers…
        </div>
      ) : (
        !error && (
          <div className="mt-6 rounded-lg border border-gray-200 bg-white">
            {readers.length === 0 ? (
              <p className="px-6 py-12 text-center text-sm text-gray-400">
                {search ? "No readers match your search." : "No one has signed in yet."}
              </p>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className={HEAD_CLASS}>Reader</TableHead>
                      <TableHead className={HEAD_CLASS}>First sign-in</TableHead>
                      <TableHead className={HEAD_CLASS}>Last sign-in</TableHead>
                      <TableHead className={HEAD_CLASS}>Posts read</TableHead>
                      <TableHead className={HEAD_CLASS}>Newsletter</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {readers.map((reader) => (
                      <TableRow key={reader.id}>
                        <TableCell className="px-6 py-4">
                          <button
                            type="button"
                            onClick={() => setSelectedId(reader.id)}
                            className="text-left"
                          >
                            <span className="block text-sm font-medium text-brand-navy hover:text-brand-teal hover:underline">
                              {reader.name}
                            </span>
                            <span className="block text-xs text-gray-400">{reader.email}</span>
                          </button>
                        </TableCell>
                        <TableCell className={CELL_CLASS}>{formatReaderDate(reader.firstSignInAt)}</TableCell>
                        <TableCell className={CELL_CLASS}>{formatReaderDate(reader.lastSignInAt)}</TableCell>
                        <TableCell className={CELL_CLASS}>{reader.postsRead}</TableCell>
                        <TableCell className="px-6 py-4">
                          <NewsletterBadge subscribed={reader.newsletterSubscriber} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {pagination && (
                  <AdminPagination
                    page={page}
                    pagination={pagination}
                    noun="readers"
                    onPageChange={setPage}
                  />
                )}
              </>
            )}
          </div>
        )
      )}
    </div>
  );
}
