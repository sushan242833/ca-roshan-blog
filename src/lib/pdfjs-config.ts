export const PDFJS_BUILD = "legacy" as const;

export const PDFJS_BASE = "/pdfjs/";
export const PDFJS_WORKER_SRC = `${PDFJS_BASE}pdf.worker.min.mjs`;

/** getDocument() options. Memoised by being a module constant. */
export const PDFJS_DOCUMENT_OPTIONS = {
  cMapUrl: `${PDFJS_BASE}cmaps/`,
  cMapPacked: true,
  standardFontDataUrl: `${PDFJS_BASE}standard_fonts/`,
  wasmUrl: `${PDFJS_BASE}wasm/`,
  iccUrl: `${PDFJS_BASE}iccs/`,
  // The site's CSP has no 'unsafe-eval'; never let pdf.js try new Function().
  isEvalSupported: false,
} as const;
