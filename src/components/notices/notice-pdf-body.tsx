"use client";

import { Component, useState, useSyncExternalStore, type ReactNode } from "react";
import dynamic from "next/dynamic";
import PdfFallback, { PdfLoading } from "./notice-pdf-fallback";
import { isPdfViewerSupported } from "./pdf-support";

// pdf.js is only downloaded when a PDF notice is opened: this chunk is never
// part of the page bundle, and it never renders on the server.
const NoticePdfViewer = dynamic(() => import("./notice-pdf-viewer"), {
  ssr: false,
  loading: () => <PdfLoading />,
});

class PdfErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const noopSubscribe = () => () => {};

export default function NoticePdfBody({
  fileUrl,
  downloadUrl,
  title,
}: {
  fileUrl: string;
  downloadUrl: string;
  title: string;
}) {
  // Checked on the client only; the server renders the loading state.
  const supported = useSyncExternalStore(
    noopSubscribe,
    () => isPdfViewerSupported(),
    () => true,
  );
  const [failedFile, setFailedFile] = useState<string | null>(null);

  const fallback = <PdfFallback fileUrl={fileUrl} downloadUrl={downloadUrl} />;
  if (!supported || failedFile === fileUrl) return fallback;

  return (
    <PdfErrorBoundary key={fileUrl} fallback={fallback}>
      <NoticePdfViewer
        fileUrl={fileUrl}
        downloadUrl={downloadUrl}
        title={title}
        onError={() => setFailedFile(fileUrl)}
      />
    </PdfErrorBoundary>
  );
}
