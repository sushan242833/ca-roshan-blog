"use client";

// Loaded lazily (next/dynamic) by the popup for a Text notice fetched in the
// browser, so sanitize-html stays out of the page bundles.
import NoticeTextBody from "./notice-text-body";
import { noticeTextHtml } from "./notice-text-html";
import type { NoticeMedia } from "@/types/notice";

export default function NoticeTextSanitized({
  content,
  attachments,
}: {
  content: string | null;
  attachments: NoticeMedia[];
}) {
  return <NoticeTextBody html={noticeTextHtml(content)} attachments={attachments} />;
}
