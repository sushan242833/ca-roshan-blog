import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { toastWarning } = vi.hoisted(() => ({ toastWarning: vi.fn() }));
vi.mock("sonner", () => ({ toast: { warning: toastWarning } }));

import {
  LOGOUT_SERVER_UNREACHABLE_MESSAGE,
  useAuthStore,
} from "@/store/auth-store";
import { SESSION_COOKIE_NAME } from "@/lib/constants";

type FetchMock = ReturnType<
  typeof vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>
>;

let fetchMock: FetchMock;

function ok() {
  return new Response(JSON.stringify({ success: true, data: null }), { status: 200 });
}

beforeEach(() => {
  fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(
    async () => ok(),
  );
  vi.stubGlobal("fetch", fetchMock);
  document.cookie = `${SESSION_COOKIE_NAME}=1; path=/`;
  useAuthStore.setState({
    accessToken: "token-1",
    admin: {
      id: "admin-1",
      name: "Admin",
      email: "admin@example.test",
      title: null,
      bio: null,
      avatarUrl: null,
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  toastWarning.mockClear();
});

describe("auth store logout", () => {
  it("posts to /auth/logout with the refresh cookie and the access token", async () => {
    await useAuthStore.getState().logout();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init = {}] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/v1\/auth\/logout$/);
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
    expect(init.headers).toMatchObject({ Authorization: "Bearer token-1" });
    expect(toastWarning).not.toHaveBeenCalled();
  });

  it("still calls the server when there is no access token (expired session)", async () => {
    useAuthStore.setState({ accessToken: null });

    await useAuthStore.getState().logout();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init = {}] = fetchMock.mock.calls[0];
    expect(init.credentials).toBe("include");
    expect(init.headers).not.toHaveProperty("Authorization");
  });

  it("clears local state and the presence cookie", async () => {
    await useAuthStore.getState().logout();

    const state = useAuthStore.getState();
    expect(state.accessToken).toBeNull();
    expect(state.admin).toBeNull();
    expect(document.cookie).not.toContain(`${SESSION_COOKIE_NAME}=1`);
  });

  it("clears local state and warns when the server cannot be reached", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    await useAuthStore.getState().logout();

    expect(useAuthStore.getState().accessToken).toBeNull();
    expect(useAuthStore.getState().admin).toBeNull();
    expect(toastWarning).toHaveBeenCalledWith(LOGOUT_SERVER_UNREACHABLE_MESSAGE);
  });

  it("clears local state and warns on a non-2xx response", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: false }), { status: 403 }),
    );

    await useAuthStore.getState().logout();

    expect(useAuthStore.getState().accessToken).toBeNull();
    expect(toastWarning).toHaveBeenCalledWith(LOGOUT_SERVER_UNREACHABLE_MESSAGE);
  });
});
