// Whether this browser can run the PDF viewer (pdf.js legacy build). Older
// browsers get the "Open full PDF / Download PDF" fallback instead of a blank
// area. The pdf.js legacy build polyfills newer JavaScript; what it cannot
// supply is checked here: module workers, streams, structured cloning and the
// canvas APIs it draws with.
export function isPdfViewerSupported(env: typeof globalThis = globalThis): boolean {
  try {
    return (
      typeof env.Worker === "function" &&
      typeof env.ReadableStream === "function" &&
      typeof env.structuredClone === "function" &&
      typeof env.TextDecoder === "function" &&
      typeof env.Path2D === "function" &&
      typeof env.IntersectionObserver === "function" &&
      typeof env.ResizeObserver === "function" &&
      typeof Array.prototype.at === "function" &&
      typeof Object.hasOwn === "function"
    );
  } catch {
    return false;
  }
}
