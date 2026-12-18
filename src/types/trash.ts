import type { NoticeFormat, NoticeStatus } from "@/types/notice";
import type { PostStatus } from "@/types/post";

/** GET /v1/posts/admin/trash item. */
export interface TrashedPost {
  id: string;
  title: string;
  slug: string;
  /** The status it had when deleted; a restore brings it back with it. */
  status: PostStatus;
  deletedAt: string;
}

/** GET /v1/admin/notices/trash item. */
export interface TrashedNotice {
  id: string;
  title: string;
  slug: string;
  status: NoticeStatus;
  format: NoticeFormat;
  authority: {
    id: string;
    name: string;
    shortName: string;
    /** Deleted since: the notice cannot be restored. */
    deleted: boolean;
  } | null;
  deletedAt: string;
}
