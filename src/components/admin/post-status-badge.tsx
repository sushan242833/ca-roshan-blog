import { POST_STATUS_BADGE_CLASS, POST_STATUS_LABEL } from "@/lib/post-status";
import type { PostStatus } from "@/types/post";

export default function PostStatusBadge({
  status,
  className,
}: {
  status: PostStatus;
  /** Extra layout classes, e.g. shrink-0 in a flex row. */
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${POST_STATUS_BADGE_CLASS[status]}${className ? ` ${className}` : ""}`}
    >
      {POST_STATUS_LABEL[status]}
    </span>
  );
}
