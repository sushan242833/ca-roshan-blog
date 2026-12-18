import { Download, ExternalLink, FileText } from "lucide-react";

/** Placeholder while the viewer (and pdf.js) load. */
export function PdfLoading() {
  return (
    <div
      className="flex min-h-[50vh] items-center justify-center bg-gray-100 text-sm text-gray-500"
      role="status"
    >
      Loading PDF…
    </div>
  );
}

const TEAL_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-md bg-brand-teal px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-teal-dark";
const OUTLINE_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-md border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-brand-navy transition-colors hover:border-brand-teal hover:text-brand-teal";

export function PdfActionButtons({
  fileUrl,
  downloadUrl,
  className = "",
}: {
  fileUrl: string;
  downloadUrl: string;
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-3 sm:flex-row sm:justify-center ${className}`}>
      <a href={fileUrl} target="_blank" rel="noopener noreferrer" className={TEAL_BUTTON}>
        <ExternalLink size={16} aria-hidden="true" />
        Open full PDF
      </a>
      <a href={downloadUrl} download className={OUTLINE_BUTTON}>
        <Download size={16} aria-hidden="true" />
        Download PDF
      </a>
    </div>
  );
}

/** Shown instead of the viewer when pdf.js cannot run or the file fails to load. */
export default function PdfFallback({
  fileUrl,
  downloadUrl,
}: {
  fileUrl: string;
  downloadUrl: string;
}) {
  return (
    <div
      data-testid="pdf-fallback"
      className="flex flex-col items-center gap-3 px-6 py-12 text-center"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF2F2] text-[#B91C1C]">
        <FileText size={22} aria-hidden="true" />
      </span>
      <p className="font-semibold text-brand-navy">This PDF can&rsquo;t be shown here</p>
      <p className="max-w-sm text-sm text-gray-500">
        Open it in a new tab or download it to read the full notice.
      </p>
      <PdfActionButtons fileUrl={fileUrl} downloadUrl={downloadUrl} className="mt-2" />
    </div>
  );
}
