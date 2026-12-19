"use client";

import { useRef, useState, useSyncExternalStore, type DragEvent } from "react";
import Image from "next/image";
import { Camera, FileText, FolderOpen, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import Spinner from "@/components/ui/spinner";
import MediaPickerDialog from "@/components/admin/media-picker-dialog";
import { MediaValidationError, useMediaUpload } from "@/components/admin/use-media-upload";
import { ApiRequestError } from "@/lib/api";
import {
  ALLOWED_DOCUMENT_TYPES,
  ALLOWED_IMAGE_TYPES,
  MAX_DOCUMENT_SIZE_MB,
  MAX_IMAGE_SIZE_MB,
} from "@/lib/constants";
import { formatFileSize } from "@/lib/format";
import { resizeImageForUpload } from "@/lib/image-resize";
import type { MediaResponse } from "@/types/media";
import type { NoticeMedia } from "@/types/notice";

export function toNoticeMedia(media: MediaResponse | NoticeMedia): NoticeMedia {
  return {
    id: media.id,
    url: media.url,
    mimeType: media.mimeType,
    size: media.size,
    originalName: media.originalName,
  };
}

const COARSE_POINTER = "(pointer: coarse)";

function subscribeCoarsePointer(onChange: () => void): () => void {
  const query = window.matchMedia(COARSE_POINTER);
  query.addEventListener?.("change", onChange);
  return () => query.removeEventListener?.("change", onChange);
}

/** Phones and tablets: offer the camera directly. False during SSR. */
function useCoarsePointer(): boolean {
  return useSyncExternalStore(
    subscribeCoarsePointer,
    () => window.matchMedia(COARSE_POINTER).matches,
    () => false,
  );
}

/** Uploads one file (images are shrunk first); null after a toast on failure. */
export function useNoticeUpload(kind: "image" | "document") {
  const { uploadFile } = useMediaUpload(kind);
  const [isUploading, setIsUploading] = useState(false);

  async function upload(file: File): Promise<NoticeMedia | null> {
    setIsUploading(true);
    try {
      const prepared = kind === "image" ? await resizeImageForUpload(file) : file;
      return toNoticeMedia(await uploadFile(prepared));
    } catch (err) {
      toast.error(
        err instanceof MediaValidationError || err instanceof ApiRequestError
          ? err.message
          : `Failed to upload ${file.name}.`,
      );
      return null;
    } finally {
      setIsUploading(false);
    }
  }

  return { upload, isUploading };
}

interface NoticeFileFieldProps {
  format: "PDF" | "IMAGE";
  value: NoticeMedia | null;
  onChange: (media: NoticeMedia | null) => void;
  invalid?: boolean;
}

// The main file of a PDF or Image notice: a drop zone until a file is
// attached, then a file row with Replace and Remove.
export default function NoticeFileField({
  format,
  value,
  onChange,
  invalid = false,
}: NoticeFileFieldProps) {
  const isImage = format === "IMAGE";
  const kind = isImage ? "image" : "document";
  const { upload, isUploading } = useNoticeUpload(kind);
  const coarsePointer = useCoarsePointer();
  const browseRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);

  const accept = (isImage ? ALLOWED_IMAGE_TYPES : ALLOWED_DOCUMENT_TYPES).join(",");
  const noun = isImage ? "image" : "PDF";

  async function handleFiles(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    const media = await upload(file);
    if (media) {
      setPreviewFailed(false);
      onChange(media);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void handleFiles(event.dataTransfer.files);
  }

  const hiddenInputs = (
    <>
      <input
        ref={browseRef}
        type="file"
        accept={accept}
        className="hidden"
        aria-label={`Upload ${noun}`}
        onChange={(event) => {
          void handleFiles(event.target.files);
          event.target.value = "";
        }}
      />
      {isImage && (
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          aria-label="Take photo"
          onChange={(event) => {
            void handleFiles(event.target.files);
            event.target.value = "";
          }}
        />
      )}
    </>
  );

  const picker = showPicker && (
    <MediaPickerDialog
      title={isImage ? "Choose an image" : "Choose a PDF"}
      mediaType={kind}
      onOpenChange={setShowPicker}
      onSelect={(media) => {
        setPreviewFailed(false);
        onChange(toNoticeMedia(media));
        setShowPicker(false);
      }}
    />
  );

  if (value) {
    return (
      <div className="flex items-center gap-4 rounded-lg border border-brand-muted bg-white p-4">
        {hiddenInputs}
        {isImage && !previewFailed ? (
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded border border-gray-200 bg-gray-50">
            <Image
              src={value.url}
              alt={value.originalName}
              fill
              sizes="64px"
              className="object-cover"
              onError={() => setPreviewFailed(true)}
            />
          </div>
        ) : (
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded bg-[#FEF2F2] text-[#B91C1C]">
            <FileText size={22} aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-medium text-[#121c2a]">{value.originalName}</p>
          <p className="text-[12px] tabular-nums text-[#566475]">{formatFileSize(value.size)}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => browseRef.current?.click()}
            disabled={isUploading}
            className="inline-flex items-center gap-1.5 rounded border border-brand-muted bg-white px-3 py-1.5 text-[13px] font-medium text-[#121c2a] hover:border-brand-teal-dark disabled:opacity-50"
          >
            {isUploading && <Spinner size={12} />}
            Replace
          </button>
          <button
            type="button"
            onClick={() => onChange(null)}
            disabled={isUploading}
            className="px-2 py-1.5 text-[13px] font-medium text-red-600 hover:text-red-700 disabled:opacity-50"
          >
            Remove
          </button>
        </div>
        {picker}
      </div>
    );
  }

  return (
    <div>
      {hiddenInputs}
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center gap-2 rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors ${
          dragging
            ? "border-brand-teal bg-brand-teal/5"
            : invalid
              ? "border-red-300 bg-red-50/40"
              : "border-brand-muted bg-[#f8f9ff]"
        }`}
      >
        {isUploading ? (
          <>
            <Spinner size={24} />
            <p className="text-[14px] text-[#566475]">Uploading…</p>
          </>
        ) : (
          <>
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal">
              <UploadCloud size={22} aria-hidden="true" />
            </span>
            <p className="text-[14px] text-[#121c2a]">
              Drag and drop the {noun} here or{" "}
              <button
                type="button"
                onClick={() => browseRef.current?.click()}
                className="font-semibold text-brand-teal-dark underline underline-offset-2"
              >
                Browse
              </button>
              , max {isImage ? MAX_IMAGE_SIZE_MB : MAX_DOCUMENT_SIZE_MB} MB
            </p>
            <p className="text-[12px] text-[#566475]">
              {isImage
                ? "JPG, PNG or WEBP. Large photos are resized before upload."
                : "PDF, searchable or scanned."}
            </p>
          </>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setShowPicker(true)}
          disabled={isUploading}
          className="inline-flex items-center gap-2 rounded border border-brand-muted bg-white px-3 py-2 text-[13px] font-medium text-[#121c2a] hover:border-brand-teal-dark hover:text-brand-teal-dark disabled:opacity-50"
        >
          <FolderOpen size={15} aria-hidden="true" />
          Choose from Media Library
        </button>
        {isImage && coarsePointer && (
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            disabled={isUploading}
            className="inline-flex items-center gap-2 rounded border border-brand-muted bg-white px-3 py-2 text-[13px] font-medium text-[#121c2a] hover:border-brand-teal-dark hover:text-brand-teal-dark disabled:opacity-50"
          >
            <Camera size={15} aria-hidden="true" />
            Take photo
          </button>
        )}
      </div>
      {picker}
    </div>
  );
}
