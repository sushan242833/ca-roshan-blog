"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ReaderSessionExpiredError,
  deleteReaderAccount,
  fetchReaderProfile,
  signOutReader,
  useReaderSession,
  type ReaderProfile,
} from "@/lib/reader-session";

const BUTTON =
  "rounded border px-4 py-2 text-[14px] font-medium transition-colors disabled:opacity-60";

export default function AccountPanel() {
  const session = useReaderSession();
  const token = session?.token ?? null;
  const [profile, setProfile] = useState<ReaderProfile | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);

  // The stored profile shows at once; the server's copy replaces it (and a 401
  // signs the browser out).
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetchReaderProfile()
      .then((fresh) => {
        if (!cancelled) setProfile(fresh);
      })
      .catch((err: unknown) => {
        if (!cancelled && !(err instanceof ReaderSessionExpiredError)) {
          setError("Your details could not be loaded. Please try again.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (deleted) {
    return (
      <p className="text-[15px] text-[#3f4945]" role="status">
        Your account, sign-ins and reading history have been deleted.
      </p>
    );
  }

  if (!session) {
    return (
      <p className="text-[15px] text-[#3f4945]">
        You are not signed in. Open a post marked &ldquo;Login required&rdquo;
        to sign in with Google.{" "}
        <Link href="/blogs" className="underline">
          Browse posts
        </Link>
      </p>
    );
  }

  const shown = profile ?? session.reader;

  async function handleSignOut() {
    setBusy(true);
    await signOutReader();
    setBusy(false);
  }

  async function handleDelete() {
    setBusy(true);
    setError(null);
    try {
      await deleteReaderAccount();
      setDeleted(true);
    } catch (err) {
      if (!(err instanceof ReaderSessionExpiredError)) {
        setError("Your account could not be deleted. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <dl className="space-y-3 text-[15px]">
        <div>
          <dt className="text-[12px] font-semibold uppercase tracking-wider text-[#566475]">
            Name
          </dt>
          <dd className="text-[#121c2a]">{shown.name}</dd>
        </div>
        <div>
          <dt className="text-[12px] font-semibold uppercase tracking-wider text-[#566475]">
            Email
          </dt>
          <dd className="text-[#121c2a]">{shown.email}</dd>
        </div>
      </dl>

      {error && (
        <p className="text-[14px] text-red-700" role="alert">
          {error}
        </p>
      )}

      <div>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={busy}
          className={`${BUTTON} border-[#121c2a] text-[#121c2a] hover:bg-[#121c2a] hover:text-white`}
        >
          Sign out
        </button>
      </div>

      <section className="border-t border-brand-muted pt-6">
        <h2 className="mb-2 text-[16px] font-semibold text-[#121c2a]">
          Delete my account
        </h2>
        <p className="mb-4 text-[14px] leading-relaxed text-[#3f4945]">
          This deletes your account, your sign-ins on every device and the list
          of locked posts you have read. It cannot be undone. If you subscribed
          to the newsletter, that subscription is kept: use the unsubscribe
          link in any newsletter email to stop it.
        </p>
        {confirming ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[14px] font-medium text-[#121c2a]">
              Delete your account for good?
            </span>
            <button
              type="button"
              onClick={handleDelete}
              disabled={busy}
              className={`${BUTTON} border-red-700 bg-red-700 text-white hover:bg-red-800`}
            >
              Yes, delete my account
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={busy}
              className={`${BUTTON} border-brand-muted text-[#121c2a]`}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className={`${BUTTON} border-red-700 text-red-700 hover:bg-red-50`}
          >
            Delete my account
          </button>
        )}
      </section>
    </div>
  );
}
