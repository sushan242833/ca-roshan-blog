import { z } from "zod";
import {
  ALLOWED_DOCUMENT_TYPES,
  ALLOWED_IMAGE_TYPES,
  MAX_META_DESCRIPTION_LENGTH,
  MAX_META_TITLE_LENGTH,
  MAX_NOTICE_ATTACHMENTS,
  MAX_NOTICE_REFERENCE_NO_LENGTH,
  MAX_NOTICE_SUMMARY_LENGTH,
  MAX_NOTICE_TITLE_LENGTH,
} from "@/lib/constants";
import {
  isoToKathmanduInput,
  kathmanduInputToIso,
  kathmanduInputToTime,
  parseIsoDate,
  todayInKathmandu,
} from "@/lib/nepali-date";
import { capitalizeFirstLetter } from "@/lib/notices";
import type {
  AdminNoticeDetail,
  NoticeAuthority,
  NoticeCreatePayload,
  NoticeDetail,
  NoticeMedia,
} from "@/types/notice";

// Client mirror of the backend's notice rules (notice.validation.ts for
// shapes, notice.service.ts for R4/R5 and pinUntil). The API stays the
// authority; this only catches mistakes before a round trip.

const mediaSchema = z.object({
  id: z.string(),
  url: z.string(),
  mimeType: z.string(),
  size: z.number(),
  originalName: z.string(),
});

const optionalDate = z
  .string()
  .refine((value) => value === "" || parseIsoDate(value) !== null, "Enter a valid date.");

/** Same test as the backend's hasReadableText. */
export function hasReadableText(html: string): boolean {
  return (
    html
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;|&#160;/gi, " ")
      .trim().length > 0
  );
}

/**
 * What the saved notice says about "Posted on" (when it appears on the site).
 * A new notice has no saved time and is never locked.
 */
export interface NoticePosting {
  /** The saved postedAt as a Kathmandu "YYYY-MM-DDTHH:mm", or "" if none. */
  input: string;
  /** Live (published, posted at or before now): Posted on can no longer change. */
  locked: boolean;
}

export const NEW_NOTICE_POSTING: NoticePosting = { input: "", locked: false };

export function postingOf(notice: AdminNoticeDetail | null, now: number): NoticePosting {
  if (!notice) return NEW_NOTICE_POSTING;
  const postedTime = notice.postedAt ? new Date(notice.postedAt).getTime() : null;
  return {
    input: isoToKathmanduInput(notice.postedAt),
    locked: notice.status === "PUBLISHED" && postedTime !== null && postedTime <= now,
  };
}

/** The current minute in Kathmandu, as a datetime-local value. */
export function kathmanduNowInput(now: number): string {
  return isoToKathmanduInput(new Date(now).toISOString());
}

/**
 * `getNow` returns the current time (epoch ms); `getPosting` the saved notice's
 * Posted on state, read at validation time so it follows saves.
 */
