"use client";

import { useRef, useState } from "react";
import { FileText, FolderOpen, Image as ImageIcon, Paperclip, X } from "lucide-react";
import Spinner from "@/components/ui/spinner";
import MediaPickerDialog from "@/components/admin/media-picker-dialog";
import {
  ALLOWED_DOCUMENT_TYPES,
  ALLOWED_IMAGE_TYPES,
  MAX_NOTICE_ATTACHMENTS,
} from "@/lib/constants";
import { formatFileSize } from "@/lib/format";
import type { NoticeMedia } from "@/types/notice";
import { toNoticeMedia, useNoticeUpload } from "./notice-file-field";

interface NoticeAttachmentsFieldProps {
  value: NoticeMedia[];
  onChange: (attachments: NoticeMedia[]) => void;
}

const BUTTON =
  "inline-flex items-center gap-2 rounded border border-brand-muted bg-white px-3 py-2 text-[13px] font-medium text-[#121c2a] hover:border-brand-teal-dark hover:text-brand-teal-dark disabled:opacity-50";

// Up to five PDFs or images that go with a Text notice.
export default function NoticeAttachmentsField({ value, onChange }: NoticeAttachmentsFieldProps) {
  const documentUpload = useNoticeUpload("document");
  const imageUpload = useNoticeUpload("image");
  const inputRef = useRef<HTMLInputElement>(null);
  const [picker, setPicker] = useState<"document" | "image" | null>(null);

  const isUploading = documentUpload.isUploading || imageUpload.isUploading;
  const full = value.length >= MAX_NOTICE_ATTACHMENTS;

  function add(media: NoticeMedia) {
    if (value.some((item) => item.id === media.id)) return;
    if (value.length >= MAX_NOTICE_ATTACHMENTS) return;
    onChange([...value, media]);
  }

  async function handleFiles(files: FileList | null) {
    if (!files) return;
    let next = value;
    for (const file of Array.from(files)) {
      if (next.length >= MAX_NOTICE_ATTACHMENTS) break;
      const upload = file.type.startsWith("image/") ? imageUpload : documentUpload;
      const media = await upload.upload(file);
      if (media && !next.some((item) => item.id === media.id)) {
        next = [...next, media];
        onChange(next);
      }
    }
  }

  return (
    <div>
      {value.length > 0 && (
        <ul className="mb-3 divide-y divide-gray-100 rounded-lg border border-brand-muted">
          {value.map((media) => {
            const isImage = media.mimeType.startsWith("image/");
            const Icon = isImage ? ImageIcon : FileText;
            return (
              <li key={media.id} className="flex items-center gap-3 px-3 py-2.5">
                <Icon
                  size={18}
                  className={isImage ? "text-[#1D4ED8]" : "text-[#B91C1C]"}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] text-[#121c2a]">{media.originalName}</p>
                  <p className="text-[12px] tabular-nums text-[#566475]">
                    {formatFileSize(media.size)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onChange(value.filter((item) => item.id !== media.id))}
                  aria-label={`Remove ${media.originalName}`}
                  className="p-1 text-[#566475] transition-colors hover:text-red-600"
                >
                  <X size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <input
        ref={inputRef}
        type="file"
        multiple
        accept={[...ALLOWED_DOCUMENT_TYPES, ...ALLOWED_IMAGE_TYPES].join(",")}
        className="hidden"
        aria-label="Upload attachments"
        onChange={(event) => {
          void handleFiles(event.target.files);
          event.target.value = "";
        }}
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={full || isUploading}
          className={BUTTON}
        >
          {isUploading ? <Spinner size={14} /> : <Paperclip size={15} aria-hidden="true" />}
          Upload files
        </button>
        <button
          type="button"
          onClick={() => setPicker("document")}
          disabled={full || isUploading}
          className={BUTTON}
        >
          <FolderOpen size={15} aria-hidden="true" />
          PDF from library
        </button>
        <button
          type="button"
          onClick={() => setPicker("image")}
          disabled={full || isUploading}
          className={BUTTON}
        >
          <FolderOpen size={15} aria-hidden="true" />
          Image from library
        </button>
        <span className="text-[12px] tabular-nums text-[#566475]">
          {value.length}/{MAX_NOTICE_ATTACHMENTS}
        </span>
      </div>

      {picker && (
        <MediaPickerDialog
          title={picker === "image" ? "Attach an image" : "Attach a PDF"}
          mediaType={picker}
          onOpenChange={(open) => {
            if (!open) setPicker(null);
          }}
          onSelect={(media) => {
            add(toNoticeMedia(media));
            setPicker(null);
          }}
        />
      )}
    </div>
  );
}
