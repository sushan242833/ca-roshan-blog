"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Script from "next/script";
import { LockKeyhole } from "lucide-react";
import { signInWithGoogle } from "@/lib/reader-session";
import { GSI_CLIENT_URL } from "@/lib/google-identity";

// The sign-in box under a locked post's preview. It loads Google Identity
// Services (accounts.google.com/gsi/client) only when it is on the page, and
// renders Google's own "Continue with Google" button, whose JavaScript
// callback receives the ID token. That token goes to our backend, which
// verifies it and returns a reader session.

// Google refuses sign-in inside these apps' built-in browsers
// (disallowed_useragent), so the button would only lead to an error page.
const IN_APP_BROWSER_RE =
  /FBAN|FBAV|FB_IAB|FBIOS|FB4A|Messenger|Instagram|LinkedInApp/i;

export function isInAppBrowser(userAgent: string): boolean {
  return IN_APP_BROWSER_RE.test(userAgent);
}

function noSubscription(): () => void {
  return () => {};
}

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleIdentityServices {
  accounts: {
    id: {
      initialize(config: {
        client_id: string;
        callback: (response: GoogleCredentialResponse) => void;
        use_fedcm_for_button?: boolean;
      }): void;
      renderButton(
        parent: HTMLElement,
        options: Record<string, string | number>,
      ): void;
    };
  };
}

function googleApi(): GoogleIdentityServices | undefined {
  return (window as unknown as { google?: GoogleIdentityServices }).google;
}

function InAppBrowserNotice() {
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setCopied(false);
      window.prompt("Copy this link:", window.location.href);
    }
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-[15px] font-medium text-[#121c2a]">
        Open this page in Chrome or Safari to sign in
      </p>
      <p className="max-w-md text-[13px] leading-relaxed text-[#566475]">
        Google does not allow sign-in inside this app&apos;s browser. Copy the
        link and paste it into Chrome or Safari.
      </p>
      <button
        type="button"
        onClick={copyLink}
        className="rounded border border-[#121c2a] px-5 py-2 text-[14px] font-medium text-[#121c2a] transition-colors hover:bg-[#121c2a] hover:text-white"
      >
        {copied ? "Link copied" : "Copy link"}
      </button>
    </div>
  );
}

function GoogleButton() {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim();
  const buttonRef = useRef<HTMLDivElement>(null);
  // Read by the Google callback, which is created once when the button
  // renders, so the box can still be ticked afterwards.
  const newsletterRef = useRef(false);
  const [newsletter, setNewsletter] = useState(false);
  const [status, setStatus] = useState<"idle" | "signing-in" | "error">("idle");
  const [error, setError] = useState<string | null>(null);


  function renderButton() {
    const google = googleApi();
    if (!google || !buttonRef.current || !clientId) return;
    google.accounts.id.initialize({
      client_id: clientId,
      // Google's popup flow, not FedCM: FedCM's token step fails silently
      // (only a console "NetworkError: Error retrieving a token") when
      // Chrome's third-party sign-in setting, an extension or the OAuth
      // client blocks it. The popup works in every browser and shows
      // Google's own error page (such as origin_mismatch) instead. It needs
      // Cross-Origin-Opener-Policy: same-origin-allow-popups, set in
      // next.config.ts.
      use_fedcm_for_button: false,
      callback: async ({ credential }) => {
        if (!credential) return;
        setStatus("signing-in");
        setError(null);
        try {
          await signInWithGoogle(credential, newsletterRef.current);
          // The session change re-renders the locked view with the full text.
        } catch (err) {
          setStatus("error");
          setError(
            err instanceof Error
              ? err.message
              : "Sign-in failed. Please try again.",
          );
        }
      },
    });
    buttonRef.current.replaceChildren();
    google.accounts.id.renderButton(buttonRef.current, {
      type: "standard",
      theme: "outline",
      size: "large",
      text: "continue_with",
      shape: "rectangular",
      logo_alignment: "left",
    });
  }

  if (!clientId) {
    return (
      <p className="text-[14px] text-[#566475]">
        Sign-in is not available right now. Please try again later.
      </p>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4">
      {/* onReady runs on every mount, including after client-side navigation
          when the script is already loaded. */}
      <Script src={GSI_CLIENT_URL} strategy="afterInteractive" onReady={renderButton} />
      <div ref={buttonRef} data-testid="google-signin-button" className="min-h-11" />
      {status === "signing-in" && (
        <p className="text-[13px] text-[#566475]" role="status">
          Signing you in…
        </p>
      )}
      {error && (
        <p className="text-[13px] text-red-700" role="alert">
          {error}
        </p>
      )}
      <label className="flex cursor-pointer items-start gap-2 text-left text-[13px] text-[#3f4945]">
        <input
          type="checkbox"
          checked={newsletter}
          onChange={(event) => {
            newsletterRef.current = event.target.checked;
            setNewsletter(event.target.checked);
          }}
          className="mt-0.5 h-4 w-4 accent-[#121c2a]"
        />
        <span>Also send me new posts by email (optional)</span>
      </label>
    </div>
  );
}

export default function ReaderLoginPrompt() {
  // null on the server and during hydration, which cannot know the browser;
  // the user agent never changes, so there is nothing to subscribe to.
  const inApp = useSyncExternalStore(
    noSubscription,
    () => isInAppBrowser(navigator.userAgent),
    () => null,
  );

  return (
    <section
      aria-labelledby="reader-login-heading"
      className="mt-10 rounded-xl border border-brand-muted bg-[#f8fafc] px-6 py-8 text-center"
    >
      <LockKeyhole aria-hidden="true" className="mx-auto mb-3 h-6 w-6 text-[#121c2a]" />
      <h2
        id="reader-login-heading"
        className="mb-2 font-serif text-[22px] font-bold text-[#121c2a]"
      >
        Continue reading with a free sign-in
      </h2>
      <p className="mx-auto mb-6 max-w-md text-[14px] leading-relaxed text-[#3f4945]">
        The rest of this article is for signed-in readers. It is free.
      </p>

      {inApp === true && <InAppBrowserNotice />}
      {inApp === false && <GoogleButton />}

      <p className="mx-auto mt-6 max-w-md text-[12px] leading-relaxed text-[#566475]">
        When you sign in, we store your name, email address and Google
        account ID, when you sign in, and which locked posts you read and
        when. The site owner can see this. See our{" "}
        <Link href="/privacy" className="underline hover:text-[#121c2a]">
          privacy notice
        </Link>
        .
      </p>
    </section>
  );
}
