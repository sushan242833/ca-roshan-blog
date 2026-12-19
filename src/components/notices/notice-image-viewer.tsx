"use client";

import { useEffect, useRef, useState } from "react";
import { Expand, ExternalLink, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { noticeFileUrl, noticeImageSrc } from "@/lib/notices";
import type { NoticeMedia } from "@/types/notice";
import { DESKTOP_QUERY, useMediaQuery } from "./use-media-query";

const ZOOM_STEPS = [1, 1.5, 2, 3];
const ICON_BUTTON =
  "flex h-8 w-8 items-center justify-center rounded-md text-gray-600 transition-colors hover:bg-gray-100 hover:text-brand-navy disabled:opacity-40 disabled:hover:bg-transparent";

interface Size {
  width: number;
  height: number;
}

/**
 * An image notice on a light grey background. On desktop it opens with the
 * whole image fitted inside the popup (100%), and zoom is relative to that;
 * on mobile it fills the width and the browser's pinch zoom applies.
 * Delivered through Cloudinary (f_auto, q_auto); "View full size" opens the
 * original file.
 */
export default function NoticeImageViewer({
  media,
  title,
}: {
  media: Pick<NoticeMedia, "url" | "mimeType">;
  title: string;
}) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [zoomIndex, setZoomIndex] = useState(0);
  const zoom = ZOOM_STEPS[zoomIndex];
  const original = noticeFileUrl(media);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [frameSize, setFrameSize] = useState<Size | null>(null);
  const [imageSize, setImageSize] = useState<Size | null>(null);

  useEffect(() => {
    const frame = frameRef.current;
    // Without ResizeObserver the image just fills the width.
    if (!frame || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        setFrameSize({
          width: Math.floor(entry.contentRect.width),
          height: Math.floor(entry.contentRect.height),
        });
      }
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  // A server-rendered image can finish loading before hydration, when
  // onLoad is not listening yet.
  useEffect(() => {
    const image = imageRef.current;
    if (image?.complete && image.naturalWidth > 0) {
      setImageSize({ width: image.naturalWidth, height: image.naturalHeight });
    }
  }, []);

  // The width at which the whole image fits the frame, at most twice its
  // delivered size (so a small image is not blown up into a blur).
  const fitWidth =
    isDesktop && frameSize && imageSize && frameSize.width > 0 && frameSize.height > 0
      ? Math.floor(
          imageSize.width *
            Math.min(frameSize.width / imageSize.width, frameSize.height / imageSize.height, 2),
        )
      : null;

  function fullScreen() {
    const frame = frameRef.current;
    if (frame?.requestFullscreen) {
      void frame.requestFullscreen().catch(() => window.open(original, "_blank", "noopener"));
    } else {
      window.open(original, "_blank", "noopener");
    }
  }

  return (
    <div className="flex flex-col bg-gray-100 md:min-h-0 md:flex-1">
      {/* Desktop toolbar */}
      <div
        data-print-hide
        className="sticky top-0 z-10 hidden items-center justify-end gap-1 border-b border-gray-200 bg-white px-4 py-2 md:flex"
      >
        <button
          type="button"
          className={ICON_BUTTON}
          onClick={() => setZoomIndex((index) => Math.max(0, index - 1))}
          disabled={zoomIndex === 0}
          aria-label="Zoom out"
        >
          <ZoomOut size={16} />
        </button>
        <span className="w-12 text-center text-sm tabular-nums text-gray-700">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          className={ICON_BUTTON}
          onClick={() => setZoomIndex((index) => Math.min(ZOOM_STEPS.length - 1, index + 1))}
          disabled={zoomIndex === ZOOM_STEPS.length - 1}
          aria-label="Zoom in"
        >
          <ZoomIn size={16} />
        </button>
        <button
          type="button"
          className={ICON_BUTTON}
          onClick={() => setZoomIndex(0)}
          disabled={zoomIndex === 0}
          aria-label="Reset zoom"
        >
          <RotateCcw size={15} />
        </button>
        <button type="button" className={ICON_BUTTON} onClick={fullScreen} aria-label="Full screen">
          <Expand size={15} />
        </button>
      </div>

      <div
        ref={frameRef}
        className="overflow-auto bg-gray-100 md:min-h-0 md:flex-1 md:p-6 [&:fullscreen]:flex [&:fullscreen]:items-center [&:fullscreen]:justify-center"
        // Mobile: the browser's own pinch zoom works on the image.
        style={{ touchAction: "pan-x pan-y pinch-zoom" }}
      >
        {/* Centred while it fits; scrollable from the top-left once zoomed past the frame. */}
        <div className="md:flex md:min-h-full md:w-max md:min-w-full md:items-center md:justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary does the resizing; next/image needs fixed dimensions this file does not have. */}
          <img
            ref={imageRef}
            src={noticeImageSrc(media.url, 1800)}
            srcSet={`${noticeImageSrc(media.url, 900)} 900w, ${noticeImageSrc(media.url, 1800)} 1800w`}
            sizes="(min-width: 768px) 1052px, 100vw"
            alt={title}
            decoding="async"
            onLoad={(event) => {
              const image = event.currentTarget;
              setImageSize({ width: image.naturalWidth, height: image.naturalHeight });
            }}
            className="block h-auto max-w-none bg-white"
            style={{
              width: fitWidth ? Math.round(fitWidth * zoom) : isDesktop ? undefined : "100%",
              maxWidth: fitWidth ? "none" : "100%",
            }}
          />
        </div>
      </div>

      {/* Mobile */}
      <div data-print-hide className="flex items-center justify-between gap-3 bg-white px-4 py-3 md:hidden">
        <span className="text-xs text-gray-500">Pinch to zoom</span>
        <a
          href={original}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-teal"
        >
          <ExternalLink size={14} aria-hidden="true" />
          View full size
        </a>
      </div>
    </div>
  );
}
