import { existsSync } from "node:fs";
import path from "node:path";
import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CONTACT_EMAIL } from "@/config/site.config";
import { GOOGLE_PRIVACY_URL, PRIVACY_CONTENT, privacyPlainText } from "@/content/privacy";

interface Flags {
  contactPage: boolean;
  readerLogin: boolean;
}

async function renderPrivacy(flags: Flags) {
  vi.resetModules();
  vi.doMock("@/config/features", () => ({
    FEATURES: { notices: false, ...flags },
  }));
  const pageModule = await import("../page");
  render(<pageModule.default />);
  return pageModule;
}

afterEach(() => {
  vi.doUnmock("@/config/features");
});

const PUBLIC_APP_DIR = path.resolve(__dirname, "../..");

describe("Privacy page", () => {
  it("shows the title and the fixed last-updated date", async () => {
    await renderPrivacy({ contactPage: false, readerLogin: false });
    expect(screen.getByRole("heading", { level: 1, name: "Privacy notice" })).toBeInTheDocument();
    const time = screen.getByText("25 December 2026");
    expect(time.tagName).toBe("TIME");
    expect(time).toHaveAttribute("dateTime", PRIVACY_CONTENT.lastUpdated);
  });

  it("always shows the Google sign-in section, even with reader login off", async () => {
    await renderPrivacy({ contactPage: false, readerLogin: false });
    expect(screen.getByRole("heading", { name: "Signing in with Google" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Why we use your sign-in data" })).toBeInTheDocument();
    expect(screen.getByText(/We never see your Google password/)).toBeInTheDocument();
  });

  it("shows the Google sign-in section with reader login on too", async () => {
    await renderPrivacy({ contactPage: false, readerLogin: true });
    expect(screen.getByRole("heading", { name: "Signing in with Google" })).toBeInTheDocument();
  });

  it("leaves the contact form section out while the contact page is off", async () => {
    await renderPrivacy({ contactPage: false, readerLogin: true });
    expect(screen.queryByRole("heading", { name: "Contact form" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Contact emails stay in the site owner's mailbox/)).not.toBeInTheDocument();
  });

  it("shows the contact form section while the contact page is on", async () => {
    await renderPrivacy({ contactPage: true, readerLogin: false });
    const section = screen.getByRole("region", { name: "Contact form" });
    expect(within(section).getByText(/not saved in our database/)).toBeInTheDocument();
  });

  it("says signing in does not subscribe, and deleting does not unsubscribe", async () => {
    await renderPrivacy({ contactPage: false, readerLogin: true });
    expect(screen.getByText(/signing in alone never subscribes you/)).toBeInTheDocument();
    expect(screen.getByText("We do not email you just because you signed in.")).toBeInTheDocument();
    expect(screen.getByText("Deleting your account does not cancel the newsletter.")).toBeInTheDocument();
  });

  it("every link works: the contact email, /account and Google's policy", async () => {
    await renderPrivacy({ contactPage: true, readerLogin: true });
    const links = screen.getAllByRole("link");
    expect(links.length).toBeGreaterThan(0);

    for (const link of links) {
      const href = link.getAttribute("href") ?? "";
      if (href.startsWith("mailto:")) {
        expect(href).toBe(`mailto:${CONTACT_EMAIL}`);
      } else if (href.startsWith("https://")) {
        expect(href).toBe(GOOGLE_PRIVACY_URL);
        expect(link).toHaveAttribute("target", "_blank");
        expect(link.getAttribute("rel")).toContain("noopener");
      } else {
        // An internal link must be a page that exists in the public app.
        expect(href.startsWith("/")).toBe(true);
        expect(existsSync(path.join(PUBLIC_APP_DIR, href, "page.tsx"))).toBe(true);
      }
    }
    expect(screen.getAllByRole("link", { name: CONTACT_EMAIL }).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole("link", { name: "/account" })).toHaveAttribute("href", "/account");
    expect(screen.getByRole("link", { name: "privacy policy" })).toHaveAttribute("href", GOOGLE_PRIVACY_URL);
  });

  it("is indexable, with a title, description and canonical URL", async () => {
    const { metadata, dynamic } = await renderPrivacy({ contactPage: false, readerLogin: false });
    expect(dynamic).toBe("force-static");
    expect(metadata.title).toBe("Privacy");
    expect(metadata.description).toBe(PRIVACY_CONTENT.seoDescription);
    expect(metadata.alternates?.canonical).toBe("/privacy");
    expect(metadata.robots).toBeUndefined();
  });
});

describe("Privacy notice text", () => {
  it("has no TODO left", () => {
    expect(privacyPlainText()).not.toMatch(/TODO/i);
  });

  it("uses no long dashes", () => {
    expect(privacyPlainText()).not.toMatch(/[\u2013\u2014]/);
  });

  it("makes no compliance or complete-security claims", () => {
    expect(privacyPlainText()).not.toMatch(/complian|GDPR|fully secure|complete security|100% secure/i);
  });
});
