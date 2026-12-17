"use client";

import { useState } from "react";
import { Info } from "lucide-react";
import { toast } from "sonner";
import Spinner from "@/components/ui/spinner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiRequestError } from "@/lib/api";
import { NOTICE_PIN_LIMIT } from "@/lib/constants";
import { formatAdDate } from "@/lib/nepali-date";
import type { PinLimitDetail } from "@/types/notice";

/** Reads the pinned-notice list out of a 409 PIN_LIMIT_REACHED error. */
export function pinLimitDetails(err: unknown): PinLimitDetail[] | null {
  if (!(err instanceof ApiRequestError) || err.code !== "PIN_LIMIT_REACHED") {
    return null;
  }
  const raw = Array.isArray(err.rawDetails) ? err.rawDetails : [];
  return raw.flatMap((item: unknown) => {
    if (typeof item !== "object" || item === null) return [];
    const { id, title, releasedOn } = item as Record<string, unknown>;
    return typeof id === "string" && typeof title === "string"
      ? [{ id, title, releasedOn: typeof releasedOn === "string" ? releasedOn : "" }]
      : [];
  });
}

interface PinLimitDialogProps {
  /** The notices holding a pin, from the 409's details. */
  pinned: PinLimitDetail[];
  /** Unpins one of them; throws on failure. */
  onUnpin: (id: string) => Promise<void>;
  /** Retries the pin (or the save that asked for it); throws on failure. */
  onConfirm: () => Promise<void>;
  onOpenChange: (open: boolean) => void;
}

// Shown when pinning would pass the limit. The admin frees a slot by
// unpinning one of the listed notices, then retries.
export default function PinLimitDialog({
  pinned,
  onUnpin,
  onConfirm,
  onOpenChange,
}: PinLimitDialogProps) {
  const [remaining, setRemaining] = useState(pinned);
  const [unpinningId, setUnpinningId] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);

  const slotFree = remaining.length < pinned.length;
  const busy = unpinningId !== null || isConfirming;

  async function handleUnpin(id: string) {
    setUnpinningId(id);
    try {
      await onUnpin(id);
      setRemaining((current) => current.filter((notice) => notice.id !== id));
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "Failed to unpin notice.");
    } finally {
      setUnpinningId(null);
    }
  }

  async function handleConfirm() {
    setIsConfirming(true);
    try {
      await onConfirm();
    } finally {
      setIsConfirming(false);
    }
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal">
              <Info size={18} aria-hidden="true" />
            </span>
            <div>
              <DialogTitle className="font-serif text-lg font-bold text-brand-navy">
                Pin limit reached
              </DialogTitle>
              <DialogDescription className="mt-1">
                You can pin up to {NOTICE_PIN_LIMIT} notices. Unpin one to pin this notice.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {remaining.length > 0 && (
          <ul className="divide-y divide-gray-100 rounded-md border border-gray-200">
            {remaining.map((notice) => (
              <li key={notice.id} className="flex items-center gap-3 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-medium text-brand-navy">
                    {notice.title}
                  </p>
                  {notice.releasedOn && (
                    <p className="text-xs tabular-nums text-gray-500">
                      Released {formatAdDate(notice.releasedOn)}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void handleUnpin(notice.id);
                  }}
                  disabled={busy}
                  aria-label={`Unpin ${notice.title}`}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-brand-navy transition-colors hover:border-brand-teal hover:text-brand-teal disabled:opacity-50"
                >
                  {unpinningId === notice.id && <Spinner size={12} />}
                  Unpin
                </button>
              </li>
            ))}
          </ul>
        )}

        <DialogFooter>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={isConfirming}
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-brand-navy transition-colors hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              void handleConfirm();
            }}
            disabled={!slotFree || busy}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-brand-teal-dark px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-teal disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isConfirming && <Spinner size={16} />}
            Pin this notice
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
