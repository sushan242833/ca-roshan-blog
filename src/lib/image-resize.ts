// Shrinks large photos in the browser before upload, so a 12 MB phone photo
// of a notice fits the 5 MB image limit and loads quickly on the site.

export const RESIZE_MAX_DIMENSION = 2400;
export const RESIZE_MAX_BYTES = 1.5 * 1024 * 1024;
export const RESIZE_JPEG_QUALITY = 0.85;

export interface ImageMeasurements {
  width: number;
  height: number;
  size: number;
}

/** True when the longest side is over 2400px or the file is over 1.5 MB. */
export function shouldResize({ width, height, size }: ImageMeasurements): boolean {
  return Math.max(width, height) > RESIZE_MAX_DIMENSION || size > RESIZE_MAX_BYTES;
}

/** Scales so the longest side is at most 2400px, keeping the aspect ratio. */
export function targetDimensions(
  width: number,
  height: number,
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= RESIZE_MAX_DIMENSION) return { width, height };
  const scale = RESIZE_MAX_DIMENSION / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function jpegName(name: string): string {
  const base = name.replace(/\.[^./\\]+$/, "") || "image";
  return `${base}.jpg`;
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(resolve, "image/jpeg", RESIZE_JPEG_QUALITY);
  });
}

/**
 * Returns the file unchanged when it is small enough (or cannot be decoded),
 * otherwise a JPEG re-encode with the longest side at most 2400px.
 *
 * - `imageOrientation: "from-image"` applies the EXIF rotation, so a portrait
 *   phone photo stays upright once the EXIF data is gone from the JPEG.
 * - The canvas is filled white first: JPEG has no alpha, and transparent PNG
 *   pixels would otherwise turn black.
 */
export async function resizeImageForUpload(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || typeof createImageBitmap !== "function") {
    return file;
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }

  try {
    if (!shouldResize({ width: bitmap.width, height: bitmap.height, size: file.size })) {
      return file;
    }

    const { width, height } = targetDimensions(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return file;

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);

    const blob = await canvasToBlob(canvas);
    if (!blob) return file;
    return new File([blob], jpegName(file.name), {
      type: "image/jpeg",
      lastModified: file.lastModified,
    });
  } finally {
    bitmap.close?.();
  }
}
