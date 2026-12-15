import { afterEach, describe, expect, it, vi } from "vitest";
import {
  RESIZE_JPEG_QUALITY,
  resizeImageForUpload,
  shouldResize,
  targetDimensions,
} from "@/lib/image-resize";

const MB = 1024 * 1024;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("shouldResize", () => {
  it("leaves small images alone", () => {
    expect(shouldResize({ width: 1200, height: 1600, size: 900 * 1024 })).toBe(false);
    expect(shouldResize({ width: 2400, height: 2400, size: 1.5 * MB })).toBe(false);
  });

  it("resizes when the longest side is over 2400px", () => {
    expect(shouldResize({ width: 2401, height: 1000, size: 200 * 1024 })).toBe(true);
    expect(shouldResize({ width: 1000, height: 4032, size: 200 * 1024 })).toBe(true);
  });

  it("resizes when the file is over 1.5 MB", () => {
    expect(shouldResize({ width: 1000, height: 800, size: 1.5 * MB + 1 })).toBe(true);
  });
});

describe("targetDimensions", () => {
  it("caps the longest side at 2400px and keeps the ratio", () => {
    expect(targetDimensions(4032, 3024)).toEqual({ width: 2400, height: 1800 });
    expect(targetDimensions(3024, 4032)).toEqual({ width: 1800, height: 2400 });
  });

  it("keeps the size when already small enough", () => {
    expect(targetDimensions(1600, 1200)).toEqual({ width: 1600, height: 1200 });
  });
});

interface CanvasCall {
  op: string;
  args: unknown[];
}

function stubCanvas(blob: Blob | null = new Blob(["jpeg"], { type: "image/jpeg" })) {
  const calls: CanvasCall[] = [];
  const context = {
    set fillStyle(value: string) {
      calls.push({ op: "fillStyle", args: [value] });
    },
    fillRect: (...args: unknown[]) => calls.push({ op: "fillRect", args }),
    drawImage: (...args: unknown[]) => calls.push({ op: "drawImage", args }),
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => context as unknown as CanvasRenderingContext2D,
  );
  const toBlob = vi
    .spyOn(HTMLCanvasElement.prototype, "toBlob")
    .mockImplementation((callback) => callback(blob));
  return { calls, toBlob };
}

function stubBitmap(width: number, height: number) {
  const close = vi.fn();
  const create = vi.fn(async () => ({ width, height, close }) as unknown as ImageBitmap);
  vi.stubGlobal("createImageBitmap", create);
  return { create, close };
}

function fileOf(size: number, name = "photo.png", type = "image/png"): File {
  return new File([new Uint8Array(size)], name, { type });
}

describe("resizeImageForUpload", () => {
  it("returns a small image untouched", async () => {
    stubBitmap(1200, 900);
    const { toBlob } = stubCanvas();
    const file = fileOf(300 * 1024);
    expect(await resizeImageForUpload(file)).toBe(file);
    expect(toBlob).not.toHaveBeenCalled();
  });

  it("decodes with the EXIF orientation applied", async () => {
    const { create } = stubBitmap(3024, 4032);
    stubCanvas();
    await resizeImageForUpload(fileOf(100, "IMG_1.jpg", "image/jpeg"));
    expect(create).toHaveBeenCalledWith(expect.any(File), {
      imageOrientation: "from-image",
    });
  });

  it("fills the canvas white before drawing, then encodes a JPEG", async () => {
    const { close } = stubBitmap(4000, 2000);
    const { calls, toBlob } = stubCanvas();

    const result = await resizeImageForUpload(fileOf(100, "scan.png"));

    expect(calls.map((call) => call.op)).toEqual(["fillStyle", "fillRect", "drawImage"]);
    expect(calls[0].args).toEqual(["#ffffff"]);
    expect(calls[1].args).toEqual([0, 0, 2400, 1200]);
    expect(calls[2].args.slice(1)).toEqual([0, 0, 2400, 1200]);
    expect(toBlob).toHaveBeenCalledWith(
      expect.any(Function),
      "image/jpeg",
      RESIZE_JPEG_QUALITY,
    );
    expect(result.name).toBe("scan.jpg");
    expect(result.type).toBe("image/jpeg");
    expect(close).toHaveBeenCalled();
  });

  it("re-encodes a large file even when its dimensions are small", async () => {
    stubBitmap(2000, 1500);
    const { calls } = stubCanvas();
    const result = await resizeImageForUpload(fileOf(2 * MB, "big.jpg", "image/jpeg"));
    expect(result.type).toBe("image/jpeg");
    expect(calls[1].args).toEqual([0, 0, 2000, 1500]);
  });

  it("returns the original when the image cannot be decoded", async () => {
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => {
        throw new Error("decode failed");
      }),
    );
    const file = fileOf(3 * MB);
    expect(await resizeImageForUpload(file)).toBe(file);
  });

  it("ignores files that are not images", async () => {
    const { create } = stubBitmap(4000, 4000);
    const file = fileOf(3 * MB, "notice.pdf", "application/pdf");
    expect(await resizeImageForUpload(file)).toBe(file);
    expect(create).not.toHaveBeenCalled();
  });
});
