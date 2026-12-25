"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Trash2 } from "lucide-react";
import { toast } from "sonner";
import Spinner from "@/components/ui/spinner";
import FormMessage from "@/components/ui/form-message";
import DeleteEntityDialog from "@/components/admin/delete-entity-dialog";
import { useAuth } from "@/components/providers/auth-provider";
import { apiErrorMessage } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AdminReaderDetail } from "@/types/reader-admin";
import {
  CELL_CLASS,
  HEAD_CLASS,
  NewsletterBadge,
  PostStateBadges,
  formatReaderDate,
} from "./reader-shared";

export const DELETE_READER_WARNING =
  "This removes the reader's account, sign-in sessions and reading history. " +
  "If they subscribed to the newsletter, that subscription is kept: they can unsubscribe from any newsletter email.";

interface ReaderDetailProps {
  readerId: string;
  onBack: () => void;
}

// One reader and the locked posts they read.
export default function ReaderDetail({ readerId, onBack }: ReaderDetailProps) {
  const { authedFetch } = useAuth();
  const queryClient = useQueryClient();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const detailQuery = useQuery({
    queryKey: queryKeys.readerDetail(readerId),
    queryFn: () =>
      authedFetch<AdminReaderDetail>(
        `/v1/admin/readers/${encodeURIComponent(readerId)}`,
      ),
  });

  const reader = detailQuery.data;

  async function deleteReader() {
    setDeleteError("");
    try {
      await authedFetch(`/v1/admin/readers/${encodeURIComponent(readerId)}`, {
        method: "DELETE",
      });
      setConfirmingDelete(false);
      toast.success("Reader deleted.");
      await queryClient.invalidateQueries({ queryKey: ["readers"] });
      onBack();
    } catch (err) {
      setConfirmingDelete(false);
      setDeleteError(apiErrorMessage(err, "Could not delete the reader."));
    }
  }

  return (
    <div className="mt-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-teal hover:underline"
      >
        <ArrowLeft size={16} />
        All readers
      </button>

      {deleteError && <FormMessage type="error" className="mt-4" message={deleteError} />}

      {detailQuery.isPending ? (
        <div className="mt-10 flex items-center justify-center gap-2 text-sm text-gray-400">
          <Spinner size={18} />
          Loading reader…
        </div>
      ) : detailQuery.isError || !reader ? (
        <FormMessage
          type="error"
          className="mt-4"
          message={apiErrorMessage(detailQuery.error, "Failed to load this reader.")}
        />
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-start justify-between gap-4 rounded-lg border border-gray-200 bg-white p-5">
            <div className="min-w-0">
              <h2 className="truncate font-serif text-xl font-bold text-brand-navy">
                {reader.name}
              </h2>
              <p className="truncate text-sm text-gray-500">{reader.email}</p>
              <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                <div>
                  <dt className="inline text-gray-400">First sign-in: </dt>
                  <dd className="inline text-gray-600">{formatReaderDate(reader.firstSignInAt)}</dd>
                </div>
                <div>
                  <dt className="inline text-gray-400">Last sign-in: </dt>
                  <dd className="inline text-gray-600">{formatReaderDate(reader.lastSignInAt)}</dd>
                </div>
                <div>
                  <dt className="inline text-gray-400">Posts read: </dt>
                  <dd className="inline text-gray-600">{reader.postsRead}</dd>
                </div>
                <div>
                  <dt className="inline text-gray-400">Newsletter: </dt>
                  <dd className="inline">
                    <NewsletterBadge subscribed={reader.newsletterSubscriber} />
                  </dd>
                </div>
              </dl>
            </div>
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
            >
              <Trash2 size={16} />
              Delete reader
            </button>
          </div>

          <div className="mt-6 rounded-lg border border-gray-200 bg-white">
            {reader.reads.length === 0 ? (
              <p className="px-6 py-12 text-center text-sm text-gray-400">
                This reader has not opened a locked post yet.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className={HEAD_CLASS}>Post</TableHead>
                    <TableHead className={HEAD_CLASS}>Reads</TableHead>
                    <TableHead className={HEAD_CLASS}>First read</TableHead>
                    <TableHead className={HEAD_CLASS}>Last read</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reader.reads.map((read) => (
                    <TableRow key={read.post.id}>
                      <TableCell className="px-6 py-4 text-sm font-medium text-brand-navy">
                        {read.post.title}
                        <PostStateBadges post={read.post} />
                      </TableCell>
                      <TableCell className={CELL_CLASS}>{read.readCount}</TableCell>
                      <TableCell className={CELL_CLASS}>{formatReaderDate(read.firstReadAt)}</TableCell>
                      <TableCell className={CELL_CLASS}>{formatReaderDate(read.lastReadAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>

          {confirmingDelete && (
            <DeleteEntityDialog
              entityLabel="reader"
              entityName={reader.name}
              warning={DELETE_READER_WARNING}
              onOpenChange={setConfirmingDelete}
              onConfirm={deleteReader}
            />
          )}
        </>
      )}
    </div>
  );
}
