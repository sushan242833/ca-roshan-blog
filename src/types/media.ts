export type MediaKind = "image" | "document";

export interface MediaResponse {
  id: string;
  fileName: string;
  originalName: string;
  mimeType: string;
  kind: MediaKind;
  size: number;
  url: string;
  provider: string;
  inUse: boolean;
  createdAt: string;
  updatedAt: string;
}

export type MediaUsageRole = "featuredImage" | "content" | "pdf";

export interface MediaUsagePostReference {
  postId: string;
  title: string;
  slug: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  trashed: boolean;
  usedAs: MediaUsageRole[];
}

// How a notice uses a media item: its main file, an attachment, or embedded
// in its text body.
export type MediaUsageNoticeRole = "file" | "attachment" | "content";

export interface MediaUsageNoticeReference {
  noticeId: string;
  title: string;
  slug: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  trashed: boolean;
  usedAs: MediaUsageNoticeRole[];
}

export interface MediaUsage {
  inUse: boolean;
  posts: MediaUsagePostReference[];
  usedByAuthorAvatar: boolean;
  notices: MediaUsageNoticeReference[];
}
