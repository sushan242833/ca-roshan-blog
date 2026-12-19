"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import Spinner from "@/components/ui/spinner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface NoticeDeleteDialogProps {
  noticeTitle: string;
  /** Hidden for a notice that is already archived. */
  canArchive: boolean;
  onOpenChange: (open: boolean) => void;
  /** Each performs its action; the caller closes the dialog on success. */
  onDelete: () => Promise<void>;
  onArchive: () => Promise<void>;
}

// Delete confirmation with an "Archive instead" way out. Separate from
// DeleteEntityDialog, whose copy ("cannot be undone") and two-button footer
// every other admin screen relies on.
export default function NoticeDeleteDialog({
  noticeTitle,
  canArchive,
  onOpenChange,
  onDelete,
  onArchive,
}: NoticeDeleteDialogProps) {
  const [pending, setPending] = useState<"delete" | "archive" | null>(null);

  async function run(action: "delete" | "archive") {
    setPending(action);
    try {
      await (action === "delete" ? onDelete() : onArchive());
    } finally {
      setPending(null);
    }
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
              <TriangleAlert size={18} aria-hidden="true" />
            </span>
            <div>
              <DialogTitle className="font-serif text-lg font-bold text-brand-navy">
                Delete notice?
              </DialogTitle>
              <DialogDescription className="mt-1">
                <span className="font-semibold text-brand-navy">{noticeTitle}</span>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <p className="text-sm text-gray-600">
          This notice will be removed from the website and moved to the Trash, where you can restore it. Its file stays in the Media Library.
        </p>

        <DialogFooter>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={pending !== null}
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-brand-navy transition-colors hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel
          </button>
          {canArchive && (
            <button
              type="button"
              onClick={() => {
                void run("archive");
              }}
              disabled={pending !== null}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-brand-teal/30 bg-brand-teal/5 px-4 py-2 text-sm font-medium text-brand-teal transition-colors hover:bg-brand-teal/10 disabled:opacity-50"
            >
              {pending === "archive" && <Spinner size={16} />}
              Archive instead
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              void run("delete");
            }}
            disabled={pending !== null}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
          >
            {pending === "delete" && <Spinner size={16} />}
            {pending === "delete" ? "Deleting…" : "Delete"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
