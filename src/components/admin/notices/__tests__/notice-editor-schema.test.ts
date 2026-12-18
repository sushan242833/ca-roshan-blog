import { describe, expect, it } from "vitest";
import {
  EMPTY_NOTICE_FORM_VALUES,
  buildNoticeFormSchema,
  buildNoticePayload,
  formFieldForApiField,
  postingOf,
  type NoticeFormValues,
  type NoticePosting,
} from "@/components/admin/notices/notice-editor-schema";
import type { AdminNoticeDetail } from "@/types/notice";

const TODAY = "2026-12-15";
/** 15 Dec 2026, 3:00 PM in Kathmandu. */
const NOW = Date.parse("2026-12-15T15:00:00+05:45");
const schema = buildNoticeFormSchema(() => NOW);

function schemaFor(posting: NoticePosting) {
  return buildNoticeFormSchema(() => NOW, () => posting);
}

const PDF = {
  id: "11111111-1111-4111-8111-111111111111",
  url: "https://cdn.example.test/n.pdf",
  mimeType: "application/pdf",
  size: 1000,
  originalName: "n.pdf",
};
const IMAGE = { ...PDF, id: "22222222-2222-4222-8222-222222222222", mimeType: "image/jpeg", originalName: "n.jpg" };

const valid: NoticeFormValues = {
  ...EMPTY_NOTICE_FORM_VALUES,
  title: "Extension of deadline",
  format: "PDF",
  media: PDF,
  authorityId: "auth-1",
  releasedOn: "2026-12-12",
};

function issues(
  values: NoticeFormValues,
  using: ReturnType<typeof buildNoticeFormSchema> = schema,
): Record<string, string> {
  const result = using.safeParse(values);
  if (result.success) return {};
  return Object.fromEntries(
    result.error.issues.map((issue) => [issue.path.join("."), issue.message]),
  );
}

