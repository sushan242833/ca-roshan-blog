// Admin readers page: the shapes /v1/admin/readers and /v1/admin/reader-posts
// return. Dates are ISO strings.

export type ReaderSort = "newest" | "lastSignIn" | "mostRead";

export interface AdminReader {
  id: string;
  name: string;
  email: string;
  firstSignInAt: string;
  lastSignInAt: string;
  postsRead: number;
  newsletterSubscriber: boolean;
}

export interface AdminReaderStats {
  total: number;
  newLast30Days: number;
  activeLast30Days: number;
}

/** A post's state now: reading history keeps posts unpublished, unlocked or trashed later. */
export interface AdminReaderPostState {
  id: string;
  title: string;
  slug: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  requiresLogin: boolean;
  trashed: boolean;
}

export interface AdminReaderRead {
  post: AdminReaderPostState;
  readCount: number;
  firstReadAt: string;
  lastReadAt: string;
}

export interface AdminReaderDetail extends AdminReader {
  reads: AdminReaderRead[];
}

export interface AdminReaderPost extends AdminReaderPostState {
  uniqueReaders: number;
  totalReads: number;
  lastReadAt: string | null;
}

export interface AdminPostReader {
  id: string;
  name: string;
  email: string;
  readCount: number;
  firstReadAt: string;
  lastReadAt: string;
  newsletterSubscriber: boolean;
}
