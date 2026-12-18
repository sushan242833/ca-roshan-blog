"use client";

// The pdf.js viewer. Only ever loaded through next/dynamic (ssr: false) from
// notice-pdf-body.tsx, so react-pdf and pdf.js stay out of every page bundle.

import { useCallback, useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import "react-pdf/dist/Page/AnnotationLayer.css";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, ZoomIn, ZoomOut } from "lucide-react";
import { PDFJS_DOCUMENT_OPTIONS, PDFJS_WORKER_SRC } from "@/lib/pdfjs-config";
import { PdfActionButtons, PdfLoading } from "./notice-pdf-fallback";
import { DESKTOP_QUERY, useMediaQuery } from "./use-media-query";

pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_SRC;

/** Zoom as a share of the popup's width (1 = page as wide as the popup). */
const ZOOM_STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];
const MIN_ZOOM = ZOOM_STEPS[0];
const MAX_ZOOM = ZOOM_STEPS[ZOOM_STEPS.length - 1];

/** "page": the whole first page fits; "width": the page is as wide as the popup. */
type Zoom = "page" | "width" | number;
/** A4 portrait, used to size pages before they render. */
const PAGE_RATIO = 1.414;
const FIT_BUTTON =
  "inline-flex items-center gap-1.5 rounded-md border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:border-brand-teal hover:text-brand-teal aria-pressed:border-brand-teal aria-pressed:bg-[#E6F4F0] aria-pressed:text-brand-teal-dark";
const ICON_BUTTON =
  "flex h-8 w-8 items-center justify-center rounded-md text-gray-600 transition-colors hover:bg-gray-100 hover:text-brand-navy disabled:opacity-40 disabled:hover:bg-transparent";

interface NoticePdfViewerProps {
  fileUrl: string;
  downloadUrl: string;
  title: string;
  onError: () => void;
}

/** A page slot that renders the real page once it comes near the viewport. */
function LazyPage({
  pageNumber,
  width,
  onVisible,
  registerSlot,
}: {
  pageNumber: number;
  width: number;
  onVisible: (pageNumber: number, ratio: number) => void;
  registerSlot: (pageNumber: number, element: HTMLDivElement | null) => void;
}) {
  const slotRef = useRef<HTMLDivElement | null>(null);
  const [near, setNear] = useState(pageNumber === 1);
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    const element = slotRef.current;
    if (!element) return;
    const loader = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setNear(true);
      },
      { rootMargin: "800px 0px" },
    );
    const tracker = new IntersectionObserver(
      ([entry]) => {
        if (entry) onVisible(pageNumber, entry.intersectionRatio);
      },
      { threshold: [0, 0.25, 0.5, 0.75, 1] },
    );
    loader.observe(element);
    tracker.observe(element);
    return () => {
      loader.disconnect();
      tracker.disconnect();
    };
  }, [pageNumber, onVisible]);

  return (
    <div
      ref={(element) => {
        slotRef.current = element;
        registerSlot(pageNumber, element);
      }}
      data-page={pageNumber}
      className="mx-auto bg-white shadow-sm"
      style={{ width, minHeight: height ?? Math.round(width * PAGE_RATIO) }}
    >
      {near && (
        <Page
          pageNumber={pageNumber}
          width={width}
          suspense={false}
          loading=""
          onLoadSuccess={(page) => {
            const viewport = page.getViewport({ scale: 1 });
            setHeight(Math.round((width * viewport.height) / viewport.width));
          }}
        />
      )}
    </div>
  );
}