describe("notice form schema", () => {
  it("accepts a valid PDF notice", () => {
    expect(issues(valid)).toEqual({});
  });

  describe("title", () => {
    it("is required", () => {
      expect(issues({ ...valid, title: "   " })).toHaveProperty("title");
    });

    it("allows 300 characters, not 301", () => {
      expect(issues({ ...valid, title: "a".repeat(300) })).toEqual({});
      expect(issues({ ...valid, title: "a".repeat(301) })).toHaveProperty("title");
    });
  });

  describe("format requirements", () => {
    it("PDF needs a file", () => {
      expect(issues({ ...valid, media: null })).toHaveProperty("media", "Upload or choose a PDF.");
    });

    it("PDF needs a PDF, not an image", () => {
      expect(issues({ ...valid, media: IMAGE })).toHaveProperty("media");
    });

    it("IMAGE needs an image file", () => {
      expect(issues({ ...valid, format: "IMAGE", media: null })).toHaveProperty(
        "media",
        "Upload or choose an image.",
      );
      expect(issues({ ...valid, format: "IMAGE", media: PDF })).toHaveProperty("media");
      expect(issues({ ...valid, format: "IMAGE", media: IMAGE })).toEqual({});
    });

    it("TEXT needs readable text and no file", () => {
      const text = { ...valid, format: "TEXT" as const, media: null };
      expect(issues({ ...text, content: "" })).toHaveProperty("content");
      expect(issues({ ...text, content: "<p>&nbsp; </p><p></p>" })).toHaveProperty("content");
      expect(issues({ ...text, content: "<p>Deadline extended.</p>" })).toEqual({});
    });

    it("allows up to 5 attachments", () => {
      const text = { ...valid, format: "TEXT" as const, media: null, content: "<p>x</p>" };
      expect(issues({ ...text, attachments: Array(5).fill(PDF) })).toEqual({});
      expect(issues({ ...text, attachments: Array(6).fill(PDF) })).toHaveProperty("attachments");
    });
  });

  describe("authority and lengths", () => {
    it("requires an authority", () => {
      expect(issues({ ...valid, authorityId: "" })).toHaveProperty("authorityId");
    });

    it("caps the summary at 500 and the reference at 100", () => {
      expect(issues({ ...valid, summary: "s".repeat(500), referenceNo: "r".repeat(100) })).toEqual({});
      expect(issues({ ...valid, summary: "s".repeat(501) })).toHaveProperty("summary");
      expect(issues({ ...valid, referenceNo: "r".repeat(101) })).toHaveProperty("referenceNo");
    });
  });

  describe("released date", () => {
    it("is required and must be a real date", () => {
      expect(issues({ ...valid, releasedOn: "" })).toHaveProperty("releasedOn");
      expect(issues({ ...valid, releasedOn: "2026-02-30" })).toHaveProperty("releasedOn");
    });

    it("may be today but not in the future", () => {
      expect(issues({ ...valid, releasedOn: TODAY })).toEqual({});
      expect(issues({ ...valid, releasedOn: "2026-12-16" })).toHaveProperty(
        "releasedOn",
        "The release date cannot be in the future.",
      );
    });

    it("cannot be after the saved posted date of a live notice", () => {
      const live = schemaFor({ input: "2026-12-11T10:00", locked: true });
      expect(
        issues({ ...valid, releasedOn: "2026-12-12", postedAt: "2026-12-11T10:00" }, live),
      ).toHaveProperty(
        "releasedOn",
        "The release date cannot be after the date the notice is posted.",
      );
      expect(
        issues({ ...valid, releasedOn: "2026-12-11", postedAt: "2026-12-11T10:00" }, live),
      ).toEqual({});
    });

    // Regression: released 14 Dec, live since 15 Dec 3:46 PM. Saving it
    // unchanged must pass; the saved posted date is what counts.
    it("passes for a live notice saved without changes", () => {
      const live = schemaFor({ input: "2026-12-15T15:46", locked: true });
      expect(
        issues(
          { ...valid, status: "PUBLISHED", releasedOn: "2026-12-14", postedAt: "2026-12-15T15:46" },
          live,
        ),
      ).toEqual({});
      // Even if the field were somehow empty, a live notice uses its saved date.
      expect(
        issues({ ...valid, status: "PUBLISHED", releasedOn: "2026-12-14", postedAt: "" }, live),
      ).toEqual({});
    });

    it("compares against now when Posted on is empty", () => {
      expect(issues({ ...valid, releasedOn: TODAY, postedAt: "" })).toEqual({});
    });

    it("compares against a future posted date without complaint", () => {
      expect(issues({ ...valid, postedAt: "2026-12-20T10:00", status: "PUBLISHED" })).toEqual({});
    });
  });

  describe("pin and dates", () => {
    it("rejects a past unpin date only when pinned", () => {
      expect(issues({ ...valid, isPinned: true, pinUntil: "2026-12-14" })).toHaveProperty("pinUntil");
      expect(issues({ ...valid, isPinned: true, pinUntil: TODAY })).toEqual({});
      expect(issues({ ...valid, isPinned: false, pinUntil: "2026-12-14" })).toEqual({});
    });

    it("rejects a malformed posted time", () => {
      expect(issues({ ...valid, postedAt: "2026-12-12" })).toHaveProperty("postedAt");
    });
  });

  describe("posted on", () => {
    it("rejects a time in the past", () => {
      expect(issues({ ...valid, postedAt: "2026-12-15T14:59" })).toHaveProperty(
        "postedAt",
        "Posted on cannot be in the past.",
      );
      expect(issues({ ...valid, postedAt: "2026-12-10T09:00" })).toHaveProperty("postedAt");
    });

    it("accepts the current minute, a future time, or empty", () => {
      expect(issues({ ...valid, postedAt: "2026-12-15T15:00" })).toEqual({});
      expect(issues({ ...valid, postedAt: "2026-12-20T10:00" })).toEqual({});
      expect(issues({ ...valid, postedAt: "" })).toEqual({});
    });

    it("does not re-check an unchanged saved time on a notice that is not live", () => {
      // A draft that was live before keeps its original time.
      const draft = schemaFor({ input: "2026-12-14T09:00", locked: false });
      expect(
        issues({ ...valid, releasedOn: "2026-12-12", postedAt: "2026-12-14T09:00" }, draft),
      ).toEqual({});
      expect(issues({ ...valid, postedAt: "2026-12-14T10:00" }, draft)).toHaveProperty("postedAt");
    });

    it("ignores the field once the notice is live", () => {
      const live = schemaFor({ input: "2026-12-14T09:00", locked: true });
      expect(issues({ ...valid, postedAt: "2026-12-14T09:00" }, live)).toEqual({});
    });
  });
});

