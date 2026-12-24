import { DEFAULT_PDF_LABEL } from "@/lib/constants";
import { hasPdfLinkBlock, processArticleHtml } from "@/lib/article-html";
import { isValidPdfUrl, toPublicFileUrl } from "@/lib/pdf-url";
import type { TocHeading } from "@/lib/toc";
import type { ChapterDetailResponse, PostDetailResponse } from "@/types/post";

// Turns a signed-in reader's full post or chapter into renderable HTML with
// the same pipeline ArticleView and ChapterView use. Loaded with import() by
// LockedContent only after sign-in, so anonymous visitors never download it.

export interface UnlockedArticle {
  html: string;
  headings: TocHeading[];
  /** The post's PDF link, when the body does not already contain one. */
  pdf: { url: string; label: string } | null;
}

export function unlockPost(post: PostDetailResponse): UnlockedArticle {
  const { sanitized, html, headings } = processArticleHtml(post.content, {
    publicFileLinks: true,
  });
  const pdfUrl =
    post.pdfUrl && isValidPdfUrl(post.pdfUrl) && !hasPdfLinkBlock(sanitized)
      ? toPublicFileUrl(post.pdfUrl)
      : null;
  return {
    html,
    headings,
    pdf: pdfUrl
      ? { url: pdfUrl, label: post.pdfLabel?.trim() || DEFAULT_PDF_LABEL }
      : null,
  };
}

export function unlockChapter(data: ChapterDetailResponse): UnlockedArticle {
  const { html, headings } = processArticleHtml(data.chapter.html);
  return { html, headings, pdf: null };
}
