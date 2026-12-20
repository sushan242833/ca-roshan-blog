// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { revalidatePath, revalidateTag } = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath, revalidateTag }));

import { POST } from "@/app/api/revalidate/route";
import { isPlausibleAccessToken } from "@/lib/revalidate-token";

function base64Url(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function fakeJwt(payload: Record<string, unknown>): string {
  return `${base64Url({ alg: "HS256", typ: "JWT" })}.${base64Url(payload)}.c2lnbmF0dXJl`;
}

const nowSeconds = () => Math.floor(Date.now() / 1000);
const liveToken = () => fakeJwt({ sub: "admin-1", type: "access", exp: nowSeconds() + 600 });

function makeRequest(options: { authorization?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (options.authorization) headers.Authorization = options.authorization;
  return new NextRequest("http://localhost:3000/api/revalidate", {
    method: "POST",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true }), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  revalidatePath.mockClear();
  revalidateTag.mockClear();
});

describe("POST /api/revalidate pre-checks", () => {
  it("rejects a missing bearer token with 401 without calling the backend", async () => {
    const response = await POST(makeRequest({ body: { scope: "posts" } }));
    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an unknown scope with 400 without calling the backend", async () => {
    const response = await POST(
      makeRequest({ authorization: `Bearer ${liveToken()}`, body: { scope: "__proto__" } }),
    );
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a missing body with 400 without calling the backend", async () => {
    const response = await POST(makeRequest({ authorization: `Bearer ${liveToken()}` }));
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["junk", "x"],
    ["two segments", "abc.def"],
    ["non-base64url characters", "a+b.c/d.e=f"],
    ["undecodable payload", "aaaa.bbbb.cccc"],
    ["expired", fakeJwt({ sub: "admin-1", type: "access", exp: nowSeconds() - 1 })],
    ["refresh type", fakeJwt({ sub: "admin-1", type: "refresh", exp: nowSeconds() + 600 })],
    ["no exp", fakeJwt({ sub: "admin-1", type: "access" })],
  ])("rejects a %s token with 401 without calling the backend", async (_label, token) => {
    const response = await POST(
      makeRequest({ authorization: `Bearer ${token}`, body: { scope: "posts" } }),
    );
    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("verifies a plausible token with the backend and revalidates on success", async () => {
    const token = liveToken();
    const response = await POST(
      makeRequest({ authorization: `Bearer ${token}`, body: { scope: "notices" } }),
    );

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/v1\/auth\/me$/);
    expect(init.headers).toEqual({ Authorization: `Bearer ${token}` });
    expect(revalidatePath).toHaveBeenCalledWith("/resource-materials");
    expect(revalidateTag).toHaveBeenCalledWith("notices", { expire: 0 });
  });

  it("returns 401 when the backend rejects a plausible token", async () => {
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 401 }));
    const response = await POST(
      makeRequest({ authorization: `Bearer ${liveToken()}`, body: { scope: "posts" } }),
    );
    expect(response.status).toBe(401);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("isPlausibleAccessToken", () => {
  it("accepts a well-formed live access token", () => {
    expect(isPlausibleAccessToken(liveToken())).toBe(true);
  });

  it("compares exp against the supplied clock", () => {
    const token = fakeJwt({ type: "access", exp: 1_000 });
    expect(isPlausibleAccessToken(token, 999_000)).toBe(true);
    expect(isPlausibleAccessToken(token, 1_000_000)).toBe(false);
  });

  it("rejects a payload that is not an object", () => {
    expect(isPlausibleAccessToken(`${base64Url({})}.${base64Url(42)}.sig`)).toBe(false);
  });
});
