import { describe, expect, it } from "vitest";
import { MISSING_ON_VERCEL_MESSAGE, resolveFilesProxy } from "../files-proxy";

describe("resolveFilesProxy", () => {
  it("proxies /files/ to the cloud's raw delivery URL when the cloud name is set", () => {
    const proxy = resolveFilesProxy({ CLOUDINARY_CLOUD_NAME: "demo" });
    expect(proxy).toEqual({
      mode: "cloudinary",
      cloudName: "demo",
      rewrites: [
        {
          source: "/files/:path*",
          destination: "https://res.cloudinary.com/demo/raw/upload/:path*",
        },
      ],
    });
  });

  it("uses the cloud name on Vercel too, trimmed", () => {
    const proxy = resolveFilesProxy({ CLOUDINARY_CLOUD_NAME: "  demo \n", VERCEL: "1" });
    expect(proxy.mode).toBe("cloudinary");
    expect(proxy.rewrites[0].destination).toBe(
      "https://res.cloudinary.com/demo/raw/upload/:path*",
    );
  });

  it("falls back to local uploads mode, with no rewrite, when unset off Vercel", () => {
    expect(resolveFilesProxy({})).toEqual({ mode: "local", rewrites: [] });
  });

  it("treats a blank cloud name, or a blank VERCEL, as unset", () => {
    expect(resolveFilesProxy({ CLOUDINARY_CLOUD_NAME: "   ", VERCEL: "" })).toEqual({
      mode: "local",
      rewrites: [],
    });
  });

  it("throws when unset on Vercel", () => {
    expect(() => resolveFilesProxy({ VERCEL: "1" })).toThrow(MISSING_ON_VERCEL_MESSAGE);
    expect(() => resolveFilesProxy({ CLOUDINARY_CLOUD_NAME: "", VERCEL: "1" })).toThrow(
      /same value as the backend's CLOUDINARY_CLOUD_NAME/,
    );
  });
});
