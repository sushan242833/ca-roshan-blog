import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { FEATURES } from "@/config/features";
import { SITE_NAME } from "@/config/site.config";
import { DEFAULT_OG_IMAGE, OG_BASE } from "@/lib/seo";
import WarmBackend from "@/components/warm-backend";
import NoticeModalHost from "@/components/notices/notice-modal-host";
import type { ModalNotice } from "@/components/notices/notice-modal-panel";
import NoticeAuthorityFilter, {
  NoticeFilterProvider,
  NoticeListRegion,
} from "@/components/notices/notice-authority-filter";
import NoticesBrowser from "@/components/notices/notices-browser";
import { noticeTextHtml } from "@/components/notices/notice-text-html";
import { PUBLIC_NOTICES_PER_PAGE } from "@/lib/constants";
import {
  fetchPublicNotice,
  fetchPublicNoticeAuthorities,
  fetchPublicNotices,
  NOTICES_PATH,
  noticeDescription,
  noticeSharePath,
  readPublicNoticeFilters,
} from "@/lib/notices";
import type {
  NoticeAuthority,
  PublicNoticeDetail,
  PublicNoticeListResponse,
} from "@/types/notice";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const PAGE_TITLE = "Resource Materials";
const PAGE_DESCRIPTION =
  "Official notices and circulars from the IRD, NRB, ICAN, OCR and other authorities, in one place.";

function slugParam(params: Record<string, string | string[] | undefined>): string {
  const value = params.n;
  return ((Array.isArray(value) ? value[0] : value) ?? "").trim();
}

/** The notice named by ?n=, or null when it is not (or no longer) visible. */
async function loadNotice(
  slug: string,
  authority = "",
): Promise<PublicNoticeDetail | null> {
  if (!slug) return null;
  try {
    return await fetchPublicNotice(slug, { authority });
  } catch {
    // Not visible (404) or unreachable: the page renders without a popup.
    return null;
  }
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  if (!FEATURES.notices) return {};
  const params = await searchParams;
  const notice = await loadNotice(slugParam(params));

  if (notice) {
    // The admin's SEO overrides win; blank ones fall back.
    // A complete title already, so the root site-name template is skipped.
    const title = notice.metaTitle || `${notice.title} | ${PAGE_TITLE}`;
    const description = notice.metaDescription || noticeDescription(notice);
    const url = noticeSharePath(notice.slug);
    return {
      title: { absolute: title },
      description,
      alternates: { canonical: url },
      openGraph: { ...OG_BASE, type: "article", title, description, url, images: [DEFAULT_OG_IMAGE] },
      twitter: { card: "summary", title, description },
    };
  }

  return {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    alternates: { canonical: NOTICES_PATH },
    openGraph: {
      ...OG_BASE,
      title: `${PAGE_TITLE} | ${SITE_NAME}`,
      description: PAGE_DESCRIPTION,
      url: NOTICES_PATH,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export default async function NoticesPage({ searchParams }: { searchParams: SearchParams }) {
  if (!FEATURES.notices) notFound();

  const params = await searchParams;
  const filters = readPublicNoticeFilters(params);
  const slug = slugParam(params);

  let data: PublicNoticeListResponse = {
    pinned: [],
    items: [],
    pagination: { page: 1, limit: PUBLIC_NOTICES_PER_PAGE, total: 0, totalPages: 0 },
  };
  let loadFailed = false;

  const [listResult, notice, authorities] = await Promise.all([
    fetchPublicNotices(filters).then(
      (value) => ({ ok: true as const, value }),
      (error: unknown) => ({ ok: false as const, error }),
    ),
    loadNotice(slug, filters.authority),
    // The filter is optional: without the list, the page simply has no filter.
    fetchPublicNoticeAuthorities().catch((error: unknown): NoticeAuthority[] => {
      console.error("Failed to fetch notice authorities:", error);
      return [];
    }),
  ]);
  const activeAuthority =
    authorities.find((authority) => authority.slug === filters.authority) ?? null;

  if (listResult.ok) {
    data = listResult.value;
  } else {
    console.error("Failed to fetch notices:", listResult.error);
    loadFailed = true;
    // Never cache an outage page for the revalidation window.
    await connection();
  }

  // A deep link renders with its popup open. Text is sanitised here, on the
  // server, so it is in the HTML and the browser needs no sanitiser for it.
  const initialNotice: ModalNotice | null = notice
    ? { ...notice, html: notice.format === "TEXT" ? noticeTextHtml(notice.content) : undefined }
    : null;

  return (
    <div data-fill-main className="flex-1 bg-[#f8f9ff]">
      <WarmBackend />
      <section className="py-12 md:py-16">
        <div className="mx-auto max-w-7xl px-6">
          <header className="mb-10 max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-teal">
              Updates &amp; Circulars
            </p>
            <h1 className="mt-3 font-serif text-4xl font-bold text-brand-navy md:text-5xl">
              {PAGE_TITLE}
            </h1>
            <p className="mt-4 text-gray-600">{PAGE_DESCRIPTION}</p>
          </header>

          {loadFailed ? (
            <div className="rounded-xl border border-gray-200 bg-white py-20 text-center">
              <p className="text-gray-500">
                We could not load notices right now. Please try again shortly.
              </p>
            </div>
          ) : (
            <NoticeFilterProvider active={filters.authority}>
              <NoticeAuthorityFilter authorities={authorities} active={filters.authority} />
              <NoticeListRegion>
                <NoticesBrowser
                  data={data}
                  filters={filters}
                  authorityName={activeAuthority?.name ?? null}
                  nowIso={new Date().toISOString()}
                />
              </NoticeListRegion>
            </NoticeFilterProvider>
          )}
        </div>
      </section>

      <Suspense fallback={null}>
        <NoticeModalHost initialNotice={initialNotice} />
      </Suspense>
    </div>
  );
}

