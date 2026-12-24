import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_COOKIE_NAME } from "@/lib/constants";
import {
  UMAMI_BEFORE_SEND,
  UMAMI_HOST_URL,
  UMAMI_SCRIPT_URL,
  filterUmamiPayload,
  umamiDomains,
  type UmamiFilterContext,
} from "@/lib/umami";

// next/script needs the Next runtime; render it as a plain <script> so the
// attributes the component passes can be read back.
vi.mock("next/script", () => ({
  default: (props: Record<string, string>) => (
    <script data-testid="umami" {...props} />
  ),
}));

const SITE = "https://www.example.com";

type SiteAnalyticsModule = typeof import("@/components/site-analytics");

async function loadAnalytics(websiteId?: string): Promise<SiteAnalyticsModule> {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE);
  if (websiteId !== undefined) {
    vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", websiteId);
  }
  return import("@/components/site-analytics");
}

function setPath(path: string) {
  window.history.replaceState(null, "", path);
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", "");
  setPath("/");
});

afterEach(() => {
  vi.unstubAllEnvs();
  document.cookie = `${SESSION_COOKIE_NAME}=; path=/; max-age=0`;
  setPath("/");
});

describe("SiteAnalytics", () => {
  it("renders nothing without a website ID", async () => {
    const { default: SiteAnalytics } = await loadAnalytics("");
    const { container } = render(<SiteAnalytics />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing for a blank website ID", async () => {
    const { default: SiteAnalytics } = await loadAnalytics("   ");
    const { container } = render(<SiteAnalytics />);
    expect(container).toBeEmptyDOMElement();
  });

  it("loads the Umami Cloud script with the fixed host, domains and hook", async () => {
    const { default: SiteAnalytics } = await loadAnalytics("site-id-123");
    const { getByTestId } = render(<SiteAnalytics />);
    const script = getByTestId("umami");

    expect(script).toHaveAttribute("src", UMAMI_SCRIPT_URL);
    expect(script).toHaveAttribute("src", "https://cloud.umami.is/script.js");
    expect(script).toHaveAttribute("data-website-id", "site-id-123");
    expect(script).toHaveAttribute("data-host-url", UMAMI_HOST_URL);
    expect(script).toHaveAttribute("data-host-url", "https://gateway.umami.is");
    expect(script).toHaveAttribute("data-domains", "example.com,www.example.com");
    expect(script).toHaveAttribute("data-before-send", UMAMI_BEFORE_SEND);
    // Automatic tracking stays on.
    expect(script).not.toHaveAttribute("data-auto-track");
  });

  it("defines the before-send hook on window when the module loads", async () => {
    const { umamiBeforeSend } = await loadAnalytics("site-id-123");
    expect(
      (window as unknown as Record<string, unknown>)[UMAMI_BEFORE_SEND],
    ).toBe(umamiBeforeSend);
  });

  describe("before-send hook in the browser", () => {
    it("sends an ordinary page view unchanged", async () => {
      const { umamiBeforeSend } = await loadAnalytics("site-id-123");
      setPath("/blogs/tax-reform");
      const payload = { url: "/blogs/tax-reform", referrer: "/", title: "Tax" };

      expect(umamiBeforeSend("event", payload)).toBe(payload);
    });

    it("cancels every event on a preview page", async () => {
      const { umamiBeforeSend } = await loadAnalytics("site-id-123");
      setPath("/blogs/preview/secret-token");

      expect(
        umamiBeforeSend("event", { url: "/blogs/preview/secret-token" }),
      ).toBe(false);
      expect(umamiBeforeSend("event", { url: "/" })).toBe(false);
    });

    it("cancels every event from a browser signed in to admin", async () => {
      const { umamiBeforeSend } = await loadAnalytics("site-id-123");
      document.cookie = `${SESSION_COOKIE_NAME}=1; path=/`;
      setPath("/blogs/tax-reform");

      expect(umamiBeforeSend("event", { url: "/blogs/tax-reform" })).toBe(false);
    });
  });
});

describe("umamiDomains", () => {
  it("lists the hostname with and without www", () => {
    expect(umamiDomains("https://www.example.com")).toEqual([
      "example.com",
      "www.example.com",
    ]);
    expect(umamiDomains("https://example.com/")).toEqual([
      "example.com",
      "www.example.com",
    ]);
  });

  it("returns null for an unreadable URL", () => {
    expect(umamiDomains("not a url")).toBeNull();
  });
});

describe("filterUmamiPayload", () => {
  const context: UmamiFilterContext = {
    currentPath: "/blogs/tax-reform",
    siteHostnames: ["example.com", "www.example.com"],
    isAdmin: false,
  };

  it("passes an ordinary payload through", () => {
    const payload = { url: "/blogs/tax-reform", referrer: "https://google.com/" };
    expect(filterUmamiPayload(payload, context)).toBe(payload);
  });

  it("cancels a payload whose URL is a preview page", () => {
    expect(
      filterUmamiPayload({ url: "/blogs/preview/abc123" }, context),
    ).toBe(false);
    expect(
      filterUmamiPayload(
        { url: "https://www.example.com/blogs/preview/abc123?x=1" },
        context,
      ),
    ).toBe(false);
  });

  it("cancels anything sent from a preview page", () => {
    expect(
      filterUmamiPayload(
        { url: "/" },
        { ...context, currentPath: "/blogs/preview/abc123/chapter-2" },
      ),
    ).toBe(false);
  });

  it("cancels anything from an admin browser", () => {
    expect(
      filterUmamiPayload({ url: "/blogs/tax-reform" }, { ...context, isAdmin: true }),
    ).toBe(false);
  });

  it.each([
    "/blogs/preview/abc123",
    "/blogs/preview/abc123/chapter-2",
    "https://www.example.com/blogs/preview/abc123",
    "https://example.com/blogs/preview/abc123",
    "/unsubscribe?token=deadbeef",
    "/unsubscribe",
    "https://www.example.com/unsubscribe?token=deadbeef",
  ])("clears a token-bearing referrer on this site: %s", (referrer) => {
    const result = filterUmamiPayload(
      { url: "/blogs/tax-reform", referrer, title: "Tax" },
      context,
    );
    expect(result).toEqual({ url: "/blogs/tax-reform", referrer: "", title: "Tax" });
  });

  it.each([
    "/blogs/tax-reform",
    "/blogs/previews-of-2027",
    "/unsubscribed-readers",
    "https://other.example/blogs/preview/abc123",
    "https://other.example/unsubscribe?token=x",
  ])("keeps any other referrer: %s", (referrer) => {
    const payload = { url: "/blogs/tax-reform", referrer };
    expect(filterUmamiPayload(payload, context)).toBe(payload);
  });
});
