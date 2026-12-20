"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Dialog, DialogOverlay, DialogPortal } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import NoticeModalPanel, { type NoticeModalPanelProps, type NoticeModalState } from "./notice-modal-panel";
import "./notices.css";

// One frame for the popup, used by both the dialog and the server-rendered
// overlay so the two are pixel-identical: full screen below md, a centred
// panel up to 1100px wide and 92vh tall from md.
export const NOTICE_OVERLAY_CLASS = "fixed inset-0 isolate z-50 bg-black/50";
const FRAME_BASE =
  "fixed inset-0 z-50 flex flex-col overflow-hidden bg-white outline-none " +
  "md:inset-auto md:left-1/2 md:top-1/2 md:w-[min(1100px,calc(100%-2rem))] md:max-h-[92vh] " +
  "md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-xl md:shadow-2xl";

/**
 * PDF and image notices take the full popup height, so the viewer can fit
 * the whole page or image inside it; Text notices grow with their content.
 */
export function noticeFrameClass(state: NoticeModalState): string {
  const media = state.status === "ready" && state.notice.format !== "TEXT";
  return media ? `${FRAME_BASE} md:h-[92vh]` : FRAME_BASE;
}
const FRAME_ANIMATION =
  "duration-200 data-open:animate-in data-closed:animate-out data-closed:fade-out-0 " +
  "data-open:slide-in-from-bottom md:data-open:slide-in-from-bottom-0 md:data-open:fade-in-0 md:data-open:zoom-in-95";

type NoticeModalProps = Omit<NoticeModalPanelProps, "inDialog"> & {
  open: boolean;
  /** Taking over from the server-rendered overlay: no entry animation. */
  handoff?: boolean;
  /** Called once the dialog's popup is in the DOM. */
  onPopupMount?: () => void;
};

export default function NoticeModal({ open, handoff = false, onPopupMount, ...panel }: NoticeModalProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) panel.onClose();
      }}
    >
      <DialogPortal>
        <DialogOverlay
          className={cn(
            "bg-black/50 supports-backdrop-filter:backdrop-blur-none",
            handoff && "animate-none!",
          )}
        />
        <DialogPrimitive.Popup
          data-testid="notice-modal"
          ref={(element) => {
            if (element) onPopupMount?.();
          }}
          className={cn(noticeFrameClass(panel.state), !handoff && FRAME_ANIMATION)}
        >
          <NoticeModalPanel {...panel} inDialog />
        </DialogPrimitive.Popup>
      </DialogPortal>
    </Dialog>
  );
}

/**
 * The popup as plain markup, for the server render of /resource-materials?n=<slug> (so
 * the notice, including Text content, is in the HTML) and for the moment
 * before the dialog takes over on the client.
 */
export function NoticeModalStatic(props: Omit<NoticeModalPanelProps, "inDialog">) {
  return (
    <div data-testid="notice-modal-static">
      {/* Matches the dialog's scroll lock from the first paint. */}
      <style>{"html{overflow:hidden}"}</style>
      <div className={NOTICE_OVERLAY_CLASS} aria-hidden="true" />
      <div role="dialog" aria-modal="true" aria-label={props.state.status === "ready" ? props.state.notice.title : "Notice"} className={noticeFrameClass(props.state)}>
        <NoticeModalPanel {...props} inDialog={false} />
      </div>
    </div>
  );
}
