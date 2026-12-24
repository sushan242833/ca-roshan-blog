import { SITE_NAME, SITE_URL } from "@/config/site.config";
import { htmlToPlainText } from "@/lib/format";
import { LOCKED_CONTENT_CLASS } from "@/lib/constants";

interface StructuredDataAuthor {
  name: string;
}

interface StructuredDataImage {
  url: string;
}

export interface ArticleSchemaInput {
  title: string;
  slug: string;
  excerpt?: string | null;
  metaDescription?: string | null;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  author?: StructuredDataAuthor | null;
  featuredImage?: StructuredDataImage | null;
  /** The post requires login: not free to read in full. */
  requiresLogin?: boolean;
  /** This page renders the locked section (a short post's preview + prompt). */
  locked?: boolean;
}

export interface Breadcrumb {
  name: string;
  path: string;
}

// Google requires structured data to describe what is actually on the page.
// Every field below is rendered by ArticleView — headline, author byline,
// published and updated dates, the featured image — so nothing here is a claim
// the page does not visibly support. Fields we cannot honestly fill (ratings,
// prices, a publisher logo we do not have) are simply omitted.
export function buildArticleSchema(post: ArticleSchemaInput) {
  const url = `${SITE_URL}/blogs/${encodeURIComponent(post.slug)}`;
  const description =
    post.metaDescription ??
    (post.excerpt ? htmlToPlainText(post.excerpt) : undefined);

  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    ...(description ? { description } : {}),
    // ArticleView displays both dates in the byline.
    datePublished: post.publishedAt ?? post.createdAt,
    dateModified: post.updatedAt,
    author: {
      "@type": "Person",
      name: post.author?.name ?? SITE_NAME,
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
    },
    // Only when the page actually shows one.
    ...(post.featuredImage?.url ? { image: [post.featuredImage.url] } : {}),
    // Google's markup for content behind a login: the article is not free,
    // and hasPart names the element that holds the locked part, so the
    // difference between what a crawler and a reader see is declared rather
    // than mistaken for cloaking. hasPart only where that element exists.
    ...(post.requiresLogin
      ? {
          isAccessibleForFree: false,
          ...(post.locked
            ? {
                hasPart: {
                  "@type": "WebPageElement",
                  isAccessibleForFree: false,
                  cssSelector: `.${LOCKED_CONTENT_CLASS}`,
                },
              }
            : {}),
        }
      : {}),
  };
}

// Mirrors the visible path a reader took to the article. Only emitted where the
// site really does present that hierarchy.
export function buildBreadcrumbSchema(crumbs: Breadcrumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: `${SITE_URL}${crumb.path}`,
    })),
  };
}

// The home page: tells search engines the site's name (shown above results in
// place of the bare domain) and that it is one site.
export function buildWebSiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL,
  };
}

export interface PersonSchemaInput {
  name: string;
  jobTitle?: string | null;
  description?: string | null;
  image?: string | null;
  location?: string | null;
  sameAs?: string[];
}

// The About page: who writes the articles. Every field is shown on that page
// (name, qualification, location, photo, bio) or linked from the footer
// (sameAs profiles). For finance content Google weighs visible author
// expertise, and this ties the articles' byline to a real, credentialed person.
export function buildPersonSchema(person: PersonSchemaInput) {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: person.name,
    url: `${SITE_URL}/about`,
    ...(person.jobTitle ? { jobTitle: person.jobTitle } : {}),
    ...(person.description ? { description: person.description } : {}),
    ...(person.image
      ? { image: new URL(person.image, SITE_URL).toString() }
      : {}),
    ...(person.location
      ? { address: { "@type": "PostalAddress", addressLocality: person.location } }
      : {}),
    ...(person.sameAs?.length ? { sameAs: person.sameAs } : {}),
  };
}

export function serializeJsonLd(schema: unknown): string {
  return JSON.stringify(schema).replace(/</g, "\\u003c");
}
