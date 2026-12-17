import { optimizeArticleImages } from "@/lib/article-images";
import { toPublicFileLinks } from "@/lib/pdf-url";
import { sanitizeArticleHtml } from "@/lib/sanitize-html";
import { wrapNoticeTables } from "./notice-text-body";

/** Stored notice HTML -> safe HTML for display (defence in depth). */
export function noticeTextHtml(content: string | null): string {
  return wrapNoticeTables(optimizeArticleImages(toPublicFileLinks(sanitizeArticleHtml(content ?? ""))));
}
