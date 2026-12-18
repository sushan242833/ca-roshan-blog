import { getPageNumbers } from "@/components/blogs/pagination";
import type { PaginationMeta } from "@/types/post";

interface AdminPaginationProps {
  /** The page the list is on; drives the buttons and the disabled states. */
  page: number;
  /** The server's pagination block; drives the "Showing X to Y of N" text. */
  pagination: PaginationMeta;
  /** What is being counted: "results", "notices". */
  noun: string;
  onPageChange: (page: number) => void;
  /** Padding for the footer row, to line up with the list above it. */
  paddingClassName?: string;
  /** Fixed-width digits for the summary and page numbers. */
  tabularNums?: boolean;
}

const STEP_BUTTON =
  "rounded-md border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40";

// Footer for the admin lists (posts, subscribers, notices): the range summary,
// Prev/Next and numbered page buttons. Buttons only show with 2+ pages.
export default function AdminPagination({
  page,
  pagination,
  noun,
  onPageChange,
  paddingClassName = "px-6 py-4",
  tabularNums = false,
}: AdminPaginationProps) {
  const totalPages = pagination.totalPages;
  const rangeStart = (pagination.page - 1) * pagination.limit + 1;
  const rangeEnd = Math.min(pagination.page * pagination.limit, pagination.total);
  const nums = tabularNums ? " tabular-nums" : "";

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-4 border-t border-gray-200 ${paddingClassName}`}
    >
      <p className={`text-sm${nums} text-gray-500`}>
        {`Showing ${rangeStart} to ${rangeEnd} of ${pagination.total} ${noun}`}
      </p>
      {totalPages > 1 && (
        <nav className="flex items-center gap-1" aria-label="Pagination">
          <button
            type="button"
            onClick={() => onPageChange(page - 1)}
            disabled={page === 1}
            className={STEP_BUTTON}
          >
            Prev
          </button>
          {getPageNumbers(page, totalPages).map((p, index) =>
            p === "…" ? (
              <span
                key={`ellipsis-${index}`}
                className="px-2 text-sm text-gray-400"
                aria-hidden="true"
              >
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                aria-current={p === page ? "page" : undefined}
                aria-label={`Page ${p}`}
                className={`rounded-md border px-3 py-1.5 text-sm font-medium${nums} transition-colors ${
                  p === page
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
            onClick={() => onPageChange(page + 1)}
            disabled={page === totalPages}
            className={STEP_BUTTON}
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
