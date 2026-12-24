import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PostCard from "@/components/posts/post-card";
import Pagination from "@/components/blogs/pagination";
import { apiRequest } from "@/lib/api";
import { notFoundOrRethrow } from "@/lib/route-errors";
import {
  CONTENT_REVALIDATE_SECONDS,
  POSTS_PER_PAGE,
  STATIC_PAGE_REVALIDATE_SECONDS,
} from "@/lib/constants";
import type { PaginatedResponse, PostSummaryResponse } from "@/types/post";
import type { CategoryResponse } from "@/types/category";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const categories = await apiRequest<CategoryResponse[]>("/v1/categories");
    const category = categories.find((c) => c.slug === slug);
    if (!category) return { title: "Category" };
    const description =
      category.description?.trim() ||
      `Articles on ${category.name} in Nepal: analysis, updates and practical guidance.`;
    return {
      title: category.name,
      description,
      alternates: { canonical: `/categories/${slug}` },
    };
  } catch {
    return { title: "Category" };
  }
}

export default async function CategoryArchivePage({
  params,
  searchParams,
}: PageProps) {
  const { slug } = await params;
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, parseInt(pageParam ?? "1", 10) || 1);

  let category: CategoryResponse | undefined;
  let postsData: PaginatedResponse<PostSummaryResponse> = {
    items: [],
    pagination: { page: 1, limit: POSTS_PER_PAGE, total: 0, totalPages: 0 },
  };

  try {
    const [categories, posts] = await Promise.all([
      apiRequest<CategoryResponse[]>("/v1/categories", {
        next: { revalidate: STATIC_PAGE_REVALIDATE_SECONDS },
      }),
      apiRequest<PaginatedResponse<PostSummaryResponse>>(
        `/v1/posts?category=${encodeURIComponent(slug)}&page=${page}&limit=${POSTS_PER_PAGE}`,
        { next: { revalidate: CONTENT_REVALIDATE_SECONDS } },
      ),
    ]);

    category = categories.find((c) => c.slug === slug);
    postsData = posts;
  } catch (err) {
    // Reaching the "category not found" branch below because the API was
    // unreachable would 404 a live category page. An upstream failure is a 500.
    console.error("Failed to fetch category archive:", err);
    notFoundOrRethrow(err);
  }

  // Genuinely absent from a successful response: this category does not exist.
  if (!category) notFound();

  return (
    <div className="bg-white">
      {/* Category header */}
      <section className="py-12 md:py-16">
        <div className="mx-auto max-w-7xl px-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-brand-teal">
            Category
          </p>
          <h1 className="font-serif text-4xl font-bold text-brand-navy md:text-5xl">
            {category.name}
          </h1>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-6">
        <hr className="border-gray-200" />
      </div>

      {/* Posts grid */}
      <section className="py-10">
        <div className="mx-auto max-w-7xl px-6">
          {postsData.items.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {postsData.items.map((post, index) => (
                <PostCard key={post.id} post={post} variant="summary" priority={index === 0} />
              ))}
            </div>
          ) : (
            <p className="py-20 text-center text-gray-500">
              No articles in this category yet.
            </p>
          )}

          <Pagination
            currentPage={page}
            totalCount={postsData.pagination.total}
            limit={POSTS_PER_PAGE}
            basePath={`/categories/${slug}`}
          />
        </div>
      </section>
    </div>
  );
}