export default function NoticePdfViewer({
  fileUrl,
  downloadUrl,
  title,
  onError,
}: NoticePdfViewerProps) {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const slotsRef = useRef(new Map<number, HTMLDivElement>());
  const ratiosRef = useRef(new Map<number, number>());
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  /** Width / height of page 1, for Fit page. */
  const [pageAspect, setPageAspect] = useState<number | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoomSetting, setZoomSetting] = useState<Zoom>("page");

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        setContainerSize({
          width: Math.floor(entry.contentRect.width),
          height: Math.floor(entry.contentRect.height),
        });
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const onVisible = useCallback((pageNumber: number, ratio: number) => {
    ratiosRef.current.set(pageNumber, ratio);
    let best = 1;
    let bestRatio = -1;
    for (const [page, value] of ratiosRef.current) {
      if (value > bestRatio) {
        best = page;
        bestRatio = value;
      }
    }
    setCurrentPage(best);
  }, []);

  const registerSlot = useCallback((pageNumber: number, element: HTMLDivElement | null) => {
    if (element) slotsRef.current.set(pageNumber, element);
    else slotsRef.current.delete(pageNumber);
  }, []);

  function goToPage(pageNumber: number) {
    slotsRef.current.get(pageNumber)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // Desktop pages sit inside the container's padding (contentRect excludes
  // it); mobile pages use the full width and the page scrolls.
  const fitWidth = containerSize.width;
  const fitPageZoom =
    pageAspect && containerSize.height > 0 && fitWidth > 0
      ? Math.min(1, (containerSize.height * pageAspect) / fitWidth)
      : 1;
  const zoom = !isDesktop
    ? 1
    : zoomSetting === "page"
      ? fitPageZoom
      : zoomSetting === "width"
        ? 1
        : zoomSetting;
  const pageWidth = Math.round(fitWidth * zoom);

  function zoomBy(direction: 1 | -1) {
    const next =
      direction > 0
        ? ZOOM_STEPS.find((step) => step > zoom + 0.01) ?? MAX_ZOOM
        : [...ZOOM_STEPS].reverse().find((step) => step < zoom - 0.01) ?? MIN_ZOOM;
    setZoomSetting(next);
  }

  const pageLabel = numPages > 0 ? `Page ${currentPage} of ${numPages}` : "Loading…";

  return (
    <div
      className={`flex flex-col bg-gray-100 ${isDesktop ? "min-h-0 flex-1" : ""}`}
      aria-label={`PDF: ${title}`}
    >
      {isDesktop && (
        <div
          data-print-hide
          className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-gray-200 bg-white px-4 py-2"
        >
          <div className="flex items-center gap-1 text-sm text-gray-700">
            <button
              type="button"
              className={ICON_BUTTON}
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage <= 1}
              aria-label="Previous page"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="min-w-24 text-center tabular-nums" aria-live="polite">
              {pageLabel}
            </span>
            <button
              type="button"
              className={ICON_BUTTON}
              onClick={() => goToPage(currentPage + 1)}
              disabled={numPages === 0 || currentPage >= numPages}
              aria-label="Next page"
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="flex items-center gap-1 text-sm text-gray-700">
            <button
              type="button"
              className={ICON_BUTTON}
              onClick={() => zoomBy(-1)}
              disabled={zoom <= MIN_ZOOM + 0.001}
              aria-label="Zoom out"
            >
              <ZoomOut size={16} />
            </button>
            <span className="w-12 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              className={ICON_BUTTON}
              onClick={() => zoomBy(1)}
              disabled={zoom >= MAX_ZOOM - 0.001}
              aria-label="Zoom in"
            >
              <ZoomIn size={16} />
            </button>
            <button
              type="button"
              onClick={() => setZoomSetting("page")}
              aria-pressed={zoomSetting === "page"}
              className={`${FIT_BUTTON} ml-1`}
            >
              <Minimize2 size={13} aria-hidden="true" />
              Fit page
            </button>
            <button
              type="button"
              onClick={() => setZoomSetting("width")}
              aria-pressed={zoomSetting === "width"}
              className={FIT_BUTTON}
            >
              <Maximize2 size={13} aria-hidden="true" />
              Fit width
            </button>
          </div>
        </div>
      )}

      {!isDesktop && numPages > 0 && (
        <p className="px-4 pt-3 text-center text-xs font-medium tabular-nums text-gray-500">
          {pageLabel}
        </p>
      )}

      <div
        ref={containerRef}
        className={isDesktop ? "min-h-0 flex-1 overflow-auto px-6 py-6" : "overflow-x-auto py-3"}
      >
        <Document
          file={fileUrl}
          options={PDFJS_DOCUMENT_OPTIONS}
          suspense={false}
          loading={<PdfLoading />}
          error=""
          onLoadSuccess={(pdf) => {
            setNumPages(pdf.numPages);
            void pdf
              .getPage(1)
              .then((page) => {
                const viewport = page.getViewport({ scale: 1 });
                setPageAspect(viewport.width / viewport.height);
              })
              .catch(() => {
                // Fit page falls back to fit width.
              });
          }}
          onLoadError={onError}
          onSourceError={onError}
          className="flex flex-col gap-4"
        >
          {pageWidth > 0 &&
            Array.from({ length: numPages }, (_, index) => (
              <LazyPage
                key={index + 1}
                pageNumber={index + 1}
                width={pageWidth}
                onVisible={onVisible}
                registerSlot={registerSlot}
              />
            ))}
        </Document>
      </div>

      {!isDesktop && (
        <PdfActionButtons
          fileUrl={fileUrl}
          downloadUrl={downloadUrl}
          className="border-t border-gray-200 bg-white px-4 py-4"
        />
      )}
    </div>
  );
}