describe("postingOf", () => {
  const base = {
    status: "PUBLISHED",
    postedAt: "2026-12-15T10:01:08.831Z",
  } as AdminNoticeDetail;

  it("is locked for a published notice posted at or before now", () => {
    expect(postingOf(base, NOW + 60 * 60 * 1000)).toEqual({
      input: "2026-12-15T15:46",
      locked: true,
    });
  });

  it("is open for a scheduled, draft or new notice", () => {
    expect(postingOf(base, NOW).locked).toBe(false);
    expect(postingOf({ ...base, status: "DRAFT" }, NOW + 60 * 60 * 1000).locked).toBe(false);
    expect(postingOf(null, NOW)).toEqual({ input: "", locked: false });
  });
});

describe("buildNoticePayload", () => {
  it("sends the file for PDF and drops text and attachments", () => {
    const payload = buildNoticePayload({
      ...valid,
      content: "<p>leftover</p>",
      attachments: [PDF],
      postedAt: "2026-12-13T10:30",
      summary: "  ",
    });
    expect(payload).toMatchObject({
      mediaId: PDF.id,
      content: null,
      attachmentMediaIds: [],
      summary: null,
      postedAt: "2026-12-13T10:30:00+05:45",
    });
  });

  it("sends text and attachments for TEXT and no file", () => {
    const payload = buildNoticePayload({
      ...valid,
      format: "TEXT",
      content: "<p>Body</p>",
      attachments: [PDF, IMAGE],
    });
    expect(payload).toMatchObject({
      mediaId: null,
      content: "<p>Body</p>",
      attachmentMediaIds: [PDF.id, IMAGE.id],
    });
  });

  it("sends postedAt only when it changed, and never for a live notice", () => {
    const values = { ...valid, postedAt: "2026-12-20T10:00" };
    expect(buildNoticePayload({ ...valid, postedAt: "" })).not.toHaveProperty("postedAt");
    expect(buildNoticePayload(values, { input: "2026-12-20T10:00", locked: false })).not.toHaveProperty(
      "postedAt",
    );
    expect(buildNoticePayload(values, { input: "2026-12-14T09:00", locked: true })).not.toHaveProperty(
      "postedAt",
    );
    expect(
      buildNoticePayload({ ...valid, postedAt: "" }, { input: "2026-12-20T10:00", locked: false }),
    ).toHaveProperty("postedAt", null);
  });

  it("clears the pin end date when not pinned, and the pin when archiving", () => {
    expect(buildNoticePayload({ ...valid, isPinned: false, pinUntil: "2026-12-20" }).pinUntil).toBeNull();
    expect(buildNoticePayload({ ...valid, isPinned: true, status: "ARCHIVED" }).isPinned).toBe(false);
  });
});

describe("formFieldForApiField", () => {
  it("maps API fields onto form fields", () => {
    expect(formFieldForApiField("mediaId")).toBe("media");
    expect(formFieldForApiField("attachmentMediaIds[2]")).toBe("attachments");
    expect(formFieldForApiField("releasedOn")).toBe("releasedOn");
    expect(formFieldForApiField("body")).toBeNull();
  });
});
