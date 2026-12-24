import { buildToc, type TocHeading } from "@/lib/toc";
import { sanitizeArticleHtml } from "@/lib/sanitize-html";
import { optimizeArticleImages } from "@/lib/article-images";
import { toPublicFileLinks } from "@/lib/pdf-url";

// The one pipeline article HTML goes through before it is rendered:
// sanitise, give headings ids (and collect them for the contents list), wrap
// tables so they scroll, size images, and point file links at this site.
//
// Shared by ArticleView and ChapterView on the server and by the locked-post
// view in the browser, which loads it with import() only after a reader signs
// in, so a signed-in reader's full text renders exactly like a free post.

export interface ProcessedArticleHtml {
  /** Sanitised, before ids and rewrites; for checks such as "has a PDF block". */
  sanitized: string;
  html: string;
  headings: TocHeading[];
}

export interface ArticleHtmlOptions {
  /**
   * Rewrite Cloudinary file links to this site's /files/ proxy. ArticleView
   * does; ChapterView has never done it, and keeps not doing it.
   */
  publicFileLinks?: boolean;
}

function wrapTables(html: string): string {
  return html
    .replace(/<table(?=[\s>])/g, '<div class="table-scroll"><table')
    .replace(/<\/table>/g, "</table></div>");
}

export function processArticleHtml(
  raw: string,
  { publicFileLinks = false }: ArticleHtmlOptions = {},
): ProcessedArticleHtml {
  const sanitized = sanitizeArticleHtml(raw ?? "");
  const { html: withHeadingIds, headings } = buildToc(sanitized);
  const optimized = optimizeArticleImages(wrapTables(withHeadingIds));
  return {
    sanitized,
    html: publicFileLinks ? toPublicFileLinks(optimized) : optimized,
    headings,
  };
}

/** Whether article HTML already contains the editor's PDF link block. */
export function hasPdfLinkBlock(sanitized: string): boolean {
  return /class="[^"]*\bpdf-link-block\b[^"]*"/.test(sanitized);
}
