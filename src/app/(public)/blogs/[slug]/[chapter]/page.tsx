import type { Metadata } from "next";
import ChapterView from "@/components/blogs/chapter-view";
import ViewTracker from "@/components/blogs/view-tracker";
import { apiRequest } from "@/lib/api";
import { notFoundOrRethrow } from "@/lib/route-errors";
import { CONTENT_REVALIDATE_SECONDS } from "@/lib/constants";
import { fetchChapterIndex } from "@/lib/posts";
import { SITE_NAME, SITE_URL } from "@/config/site.config";
import { htmlToPlainText } from "@/lib/format";
import { DEFAULT_OG_IMAGE, OG_BASE } from "@/lib/seo";
import { buildBreadcrumbSchema, serializeJsonLd } from "@/lib/structured-data";
import type {
  ChapterDetailResponse,
  ChapterManifestEntry,
  ChapterSummary,
} from "@/types/post";

interface PageProps {
  params: Promise<{ slug: string; chapter: string }>;
}

export async function generateStaticParams() {
  try {
    const manifest = await apiRequest<ChapterManifestEntry[]>(
      `/v1/posts/chapter-manifest`,
      { next: { revalidate: CONTENT_REVALIDATE_SECONDS } },
    );

    return manifest.flatMap(({ slug, chapterIds }) =>
      chapterIds.map((chapter) => ({ slug, chapter })),
    );
  } catch {
    // dynamicParams below still renders every chapter on demand.
    return [];
  }
}

export const dynamicParams = true;

async function fetchChapter(
  slug: string,
  chapter: string,
): Promise<ChapterDetailResponse> {
  return apiRequest<ChapterDetailResponse>(
    `/v1/posts/${slug}/chapters/${chapter}`,
    { next: { revalidate: CONTENT_REVALIDATE_SECONDS, tags: ["posts"] } },
  );
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug, chapter } = await params;
  try {
    const data = await fetchChapter(slug, chapter);
    const pageTitle = `${data.chapter.title} | ${data.title}`;
    // `title` gets the site name from the root template; the social title is
    // not templated, so it carries it explicitly.
    const title = `${pageTitle} | ${SITE_NAME}`;
    // The chapter's own summary first; otherwise the article's.
    const description =
      data.chapter.excerpt ??
      data.metaDescription ??
      (data.excerpt ? htmlToPlainText(data.excerpt) : undefined);
    return {
      title: pageTitle,
      description,
      // A locked chapter's page holds only its title and the sign-in prompt,
      // so it stays out of search results (and out of the sitemap).
      ...(data.locked ? { robots: { index: false, follow: true } } : {}),
      alternates: { canonical: `/blogs/${slug}/${chapter}` },
      openGraph: {
        ...OG_BASE,
        type: "article",
        url: `/blogs/${slug}/${chapter}`,
        title,
        description,
        images: data.featuredImage?.url
          ? [{ url: data.featuredImage.url, alt: data.title }]
          : [DEFAULT_OG_IMAGE],
        publishedTime: data.publishedAt ?? undefined,
        modifiedTime: data.updatedAt,
        authors: data.author?.name ? [data.author.name] : undefined,
      },
    };
  } catch {
    return {
      title: "Article",
      alternates: { canonical: `/blogs/${slug}/${chapter}` },
    };
  }
}

export default async function ChapterPage({ params }: PageProps) {
  const { slug, chapter } = await params;

  let data: ChapterDetailResponse;
  try {
    data = await fetchChapter(slug, chapter);
  } catch (err) {
    notFoundOrRethrow(err);
  }

  // Best-effort: the index only powers the jump menu and contents list, so a
  // failure here must degrade to prev/next navigation, never 404 a chapter
  // whose body already loaded fine.
  let chapters: ChapterSummary[] | undefined;
  try {
    chapters = (await fetchChapterIndex(slug)).chapters;
  } catch {
    chapters = undefined;
  }

  // ChapterView links back to the article, so this is the hierarchy the reader
  // sees: Home > Blogs > article > chapter.
  const breadcrumbs = buildBreadcrumbSchema([
    { name: "Home", path: "/" },
    { name: "Blogs", path: "/blogs" },
    { name: data.title, path: `/blogs/${encodeURIComponent(data.slug)}` },
    {
      name: data.chapter.title,
      path: `/blogs/${encodeURIComponent(data.slug)}/${encodeURIComponent(data.chapter.id)}`,
    },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbs) }}
      />
      {/* Same slug as the landing page, so all chapters share one visit. */}
      <ViewTracker slug={data.slug} />
      <ChapterView
        basePath={`/blogs/${slug}`}
        data={data}
        shareUrl={`${SITE_URL}/blogs/${slug}/${chapter}`}
        chapters={chapters}
      />
    </>
  );
}
