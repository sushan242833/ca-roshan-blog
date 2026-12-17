import { NOTICE_STATUS_PILL } from "@/lib/notices";
import type { PostStatus } from "@/types/post";

export const POST_STATUS_LABEL: Record<PostStatus, string> = {
  PUBLISHED: "Published",
  DRAFT: "Draft",
  ARCHIVED: "Archived",
};

// The same colours as the notice status pills, so a status looks the same
// everywhere in the admin: Published green, Draft gray, Archived slate.
export const POST_STATUS_BADGE_CLASS: Record<PostStatus, string> = {
  PUBLISHED: NOTICE_STATUS_PILL.PUBLISHED.className,
  DRAFT: NOTICE_STATUS_PILL.DRAFT.className,
  ARCHIVED: NOTICE_STATUS_PILL.ARCHIVED.className,
};