export function buildNoticeFormSchema(
  getNow: () => number,
  getPosting: () => NoticePosting = () => NEW_NOTICE_POSTING,
) {
  return z
    .object({
      title: z
        .string()
        .trim()
        .min(1, "Title is required.")
        .max(MAX_NOTICE_TITLE_LENGTH, `Title must be at most ${MAX_NOTICE_TITLE_LENGTH} characters.`),
      format: z.enum(["PDF", "IMAGE", "TEXT"]),
      media: mediaSchema.nullable(),
      content: z.string(),
      attachments: z
        .array(mediaSchema)
        .max(MAX_NOTICE_ATTACHMENTS, `A notice can have at most ${MAX_NOTICE_ATTACHMENTS} attachments.`),
      summary: z
        .string()
        .max(MAX_NOTICE_SUMMARY_LENGTH, `Summary must be at most ${MAX_NOTICE_SUMMARY_LENGTH} characters.`),
      metaTitle: z
        .string()
        .max(MAX_META_TITLE_LENGTH, `Meta title must be at most ${MAX_META_TITLE_LENGTH} characters.`),
      metaDescription: z
        .string()
        .max(
          MAX_META_DESCRIPTION_LENGTH,
          `Meta description must be at most ${MAX_META_DESCRIPTION_LENGTH} characters.`,
        ),
      authorityId: z.string().min(1, "Choose the issuing authority."),
      referenceNo: z
        .string()
        .max(
          MAX_NOTICE_REFERENCE_NO_LENGTH,
          `Reference must be at most ${MAX_NOTICE_REFERENCE_NO_LENGTH} characters.`,
        ),
      releasedOn: z
        .string()
        .min(1, "Enter the release date.")
        .refine((value) => parseIsoDate(value) !== null, "Enter a valid date."),
      status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
      /** Kathmandu "YYYY-MM-DDTHH:mm", or "" for "now when published". */
      postedAt: z
        .string()
        .refine(
          (value) => value === "" || kathmanduInputToIso(value) !== null,
          "Enter a valid date and time.",
        ),
      isPinned: z.boolean(),
      pinUntil: optionalDate,
      archiveAfter: optionalDate,
    })
    .superRefine((values, ctx) => {
      // R5: what each format needs.
      if (values.format === "TEXT") {
        if (!hasReadableText(values.content)) {
          ctx.addIssue({ code: "custom", path: ["content"], message: "Write the notice text." });
        }
      } else if (!values.media) {
        ctx.addIssue({
          code: "custom",
          path: ["media"],
          message: values.format === "PDF" ? "Upload or choose a PDF." : "Upload or choose an image.",
        });
      } else if (
        values.format === "PDF"
          ? !ALLOWED_DOCUMENT_TYPES.includes(values.media.mimeType)
          : !ALLOWED_IMAGE_TYPES.includes(values.media.mimeType)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["media"],
          message:
            values.format === "PDF"
              ? "A PDF notice needs a PDF file."
              : "An image notice needs a JPEG, PNG or WEBP image.",
        });
      }

      const now = getNow();
      const today = todayInKathmandu(new Date(now));
      const posting = getPosting();

      // Posted on: a time picked now must not be in the past (to the minute,
      // as the field shows it). The saved value, unchanged, is not re-checked:
      // a draft that was live before keeps its original time.
      const postedChanged = !posting.locked && values.postedAt !== posting.input;
      if (
        postedChanged &&
        values.postedAt &&
        kathmanduInputToTime(values.postedAt) !== null &&
        values.postedAt < kathmanduNowInput(now)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["postedAt"],
          message: "Posted on cannot be in the past.",
        });
      }

      // R4: not in the future, and not after the posted date: the saved one
      // once live, else the chosen time, else now (empty = now when published).
      if (parseIsoDate(values.releasedOn)) {
        const postedInput = posting.locked ? posting.input : values.postedAt;
        const postedOn = postedInput ? postedInput.slice(0, 10) : today;
        if (values.releasedOn > today) {
          ctx.addIssue({
            code: "custom",
            path: ["releasedOn"],
            message: "The release date cannot be in the future.",
          });
        } else if (postedOn && values.releasedOn > postedOn) {
          ctx.addIssue({
            code: "custom",
            path: ["releasedOn"],
            message: "The release date cannot be after the date the notice is posted.",
          });
        }
      }

      if (values.isPinned && values.pinUntil && values.pinUntil < today) {
        ctx.addIssue({
          code: "custom",
          path: ["pinUntil"],
          message: "The unpin date must be today or later.",
        });
      }
    });
}

export type NoticeFormValues = z.infer<ReturnType<typeof buildNoticeFormSchema>>;

export const EMPTY_NOTICE_FORM_VALUES: NoticeFormValues = {
  title: "",
  format: "PDF",
  media: null,
  content: "",
  attachments: [],
  summary: "",
  metaTitle: "",
  metaDescription: "",
  authorityId: "",
  referenceNo: "",
  releasedOn: "",
  status: "DRAFT",
  postedAt: "",
  isPinned: false,
  pinUntil: "",
  archiveAfter: "",
};

export function isNoticeFormField(name: string): name is keyof NoticeFormValues {
  return name in EMPTY_NOTICE_FORM_VALUES;
}

