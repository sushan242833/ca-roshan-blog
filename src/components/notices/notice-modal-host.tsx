"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { ApiRequestError } from "@/lib/api";
import { fetchPublicNotice, noticeFilterParams, readPublicNoticeFilters } from "@/lib/notices";
import NoticeModal, { NoticeModalStatic } from "./notice-modal";
import type { ModalNotice, NoticeModalState } from "./notice-modal-panel";
import { closeNotice, forgetOpenedNotice, switchNotice } from "./notice-url-state";

interface Loaded {
  key: string;
  state: NoticeModalState;
}

const noopSubscribe = () => () => {};

/**
 * Shows the notice named by ?n=<slug>. Opening is done by openNotice() (rows,
 * cards); this reads the URL, fetches the notice with the page's current
 * filters (so previous/next follow the same order) and renders the popup.
 *
 * `initialNotice` is the notice the server already fetched for a deep link:
 * it is rendered as plain markup on the server and handed over to the dialog
 * after hydration without a visible change.
 */
export default function NoticeModalHost({
  initialNotice = null,
}: {
  initialNotice?: ModalNotice | null;
}) {
  const params = useSearchParams();
  const slug = params.get("n") ?? "";
  const filters = useMemo(() => readPublicNoticeFilters(params), [params]);
  const filterKey = useMemo(
    () => `${noticeFilterParams({ ...filters, page: 1 }).toString()}|${filters.sort}`,
    [filters],
  );
  const [attempt, setAttempt] = useState(0);
  const key = slug ? `${slug}|${filterKey}|${attempt}` : "";

  const [loaded, setLoaded] = useState<Loaded | null>(() =>
    initialNotice && initialNotice.slug === slug
      ? { key, state: { status: "ready", notice: initialNotice } }
      : null,
  );
  const handoffCandidate = Boolean(initialNotice && initialNotice.slug === slug);
  // Fixed at mount: switching notices later must not replay the entry animation.
  const [handoff] = useState(handoffCandidate);
  const [popupMounted, setPopupMounted] = useState(false);

  // False on the server and while hydrating, true afterwards.
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);

  const loadedKey = loaded?.key ?? null;
  useEffect(() => {
    if (!key || loadedKey === key) return;
    const controller = new AbortController();
    fetchPublicNotice(slug, filters, { live: true, signal: controller.signal })
      .then((notice) => setLoaded({ key, state: { status: "ready", notice } }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const missing = err instanceof ApiRequestError && err.status === 404;
        setLoaded({ key, state: { status: missing ? "missing" : "error" } });
      });
    return () => controller.abort();
  }, [key, loadedKey, slug, filters]);

  // Back button (or any other change) removed ?n=.
  useEffect(() => {
    if (!slug) forgetOpenedNotice();
  }, [slug]);

  const onClose = useCallback(() => closeNotice(), []);
  const onNavigate = useCallback((next: string) => switchNotice(next), []);
  const onRetry = useCallback(() => setAttempt((value) => value + 1), []);
  const onPopupMount = useCallback(() => setPopupMounted(true), []);

  if (!slug) return null;

  const state: NoticeModalState =
    loaded && loaded.key === key ? loaded.state : { status: "loading" };
  const panel = { state, onClose, onNavigate, onRetry };

  // The server-rendered copy stays until the dialog is in the DOM, so there
  // is never a frame without the popup.
  const showStatic = handoffCandidate && (!isClient || !popupMounted);

  return (
    <>
      {showStatic && <NoticeModalStatic {...panel} />}
      {isClient && (
        <NoticeModal open {...panel} handoff={handoff} onPopupMount={onPopupMount} />
      )}
    </>
  );
}
