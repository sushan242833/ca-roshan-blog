import { FileText, Image as ImageIcon } from "lucide-react";
import { formatFileSize } from "@/lib/format";
import { noticeFileUrl } from "@/lib/notices";
import type { NoticeMedia } from "@/types/notice";

/** Wraps each table so a wide one scrolls sideways inside its own box. */
export function wrapNoticeTables(html: string): string {
  return html
    .replace(/<table(?=[\s>])/g, '<div class="table-scroll"><table')
    .replace(/<\/table>/g, "</table></div>");
}

/**
 * A Text notice. `html` must already be sanitised: on the server for a
 * notice rendered there, else by notice-text-sanitized.tsx (a lazily loaded
 * chunk, so sanitize-html never enters the page bundle).
 */
export default function NoticeTextBody({
  html,
  attachments,
}: {
  html: string;
  attachments: NoticeMedia[];
}) {
  return (
    <div className="w-full px-5 py-6 md:px-8">
      <div
        className="article-body notice-text-body"
        data-testid="notice-text"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {attachments.length > 0 && (
        <section className="mt-8 border-t border-gray-200 pt-5" aria-label="Attachments">
          <h3 className="mb-3 text-sm font-semibold text-brand-navy">Attachments</h3>
          <ul className="flex flex-wrap gap-3">
            {attachments.map((attachment) => {
              const Icon = attachment.mimeType.startsWith("image/") ? ImageIcon : FileText;
              return (
                <li key={attachment.id}>
                  <a
                    href={noticeFileUrl(attachment)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex max-w-xs items-center gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2 transition-colors hover:border-brand-teal"
                  >
                    <Icon size={18} className="shrink-0 text-brand-teal" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-brand-navy">
                        {attachment.originalName}
                      </span>
                      <span className="block text-xs text-gray-500">
                        {formatFileSize(attachment.size)}
                      </span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