/** Maps an API field name (e.g. "mediaId") to the form field that shows it. */
export function formFieldForApiField(field: string): keyof NoticeFormValues | null {
  if (field === "mediaId") return "media";
  if (field.startsWith("attachmentMediaIds")) return "attachments";
  return isNoticeFormField(field) ? field : null;
}

function toMedia(media: NoticeMedia): NoticeMedia {
  return {
    id: media.id,
    url: media.url,
    mimeType: media.mimeType,
    size: media.size,
    originalName: media.originalName,
  };
}

export function formValuesFromNotice(notice: AdminNoticeDetail): NoticeFormValues {
  return {
    title: notice.title,
    format: notice.format,
    media: notice.media ? toMedia(notice.media) : null,
    content: notice.content ?? "",
    attachments: notice.attachments.map(toMedia),
    summary: notice.summary ?? "",
    metaTitle: notice.metaTitle ?? "",
    metaDescription: notice.metaDescription ?? "",
    authorityId: notice.authority?.id ?? "",
    referenceNo: notice.referenceNo ?? "",
    releasedOn: notice.releasedOn,
    status: notice.status,
    postedAt: isoToKathmanduInput(notice.postedAt),
    // The API reports the effective pin; an expired pin loads as unpinned.
    isPinned: notice.isEffectivelyPinned,
    pinUntil: notice.isEffectivelyPinned ? (notice.pinUntil ?? "") : "",
    archiveAfter: notice.archiveAfter ?? "",
  };
}

/**
 * postedAt is sent only when it changed from the saved value, and never once
 * the notice is live: the server keeps the stored time otherwise.
 */
export function buildNoticePayload(
  values: NoticeFormValues,
  posting: NoticePosting = NEW_NOTICE_POSTING,
): NoticeCreatePayload {
  const isText = values.format === "TEXT";
  const summary = values.summary.trim();
  const referenceNo = values.referenceNo.trim();
  const sendPostedAt = !posting.locked && values.postedAt !== posting.input;
  return {
    title: values.title.trim(),
    format: values.format,
    mediaId: isText ? null : (values.media?.id ?? null),
    content: isText ? values.content : null,
    summary: summary || null,
    // Blank means "use the fallback", worked out when the page renders.
    metaTitle: values.metaTitle.trim() || null,
    metaDescription: values.metaDescription.trim() || null,
    authorityId: values.authorityId,
    referenceNo: referenceNo || null,
    releasedOn: values.releasedOn,
    ...(sendPostedAt
      ? { postedAt: values.postedAt ? kathmanduInputToIso(values.postedAt) : null }
      : {}),
    status: values.status,
    // Archiving drops the pin on the server; never ask for both.
    isPinned: values.status === "ARCHIVED" ? false : values.isPinned,
    pinUntil: values.isPinned && values.pinUntil ? values.pinUntil : null,
    archiveAfter: values.archiveAfter || null,
    attachmentMediaIds: isText ? values.attachments.map((media) => media.id) : [],
  };
}

/**
 * The notice as the public popup would show it, built from the editor's
 * current (possibly unsaved) values, for the admin Preview.
 */
export function previewNoticeFromValues(
  values: NoticeFormValues,
  authorities: readonly NoticeAuthority[],
  saved: { id: string; slug: string } | null,
): NoticeDetail {
  const isText = values.format === "TEXT";
  const summary = values.summary.trim();
  const referenceNo = values.referenceNo.trim();
  return {
    id: saved?.id ?? "preview",
    slug: saved?.slug ?? "preview",
    // As the public site will show it.
    title: capitalizeFirstLetter(values.title.trim()) || "Untitled notice",
    format: values.format,
    summary: summary || null,
    metaTitle: values.metaTitle.trim() || null,
    metaDescription: values.metaDescription.trim() || null,
    referenceNo: referenceNo || null,
    releasedOn: values.releasedOn,
    postedAt: values.postedAt ? kathmanduInputToIso(values.postedAt) : null,
    isPinned: values.isPinned,
    authority: authorities.find((authority) => authority.id === values.authorityId) ?? null,
    content: isText ? values.content : null,
    media: isText ? null : values.media,
    attachments: isText ? values.attachments : [],
  };
}
