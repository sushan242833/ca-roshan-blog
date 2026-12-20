"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlignLeft,
  CalendarClock,
  Check,
  Copy,
  Eye,
  FileText,
  Image as ImageIcon,
  X,
} from "lucide-react";
import NoticeModal from "@/components/notices/notice-modal";
import Spinner from "@/components/ui/spinner";
import FormMessage from "@/components/ui/form-message";
import RichTextEditor from "@/components/admin/rich-text-editor";
import { useUnsavedChangesGuard } from "@/components/admin/use-unsaved-changes-guard";
import { useAuth } from "@/components/providers/auth-provider";
import { ApiRequestError, apiErrorMessage } from "@/lib/api";
import {
  MAX_META_DESCRIPTION_LENGTH,
  MAX_META_TITLE_LENGTH,
  MAX_NOTICE_REFERENCE_NO_LENGTH,
  MAX_NOTICE_SUMMARY_LENGTH,
  MAX_NOTICE_TITLE_LENGTH,
} from "@/lib/constants";
import {
  formatKathmanduDateTime,
  formatKathmanduInput,
  kathmanduInputToTime,
  todayInKathmandu,
} from "@/lib/nepali-date";
import { NOTICE_API, noticeSharePath } from "@/lib/notices";
import { queryKeys } from "@/lib/query-keys";
import { revalidatePublicContent } from "@/lib/revalidate";
import type {
  AdminNoticeDetail,
  NoticeAuthority,
  NoticeAuthorityPayload,
  NoticeCreatePayload,
  NoticeDetail,
  NoticeFormat,
  PinLimitDetail,
} from "@/types/notice";
import AdBsDateField from "./ad-bs-date-field";
import AuthorityCombobox from "./authority-combobox";
import NoticeAttachmentsField from "./notice-attachments-field";
import { NoticeStatusPill } from "./notice-badges";
import NoticeFileField from "./notice-file-field";
import {
  EMPTY_NOTICE_FORM_VALUES,
  buildNoticeFormSchema,
  buildNoticePayload,
  formFieldForApiField,
  formValuesFromNotice,
  hasReadableText,
  kathmanduNowInput,
  postingOf,
  previewNoticeFromValues,
  type NoticeFormValues,
  type NoticePosting,
} from "./notice-editor-schema";
import PinLimitDialog, { pinLimitDetails } from "./pin-limit-dialog";
import { useNoticeActions } from "./use-notice-actions";

const LABEL = "block text-[13px] font-medium text-[#121c2a]";
const CARD = "rounded-xl border border-brand-muted bg-white p-5 shadow-[0_20px_40px_rgba(0,0,0,0.04)] sm:p-6";
const CARD_HEADING = "border-b border-gray-100 pb-3 text-[15px] font-semibold text-[#121c2a]";
const HELP = "mt-1.5 text-[12px] leading-relaxed text-[#566475]";
const ERROR = "mt-1.5 text-[12px] text-red-600";
const INPUT =
  "w-full rounded border border-brand-muted bg-white px-3 py-2 text-[14px] text-[#121c2a] placeholder:text-[#566475]/70 " +
  "focus:border-brand-teal-dark focus:outline-none focus:ring-1 focus:ring-brand-teal-dark";
