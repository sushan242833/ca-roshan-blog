import type { NoticeAuthority, NoticeSummary, PublicNoticeListResponse } from "@/types/notice";
import type { ModalNotice } from "../notice-modal-panel";

/** 15 Dec 2026, 4:00 PM in Kathmandu. */
export const NOW = new Date("2026-12-15T16:00:00+05:45");
export const NOW_ISO = NOW.toISOString();

export const IRD: NoticeAuthority = {
  id: "a1",
  name: "Inland Revenue Department",
  shortName: "IRD",
  slug: "ird",
};
export const NRB: NoticeAuthority = { id: "a2", name: "Nepal Rastra Bank", shortName: "NRB", slug: "nrb" };

export function summary(overrides: Partial<NoticeSummary> = {}): NoticeSummary {
  return {
    id: "n1",
    slug: "vat-return-deadline",
    title: "VAT return deadline extended",
    format: "PDF",
    summary: null,
    referenceNo: "IRD/2083/45",
    releasedOn: "2026-12-12",
    postedAt: "2026-12-13T05:00:00.000Z",
    isPinned: false,
    authority: IRD,
    ...overrides,
  };
}

export function listResponse(
  overrides: Partial<PublicNoticeListResponse> & { total?: number } = {},
): PublicNoticeListResponse {
  const items = overrides.items ?? [summary()];
  const total = overrides.total ?? items.length;
  return {
    pinned: overrides.pinned ?? [],
    items,
    pagination: overrides.pagination ?? {
      page: 1,
      limit: 10,
      total,
      totalPages: Math.max(1, Math.ceil(total / 10)),
    },
  } as PublicNoticeListResponse;
}

export function modalNotice(overrides: Partial<ModalNotice> = {}): ModalNotice {
  return {
    ...summary(),
    content: null,
    metaTitle: null,
    metaDescription: null,
    media: {
      id: "m1",
      url: "https://res.cloudinary.com/demo/raw/upload/v12/notices/vat.pdf",
      mimeType: "application/pdf",
      size: 120_000,
      originalName: "vat.pdf",
    },
    attachments: [],
    previousSlug: "older-notice",
    nextSlug: "newer-notice",
    ...overrides,
  };
}
