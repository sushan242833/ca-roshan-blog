"use client";

import { useEffect, useState } from "react";
import ArticleToc from "@/components/blogs/article-toc";
import ReaderLoginPrompt from "@/components/reader/reader-login-prompt";
import {
  ReaderSessionExpiredError,
  fetchReaderChapter,
  fetchReaderPost,
  useReaderSession,
} from "@/lib/reader-session";
import type { UnlockedArticle } from "@/lib/unlocked-article";
import { LOCKED_CONTENT_CLASS } from "@/lib/constants";

// The body of a post (or chapter) that requires login. The static page only
// ever contains the preview the public API returned, so the full text is not
// in the page source or any cache. A signed-in reader's browser fetches the
// full text from the backend's reader routes and renders it here.
//
// The wrapper's class, LOCKED_CONTENT_CLASS, is what the Article structured
// data's hasPart.cssSelector points at.

type LockedTarget =
  | { kind: "post"; slug: string }
  | { kind: "chapter"; slug: string; chapterId: string };

interface LockedContentProps {
  /** Always the slug from the API response, never a route param. */
  target: LockedTarget;
  /** The public preview, already processed on the server; "" for none. */
  previewHtml: string;
}

// Each result remembers which request it answers, so a new session, target
// or retry reads as "loading" until its own answer arrives.
type Result =
  | { key: string; status: "ready"; article: UnlockedArticle }
  | { key: string; status: "error"; message: string };

async function loadUnlocked(target: LockedTarget): Promise<UnlockedArticle> {
  // Loaded on demand: anonymous visitors never download the HTML pipeline.
  const unlocked = await import("@/lib/unlocked-article");
  if (target.kind === "post") {
    return unlocked.unlockPost(await fetchReaderPost(target.slug));
  }
  return unlocked.unlockChapter(
    await fetchReaderChapter(target.slug, target.chapterId),
  );
}

function Preview({ html }: { html: string }) {
  if (!html) return null;
  return (
    <div className="relative">
      <div
        className="article-body article-body-detail"
        data-testid="locked-preview"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-linear-to-b from-transparent to-white"
      />
    </div>
  );
}

export default function LockedContent({ target, previewHtml }: LockedContentProps) {
  const session = useReaderSession();
  const token = session?.token ?? null;
  const [result, setResult] = useState<Result | null>(null);
  const [attempt, setAttempt] = useState(0);
  const targetKey =
    target.kind === "post" ? target.slug : `${target.slug}/${target.chapterId}`;
  const requestKey = `${token}|${targetKey}|${attempt}`;

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    loadUnlocked(target)
      .then((article) => {
        if (!cancelled) setResult({ key: requestKey, status: "ready", article });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        // An expired session clears itself, which re-renders with the prompt.
        if (err instanceof ReaderSessionExpiredError) return;
        setResult({
          key: requestKey,
          status: "error",
          message:
            err instanceof Error ? err.message : "The article could not be loaded.",
        });
      });
    return () => {
      cancelled = true;
    };
    // requestKey stands for token, target and attempt; target itself is a new
    // object on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const state = result?.key === requestKey ? result : { status: "loading" as const };

  if (!token) {
    return (
      <div className={LOCKED_CONTENT_CLASS}>
        <Preview html={previewHtml} />
        <ReaderLoginPrompt />
      </div>
    );
  }

  if (state.status === "ready") {
    const { article } = state;
    return (
      <div className={LOCKED_CONTENT_CLASS}>
        {article.headings.length > 0 && (
          <div className="mb-8">
            <ArticleToc headings={article.headings} />
          </div>
        )}
        <div
          className="article-body article-body-detail"
          data-testid="unlocked-content"
          dangerouslySetInnerHTML={{ __html: article.html }}
        />
        {article.pdf && (
          <div className="article-body article-body-detail mt-8">
            <a
              className="pdf-link-block"
              href={article.pdf.url}
              target="_blank"
              rel="noopener noreferrer"
              data-pdf-label={article.pdf.label}
            >
              {article.pdf.label}
            </a>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={LOCKED_CONTENT_CLASS}>
      <Preview html={previewHtml} />
      {state.status === "loading" ? (
        <p className="mt-6 text-center text-[14px] text-[#566475]" role="status">
          Loading the full article…
        </p>
      ) : (
        <div className="mt-6 text-center" role="alert">
          <p className="mb-3 text-[14px] text-red-700">{state.message}</p>
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            className="rounded border border-[#121c2a] px-4 py-2 text-[14px] font-medium"
          >
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
