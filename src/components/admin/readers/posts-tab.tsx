"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import Spinner from "@/components/ui/spinner";
import FormMessage from "@/components/ui/form-message";
import AdminPagination from "@/components/admin/admin-pagination";
import { useAuth } from "@/components/providers/auth-provider";
import { apiErrorMessage } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { ADMIN_READERS_PER_PAGE } from "@/lib/constants";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { PaginatedResponse, PaginationMeta } from "@/types/post";
import type {
  AdminPostReader,
  AdminReaderPost,
  AdminReaderPostState,
} from "@/types/reader-admin";
import {
  CELL_CLASS,
  HEAD_CLASS,
  NewsletterBadge,
  PostStateBadges,
  formatReaderDate,
} from "./reader-shared";

interface PostReadersResponse extends PaginatedResponse<AdminPostReader> {
  post: AdminReaderPostState;
}

function Loading({ label }: { label: string }) {
  return (
    <div className="mt-10 flex items-center justify-center gap-2 text-sm text-gray-400">
      <Spinner size={18} />
      {label}
    </div>
  );
}

// Who read one post.
function PostReaders({ post, onBack }: { post: AdminReaderPost; onBack: () => void }) {
  const { authedFetch } = useAuth();
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: queryKeys.postReaders(post.id, page),
    queryFn: () =>
      authedFetch<PostReadersResponse>(
        `/v1/admin/reader-posts/${encodeURIComponent(post.id)}/readers?page=${page}&limit=${ADMIN_READERS_PER_PAGE}`,
      ),
  });

  const readers = query.data?.items ?? [];
  const pagination: PaginationMeta | null = query.data?.pagination ?? null;

  return (
    <div className="mt-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-teal hover:underline"
      >
        <ArrowLeft size={16} />
        All posts
      </button>
      <h2 className="mt-4 font-serif text-xl font-bold text-brand-navy">
        {post.title}
        <PostStateBadges post={query.data?.post ?? post} />
      </h2>
      <p className="text-sm text-gray-500">
        {post.uniqueReaders} {post.uniqueReaders === 1 ? "reader" : "readers"}, {post.totalReads}{" "}
        {post.totalReads === 1 ? "read" : "reads"}
      </p>

      {query.isPending ? (
        <Loading label="Loading readers…" />
      ) : query.isError ? (
        <FormMessage
          type="error"
          className="mt-4"
          message={apiErrorMessage(query.error, "Failed to load who read this post.")}
        />
      ) : (
        <div className="mt-6 rounded-lg border border-gray-200 bg-white">
          {readers.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-gray-400">
              No one has read this post yet.
            </p>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className={HEAD_CLASS}>Reader</TableHead>
                    <TableHead className={HEAD_CLASS}>Reads</TableHead>
                    <TableHead className={HEAD_CLASS}>First read</TableHead>
                    <TableHead className={HEAD_CLASS}>Last read</TableHead>
                    <TableHead className={HEAD_CLASS}>Newsletter</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {readers.map((reader) => (
                    <TableRow key={reader.id}>
                      <TableCell className="px-6 py-4">
                        <span className="block text-sm font-medium text-brand-navy">{reader.name}</span>
                        <span className="block text-xs text-gray-400">{reader.email}</span>
                      </TableCell>
                      <TableCell className={CELL_CLASS}>{reader.readCount}</TableCell>
                      <TableCell className={CELL_CLASS}>{formatReaderDate(reader.firstReadAt)}</TableCell>
                      <TableCell className={CELL_CLASS}>{formatReaderDate(reader.lastReadAt)}</TableCell>
                      <TableCell className="px-6 py-4">
                        <NewsletterBadge subscribed={reader.newsletterSubscriber} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {pagination && (
                <AdminPagination page={page} pagination={pagination} noun="readers" onPageChange={setPage} />
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function PostsTab() {
  const { authedFetch } = useAuth();
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AdminReaderPost | null>(null);

  const query = useQuery({
    queryKey: queryKeys.readerPosts(page),
    queryFn: () =>
      authedFetch<PaginatedResponse<AdminReaderPost>>(
        `/v1/admin/reader-posts?page=${page}&limit=${ADMIN_READERS_PER_PAGE}`,
      ),
    enabled: selected === null,
  });

  if (selected) {
    return <PostReaders post={selected} onBack={() => setSelected(null)} />;
  }

  const posts = query.data?.items ?? [];
  const pagination = query.data?.pagination ?? null;

  if (query.isPending) return <Loading label="Loading posts…" />;
  if (query.isError) {
    return (
      <FormMessage
        type="error"
        className="mt-6"
        message={apiErrorMessage(query.error, "Failed to load locked posts.")}
      />
    );
  }

  return (
    <div className="mt-6 rounded-lg border border-gray-200 bg-white">
      {posts.length === 0 ? (
        <p className="px-6 py-12 text-center text-sm text-gray-400">
          No posts require login yet. Tick &ldquo;Requires login&rdquo; in the post editor to lock one.
        </p>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className={HEAD_CLASS}>Post</TableHead>
                <TableHead className={HEAD_CLASS}>Readers</TableHead>
                <TableHead className={HEAD_CLASS}>Total reads</TableHead>
                <TableHead className={HEAD_CLASS}>Last read</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {posts.map((post) => (
                <TableRow key={post.id}>
                  <TableCell className="px-6 py-4">
                    <button
                      type="button"
                      onClick={() => setSelected(post)}
                      className="text-left text-sm font-medium text-brand-navy hover:text-brand-teal hover:underline"
                    >
                      {post.title}
                    </button>
                    <PostStateBadges post={post} />
                  </TableCell>
                  <TableCell className={CELL_CLASS}>{post.uniqueReaders}</TableCell>
                  <TableCell className={CELL_CLASS}>{post.totalReads}</TableCell>
                  <TableCell className={CELL_CLASS}>{formatReaderDate(post.lastReadAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pagination && (
            <AdminPagination page={page} pagination={pagination} noun="posts" onPageChange={setPage} />
          )}
        </>
      )}
    </div>
  );
}