const TEAL_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded bg-brand-teal-dark px-5 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-brand-teal disabled:opacity-60";
const OUTLINE_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded border border-brand-muted bg-white px-5 py-2.5 text-[14px] font-medium text-[#121c2a] transition-colors hover:border-brand-teal-dark hover:text-brand-teal-dark disabled:opacity-50";

const FORMAT_OPTIONS: {
  value: NoticeFormat;
  title: string;
  description: string;
  icon: typeof FileText;
}[] = [
  { value: "PDF", title: "Upload PDF", description: "Official circular or gazette PDF", icon: FileText },
  { value: "IMAGE", title: "Upload Image", description: "Scanned or photographed notice", icon: ImageIcon },
  { value: "TEXT", title: "Write Text", description: "Compose a formatted notice", icon: AlignLeft },
];

/**
 * draft: save as a draft (new notices only). publish: go live, or schedule.
 * save: keep whatever the Status select says (edit mode).
 */
type SaveTarget = "draft" | "publish" | "save";

export const UNPUBLISH_CONFIRM_MESSAGE = "This notice will be hidden from the website.";

interface PinLimitState {
  payload: NoticeCreatePayload;
  details: PinLimitDetail[];
  attempt: number;
}

/** A "YYYY-MM-DDTHH:mm" field read and shown in Kathmandu time. */
function KathmanduDateTimeField({
  id,
  value,
  onChange,
  invalid,
  min,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
  /** Earliest selectable Kathmandu "YYYY-MM-DDTHH:mm". */
  min?: string;
}) {
  return (
    <div className="flex items-stretch gap-2">
      <div
        className={`relative flex min-w-0 flex-1 items-center rounded border bg-white focus-within:border-brand-teal-dark focus-within:ring-1 focus-within:ring-brand-teal-dark ${
          invalid ? "border-red-400" : "border-brand-muted"
        }`}
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none flex-1 truncate px-3 py-2 text-[14px] tabular-nums ${
            value ? "text-[#121c2a]" : "text-[#566475]/70"
          }`}
        >
          {value ? formatKathmanduInput(value) : "Now, when published"}
        </span>
        <CalendarClock size={16} className="pointer-events-none mr-3 shrink-0 text-[#566475]" aria-hidden="true" />
        <input
          id={id}
          type="datetime-local"
          aria-label="Posted on (Nepal time)"
          value={value}
          min={min}
          onClick={(event) => {
            try {
              event.currentTarget.showPicker?.();
            } catch {
              // Typing still works.
            }
          }}
          onChange={(event) => onChange(event.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear posted on"
          className="shrink-0 rounded border border-brand-muted px-2 text-[#566475] hover:text-red-600"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

const currentTime = () => Date.now();

/**
 * Holds the saved notice's Posted on state for the form schema, which reads
 * it when validation runs (after the latest save), not during render.
 */
function createPostingStore() {
  let posting: NoticePosting = postingOf(null, 0);
  return {
    get: () => posting,
    set: (next: NoticePosting) => {
      posting = next;
    },
  };
}

interface NoticeEditorProps {
  noticeId?: string;
}

export default function NoticeEditor({ noticeId }: NoticeEditorProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { authedFetch, getAccessToken } = useAuth();
  const actions = useNoticeActions();
  const isEditMode = Boolean(noticeId);

  const [today] = useState(() => todayInKathmandu());
  // The clock the buttons and Posted on rules read; moved on after each save.
  // Validation itself reads Date.now() when it runs.
  const [now, setNow] = useState(() => Date.now());
  const [openedAt] = useState(() => Date.now());
  const [postingStore] = useState(createPostingStore);
  const schema = useMemo(
    () => buildNoticeFormSchema(currentTime, postingStore.get),
    [postingStore],
  );

  const [formError, setFormError] = useState("");
  const [pinLimit, setPinLimit] = useState<PinLimitState | null>(null);
  const [copied, setCopied] = useState(false);
  const [preview, setPreview] = useState<NoticeDetail | null>(null);
  const [savedNotice, setSavedNotice] = useState<AdminNoticeDetail | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    setError,
    clearErrors,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<NoticeFormValues>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY_NOTICE_FORM_VALUES,
  });

  useUnsavedChangesGuard(isDirty);

  const format = useWatch({ control, name: "format" });
  const title = useWatch({ control, name: "title" });
  const summary = useWatch({ control, name: "summary" });
  const metaTitle = useWatch({ control, name: "metaTitle" });
  const metaDescription = useWatch({ control, name: "metaDescription" });
  const status = useWatch({ control, name: "status" });
  const postedAt = useWatch({ control, name: "postedAt" });
  const isPinned = useWatch({ control, name: "isPinned" });

  const authoritiesQuery = useQuery({
    queryKey: queryKeys.noticeAuthorities,
    queryFn: () => authedFetch<NoticeAuthority[]>(NOTICE_API.authorities),
  });
  const noticeQuery = useQuery({
    queryKey: queryKeys.notice(noticeId ?? ""),
    queryFn: () => authedFetch<AdminNoticeDetail>(NOTICE_API.detail(noticeId ?? "")),
    enabled: isEditMode,
    // Always load the notice fresh when the editor opens: a cached copy can
    // be out of date (published, pinned or restored since), and the form
    // is filled only once.
    refetchOnMount: "always",
  });
  // Fresh = fetched (or saved) since the editor opened. A failed background
  // refetch later does not undo that.
  const noticeLoaded =
    !isEditMode ||
    (noticeQuery.data !== undefined && noticeQuery.dataUpdatedAt >= openedAt);

  const notice = savedNotice ?? (noticeLoaded ? (noticeQuery.data ?? null) : null);
  const authorities = authoritiesQuery.data ?? [];
  const posting = useMemo(() => postingOf(notice, now), [notice, now]);
  useEffect(() => {
    postingStore.set(posting);
  }, [posting, postingStore]);

  // Load the notice into the form once per id, from a fetch made after the
  // editor opened; later refetches must not overwrite edits in progress.
  const appliedIdRef = useRef<string | null>(null);
  useEffect(() => {
    const data = noticeQuery.data;
    if (data && noticeLoaded && appliedIdRef.current !== data.id) {
      appliedIdRef.current = data.id;
      reset(formValuesFromNotice(data));
    }
  }, [noticeQuery.data, noticeLoaded, reset]);

  // Auto-growing title: never truncated, however long.
  const titleRef = useRef<HTMLTextAreaElement | null>(null);
  // The button behind the save in flight; kept for the pin-limit retry.
  const saveTargetRef = useRef<SaveTarget>("save");
  useEffect(() => {
    const element = titleRef.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  }, [title]);
  const titleField = register("title");

  const createMutation = useMutation({
    mutationFn: (payload: NoticeCreatePayload) =>
      authedFetch<AdminNoticeDetail>(NOTICE_API.list, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  });
  const updateMutation = useMutation({
    mutationFn: (vars: { id: string; payload: NoticeCreatePayload }) =>
      authedFetch<AdminNoticeDetail>(NOTICE_API.detail(vars.id), {
        method: "PATCH",
        body: JSON.stringify(vars.payload),
      }),
  });

  function surfaceError(err: unknown) {
    if (!(err instanceof ApiRequestError)) {
      setFormError("Failed to save notice.");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const unmatched: string[] = [];
    let matchedAny = false;
    for (const issue of err.details ?? []) {
      const field = formFieldForApiField(issue.field);
      if (field) {
        setError(field, { type: "server", message: issue.message });
        matchedAny = true;
      } else {
        unmatched.push(issue.message);
      }
    }
    if (unmatched.length > 0) {
      setFormError([err.message, ...unmatched].join(" "));
    } else {
      setFormError(matchedAny ? "Please fix the highlighted field(s) below." : err.message);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function finishSave(saved: AdminNoticeDetail, created: boolean) {
    await actions.refresh(saved.id);
    queryClient.setQueryData(queryKeys.notice(saved.id), saved);
    appliedIdRef.current = saved.id;
    const savedAt = Date.now();
    postingStore.set(postingOf(saved, savedAt));
    setNow(savedAt);
    setSavedNotice(saved);
    reset(formValuesFromNotice(saved));
    toast.success(
      saved.status === "DRAFT"
        ? "Draft saved"
        : saved.status === "ARCHIVED"
          ? "Notice saved"
          : saved.displayStatus === "SCHEDULED"
            ? "Notice scheduled"
            : created
              ? "Notice published"
              : "Notice updated",
    );
    // Publish (or schedule) is done with the notice: back to the table.
    // A draft or other save stays in the editor to keep working.
    if (saveTargetRef.current === "publish" && saved.status === "PUBLISHED") {
      router.push("/admin/notices");
    } else if (created) {
      router.replace(`/admin/notices/${saved.id}/edit`);
    }
  }

  /** Sends the payload; throws only a PIN_LIMIT_REACHED retry failure. */
  async function save(payload: NoticeCreatePayload, fromPinDialog = false) {
    setFormError("");
    const currentId = notice?.id ?? noticeId;
    try {
      const saved = currentId
        ? await updateMutation.mutateAsync({ id: currentId, payload })
        : await createMutation.mutateAsync(payload);
      setPinLimit(null);
      await finishSave(saved, !currentId);
    } catch (err) {
      const details = pinLimitDetails(err);
      if (details) {
        setPinLimit((current) => ({
          payload,
          details,
          attempt: (current?.attempt ?? 0) + 1,
        }));
        return;
      }
      if (fromPinDialog) setPinLimit(null);
      surfaceError(err);
    }
  }

  function submit(target: SaveTarget) {
    saveTargetRef.current = target;
    if (target !== "save") {
      setValue("status", target === "draft" ? "DRAFT" : "PUBLISHED", { shouldDirty: true });
    }
    setFormError("");
    // A notice that is on the site (or scheduled) leaves it only when the
    // Status select says so, and only after a confirmation.
    const showing =
      notice?.status === "PUBLISHED" && notice.displayStatus !== "ARCHIVED";
    void handleSubmit(
      async (values) => {
        if (showing && values.status !== "PUBLISHED" && !window.confirm(UNPUBLISH_CONFIRM_MESSAGE)) {
          return;
        }
        await save(buildNoticePayload(values, postingStore.get()));
      },
      () => {
        setFormError("Please fix the highlighted field(s) below.");
        window.scrollTo({ top: 0, behavior: "smooth" });
      },
    )();
  }

  function hasFormatData(): boolean {
    const values = getValues();
    return (
      values.media !== null ||
      values.attachments.length > 0 ||
      hasReadableText(values.content)
    );
  }

  function changeFormat(next: NoticeFormat) {
    if (next === getValues("format")) return;
    if (
      hasFormatData() &&
      !window.confirm(
        "Switching the format removes the file, text and attachments you added. Switch anyway?",
      )
    ) {
      return;
    }
    setValue("media", null, { shouldDirty: true });
    setValue("content", "", { shouldDirty: true });
    setValue("attachments", [], { shouldDirty: true });
    setValue("format", next, { shouldDirty: true });
    clearErrors(["media", "content", "attachments"]);
  }

  async function createAuthority(payload: NoticeAuthorityPayload): Promise<NoticeAuthority> {
    try {
      const created = await authedFetch<NoticeAuthority>(NOTICE_API.adminAuthorities, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      queryClient.setQueryData<NoticeAuthority[]>(queryKeys.noticeAuthorities, (prev) => [
        ...(prev ?? []),
        created,
      ]);
      void queryClient.invalidateQueries({ queryKey: queryKeys.noticeAuthorities });
      await revalidatePublicContent("notices", getAccessToken());
      toast.success(`Added ${created.shortName}`);
      return created;
    } catch (err) {
      if (err instanceof ApiRequestError) {
        const detail = err.details?.map((issue) => issue.message).join(" ");
        throw new Error(detail || err.message);
      }
      throw err;
    }
  }

  async function copyShareLink(path: string) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
      setCopied(true);
      toast.success("Link copied");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy the link.");
    }
  }

  // ── Loading / error ────────────────────────────────────────────────
  if (authoritiesQuery.isPending || (!noticeLoaded && !noticeQuery.isError)) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-sm text-gray-400">
        <Spinner size={18} />
        Loading…
      </div>
    );
  }

  const loadError = authoritiesQuery.error ?? (noticeLoaded ? null : noticeQuery.error);
  if (loadError) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16 text-center">
        <FormMessage
          type="error"
          message={apiErrorMessage(loadError, "Failed to load the notice.")}
        />
        <Link
          href="/admin/notices"
          className="mt-4 inline-block text-[14px] font-medium text-brand-teal-dark hover:underline"
        >
          Back to Resource Materials
        </Link>
      </div>
    );
  }

  // Buttons follow the post editor: a new notice gets Save Draft + Publish, a
  // draft Save Changes + Publish, and a published or archived notice only
  // Save Changes, which keeps the Status select's value. "Publish" reads
  // "Schedule" while Posted on is in the future.
  const savedStatus = notice?.status ?? null;
  const postedTime = postedAt ? kathmanduInputToTime(postedAt) : null;
  const isFuturePosting = !posting.locked && postedTime !== null && postedTime > now;
  const goLiveLabel = isFuturePosting ? "Schedule" : "Publish";
  const showGoLive = savedStatus === null || savedStatus === "DRAFT";
  const busy = isSubmitting || createMutation.isPending || updateMutation.isPending;
  const sharePath = notice ? noticeSharePath(notice.slug) : null;
  const savedPostedAt = notice?.postedAt ?? null;

  const previewButton = (
    <button
      type="button"
      onClick={() =>
        setPreview(
          previewNoticeFromValues(
            getValues(),
            authorities,
            notice ? { id: notice.id, slug: notice.slug } : null,
          ),
        )
      }
      disabled={busy}
      className={OUTLINE_BUTTON}
    >
      <Eye size={16} aria-hidden="true" />
      Preview
    </button>
  );

  const saveButtons = (
    <>
      {savedStatus === null ? (
        <button type="button" onClick={() => submit("draft")} disabled={busy} className={OUTLINE_BUTTON}>
          Save Draft
        </button>
      ) : (
        <button
          type="button"
          onClick={() => submit("save")}
          disabled={busy}
          className={showGoLive ? OUTLINE_BUTTON : TEAL_BUTTON}
        >
          {busy && !showGoLive && <Spinner size={16} />}
          Save Changes
        </button>
      )}
      {showGoLive && (
        <button type="button" onClick={() => submit("publish")} disabled={busy} className={TEAL_BUTTON}>
          {busy && <Spinner size={16} />}
          {goLiveLabel}
        </button>
      )}
    </>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-32 text-[#121c2a] sm:px-6 md:pb-12">
      {/* Top bar */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[13px] text-[#566475]">
            <Link href="/admin/notices" className="hover:text-brand-teal-dark">
              Resource Materials
            </Link>
            <span aria-hidden="true">/</span>
            <span className="truncate text-[#121c2a]">
              {isEditMode ? notice?.title || "Edit Notice" : "New Notice"}
            </span>
          </nav>
          <h1 className="mt-2 font-serif text-[30px] font-bold leading-tight md:text-[36px]">
            {isEditMode ? "Edit Notice" : "New Notice"}
          </h1>
        </div>
        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/admin/notices"
            className="px-2 py-2.5 text-[14px] font-medium text-[#566475] hover:text-[#121c2a]"
          >
            Cancel
          </Link>
          {previewButton}
          {saveButtons}
        </div>
      </div>

      {formError && <FormMessage type="error" className="mt-6" message={formError} />}

      <form
        noValidate
        onSubmit={(event) => event.preventDefault()}
        className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        {/* ── Main column ─────────────────────────────────────────── */}
        <div className="space-y-6 lg:col-span-8">
          <div className={CARD}>
            <label htmlFor="notice-title" className={LABEL}>
              Notice Title <span className="text-red-600">*</span>
            </label>
            <textarea
              id="notice-title"
              rows={1}
              maxLength={MAX_NOTICE_TITLE_LENGTH}
              {...titleField}
              ref={(element) => {
                titleField.ref(element);
                titleRef.current = element;
              }}
              className={`${INPUT} mt-2 resize-none overflow-hidden font-serif text-[20px] leading-snug sm:text-[22px]`}
            />
            <div className="mt-1 flex justify-between gap-4">
              {errors.title ? <p className={ERROR}>{errors.title.message}</p> : <span />}
              <span className="mt-1.5 text-[12px] tabular-nums text-[#566475]">
                {title.length}/{MAX_NOTICE_TITLE_LENGTH}
              </span>
            </div>

            <fieldset className="mt-5">
              <legend className={LABEL}>Notice Format</legend>
              <div role="radiogroup" aria-label="Notice format" className="mt-2 grid gap-3 sm:grid-cols-3">
                {FORMAT_OPTIONS.map((option) => {
                  const selected = option.value === format;
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => changeFormat(option.value)}
                      className={`relative flex items-start gap-3 rounded-lg border p-4 text-left transition-colors sm:flex-col ${
                        selected
                          ? "border-brand-teal-dark bg-brand-teal/5 ring-1 ring-brand-teal-dark"
                          : "border-brand-muted bg-white hover:border-brand-teal-dark"
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${
                          selected ? "bg-brand-teal-dark text-white" : "bg-gray-100 text-[#566475]"
                        }`}
                      >
                        <Icon size={18} aria-hidden="true" />
                      </span>
                      <span>
                        <span className="block text-[14px] font-semibold">{option.title}</span>
                        <span className="block text-[12px] text-[#566475]">{option.description}</span>
                      </span>
                      {selected && (
                        <Check size={16} className="absolute right-3 top-3 text-brand-teal-dark" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="mt-5">
              {format === "TEXT" ? (
                <>
                  <div className="overflow-hidden rounded-lg border border-brand-muted">
                    <Controller
                      control={control}
                      name="content"
                      render={({ field }) => (
                        <RichTextEditor value={field.value} onChange={field.onChange} />
                      )}
                    />
                  </div>
                  {errors.content && <p className={ERROR}>{errors.content.message}</p>}

                  <div className="mt-6">
                    <h3 className={LABEL}>Attachments (optional)</h3>
                    <p className={`${HELP} mb-3`}>Up to 5 PDFs or images shown with the notice.</p>
                    <Controller
                      control={control}
                      name="attachments"
                      render={({ field }) => (
                        <NoticeAttachmentsField value={field.value} onChange={field.onChange} />
                      )}
                    />
                    {errors.attachments && (
                      <p className={ERROR}>
                        {errors.attachments.message ?? errors.attachments.root?.message}
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <Controller
                    control={control}
                    name="media"
                    render={({ field }) => (
                      <NoticeFileField
                        key={format}
                        format={format}
                        value={field.value}
                        onChange={(media) => {
                          field.onChange(media);
                          clearErrors("media");
                        }}
                        invalid={Boolean(errors.media)}
                      />
                    )}
                  />
                  {errors.media && <p className={ERROR}>{errors.media.message}</p>}
                </>
              )}
            </div>

            <div className="mt-6 border-t border-gray-100 pt-5">
              <label htmlFor="notice-summary" className={LABEL}>
                Short summary <span className="font-normal text-[#566475]">(optional)</span>
              </label>
              <textarea
                id="notice-summary"
                rows={3}
                maxLength={MAX_NOTICE_SUMMARY_LENGTH}
                {...register("summary")}
                className={`${INPUT} mt-2`}
              />
              <div className="flex justify-between gap-4">
                {errors.summary ? (
                  <p className={ERROR}>{errors.summary.message}</p>
                ) : (
                  <p className={HELP}>Shown in the notice list.</p>
                )}
                <span className="mt-1.5 text-[12px] tabular-nums text-[#566475]">
                  {summary.length}/{MAX_NOTICE_SUMMARY_LENGTH}
                </span>
              </div>
            </div>

            <div className="mt-6 border-t border-gray-100 pt-5">
              <label htmlFor="notice-meta-title" className={LABEL}>
                Meta title <span className="font-normal text-[#566475]">(optional)</span>
              </label>
              <input
                id="notice-meta-title"
                type="text"
                maxLength={MAX_META_TITLE_LENGTH}
                placeholder={title.trim() ? `${title.trim()} | Resource Materials` : undefined}
                {...register("metaTitle")}
                className={`${INPUT} mt-2`}
              />
              <div className="flex justify-between gap-4">
                {errors.metaTitle ? (
                  <p className={ERROR}>{errors.metaTitle.message}</p>
                ) : (
                  <p className={HELP}>For search engines and link previews. Leave blank to use the notice title.</p>
                )}
                <span className="mt-1.5 text-[12px] tabular-nums text-[#566475]">
                  {metaTitle.length}/{MAX_META_TITLE_LENGTH}
                </span>
              </div>

              <label htmlFor="notice-meta-description" className={`${LABEL} mt-5`}>
                Meta description <span className="font-normal text-[#566475]">(optional)</span>
              </label>
              <textarea
                id="notice-meta-description"
                rows={2}
                maxLength={MAX_META_DESCRIPTION_LENGTH}
                placeholder={summary.trim() || undefined}
                {...register("metaDescription")}
                className={`${INPUT} mt-2`}
              />
              <div className="flex justify-between gap-4">
                {errors.metaDescription ? (
                  <p className={ERROR}>{errors.metaDescription.message}</p>
                ) : (
                  <p className={HELP}>
                    Leave blank to use the summary, or the release date and authority when there is none.
                  </p>
                )}
                <span className="mt-1.5 text-[12px] tabular-nums text-[#566475]">
                  {metaDescription.length}/{MAX_META_DESCRIPTION_LENGTH}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Sidebar ─────────────────────────────────────────────── */}
        <div className="space-y-6 lg:col-span-4">
          <div className={CARD}>
            <div className={`${CARD_HEADING} flex items-center justify-between`}>
              <h2>Publish</h2>
              {notice && <NoticeStatusPill status={notice.displayStatus} />}
            </div>
            {/* A new notice takes its status from the buttons. */}
            {savedStatus !== null && (
              <>
                <label htmlFor="notice-status" className={`${LABEL} mt-4`}>
                  Status
                </label>
                <select id="notice-status" {...register("status")} className={`${INPUT} mt-1.5`}>
                  <option value="DRAFT">Draft</option>
                  <option value="PUBLISHED">Published</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </>
            )}

            {posting.locked && savedPostedAt ? (
              <>
                <p className="mt-4 text-[14px]" data-testid="posted-on-fixed">
                  Posted on <span className="tabular-nums">{formatKathmanduDateTime(savedPostedAt)}</span>
                </p>
                <p className={HELP}>Nepal time. Fixed once the notice is live.</p>
              </>
            ) : (
              <>
                <label htmlFor="notice-posted-at" className={`${LABEL} mt-4`}>
                  Posted on <span className="font-normal text-[#566475]">(Nepal time)</span>
                </label>
                <div className="mt-1.5">
                  <Controller
                    control={control}
                    name="postedAt"
                    render={({ field }) => (
                      <KathmanduDateTimeField
                        id="notice-posted-at"
                        value={field.value}
                        onChange={field.onChange}
                        min={kathmanduNowInput(now)}
                        invalid={Boolean(errors.postedAt)}
                      />
                    )}
                  />
                </div>
                {errors.postedAt ? (
                  <p className={ERROR}>{errors.postedAt.message}</p>
                ) : (
                  <p className={HELP}>Empty means now, when published. Set a future time to schedule.</p>
                )}
              </>
            )}
            {isFuturePosting && postedAt && status !== "ARCHIVED" && (
              <p className="mt-3 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-2.5 text-[12px] text-amber-800">
                <CalendarClock size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                Scheduled: goes live on {formatKathmanduInput(postedAt)} (Nepal time).
              </p>
            )}

            {notice && (
              <div className="mt-4 border-t border-gray-100 pt-4 text-[12px] text-[#566475]">
                <p className="tabular-nums">Last updated {formatKathmanduDateTime(notice.updatedAt)}</p>
              </div>
            )}
          </div>

          <div className={CARD}>
            <h2 className={CARD_HEADING}>Notice Details</h2>
            <label htmlFor="notice-authority" className={`${LABEL} mt-4`}>
              Issuing Authority <span className="text-red-600">*</span>
            </label>
            <div className="mt-1.5">
              <Controller
                control={control}
                name="authorityId"
                render={({ field }) => (
                  <AuthorityCombobox
                    id="notice-authority"
                    authorities={authorities}
                    value={field.value}
                    onChange={field.onChange}
                    onCreate={createAuthority}
                    invalid={Boolean(errors.authorityId)}
                  />
                )}
              />
            </div>
            {errors.authorityId && <p className={ERROR}>{errors.authorityId.message}</p>}

            <label htmlFor="notice-reference" className={`${LABEL} mt-4`}>
              Reference / Notice No.
            </label>
            <input
              id="notice-reference"
              type="text"
              maxLength={MAX_NOTICE_REFERENCE_NO_LENGTH}
              placeholder="e.g. 2082/83-045"
              {...register("referenceNo")}
              className={`${INPUT} mt-1.5`}
            />
            {errors.referenceNo && <p className={ERROR}>{errors.referenceNo.message}</p>}

            <span className={`${LABEL} mt-4`}>
              Released on <span className="text-red-600">*</span>
            </span>
            <div className="mt-1.5">
              <Controller
                control={control}
                name="releasedOn"
                render={({ field }) => (
                  <AdBsDateField
                    label="Released on"
                    value={field.value}
                    onChange={field.onChange}
                    max={today}
                    invalid={Boolean(errors.releasedOn)}
                  />
                )}
              />
            </div>
            {errors.releasedOn ? (
              <p className={ERROR}>{errors.releasedOn.message}</p>
            ) : (
              <p className={HELP}>Date the authority originally issued this notice.</p>
            )}
          </div>

          <div className={CARD}>
            <h2 className={CARD_HEADING}>Pin Notice</h2>
            <div className="mt-4 flex items-center justify-between gap-4">
              <span id="notice-pin-label" className="text-[14px]">
                Pin to top of Resource Materials page
              </span>
              <Controller
                control={control}
                name="isPinned"
                render={({ field }) => (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={field.value}
                    aria-labelledby="notice-pin-label"
                    disabled={status === "ARCHIVED"}
                    onClick={() => field.onChange(!field.value)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
                      field.value ? "bg-brand-teal-dark" : "bg-gray-300"
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        field.value ? "translate-x-5" : "translate-x-0.5"
                      }`}
                    />
                  </button>
                )}
              />
            </div>
            {status === "ARCHIVED" && <p className={HELP}>Archived notices cannot be pinned.</p>}
            {errors.isPinned && <p className={ERROR}>{errors.isPinned.message}</p>}
            {isPinned && status !== "ARCHIVED" && (
              <>
                <span className={`${LABEL} mt-4`}>
                  Unpin automatically on <span className="font-normal text-[#566475]">(optional)</span>
                </span>
                <div className="mt-1.5">
                  <Controller
                    control={control}
                    name="pinUntil"
                    render={({ field }) => (
                      <AdBsDateField
                        label="Unpin automatically on"
                        value={field.value}
                        onChange={field.onChange}
                        min={today}
                        clearable
                        invalid={Boolean(errors.pinUntil)}
                      />
                    )}
                  />
                </div>
                {errors.pinUntil && <p className={ERROR}>{errors.pinUntil.message}</p>}
              </>
            )}
          </div>

          <div className={CARD}>
            <h2 className={CARD_HEADING}>Visibility</h2>
            <span className={`${LABEL} mt-4`}>
              Archive after <span className="font-normal text-[#566475]">(optional)</span>
            </span>
            <div className="mt-1.5">
              <Controller
                control={control}
                name="archiveAfter"
                render={({ field }) => (
                  <AdBsDateField
                    label="Archive after"
                    value={field.value}
                    onChange={field.onChange}
                    min={today}
                    clearable
                    invalid={Boolean(errors.archiveAfter)}
                  />
                )}
              />
            </div>
            {errors.archiveAfter ? (
              <p className={ERROR}>{errors.archiveAfter.message}</p>
            ) : (
              <p className={HELP}>From this date the notice moves to the archive.</p>
            )}
          </div>

          {sharePath && (
            <div className={CARD}>
              <h2 className={CARD_HEADING}>Shareable link</h2>
              <div className="mt-4 flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={sharePath}
                  aria-label="Shareable link"
                  onFocus={(event) => event.currentTarget.select()}
                  className={`${INPUT} min-w-0 flex-1 bg-[#f8f9ff] text-[13px]`}
                />
                <button
                  type="button"
                  onClick={() => {
                    void copyShareLink(sharePath);
                  }}
                  aria-label="Copy link"
                  className="shrink-0 rounded border border-brand-muted px-3 text-[#566475] hover:border-brand-teal-dark hover:text-brand-teal-dark"
                >
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                </button>
              </div>
              <p className={HELP}>This link stays the same after publishing.</p>
            </div>
          )}
        </div>
      </form>

      {/* Mobile: sticky save bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex gap-3 border-t border-gray-200 bg-white/95 px-4 py-3 backdrop-blur md:hidden [&>button]:flex-1">
        {previewButton}
        {saveButtons}
      </div>

      {preview && (
        <NoticeModal
          open
          mode="preview"
          state={{ status: "ready", notice: preview }}
          onClose={() => setPreview(null)}
        />
      )}

      {pinLimit && (
        <PinLimitDialog
          key={pinLimit.attempt}
          pinned={pinLimit.details}
          onUnpin={async (id) => {
            await actions.unpin(id);
          }}
          onConfirm={() => save(pinLimit.payload, true)}
          onOpenChange={(open) => {
            if (!open) setPinLimit(null);
          }}
        />
      )}

    </div>
  );
}
