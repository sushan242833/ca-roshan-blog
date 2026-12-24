import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AccountPanel from "@/components/reader/account-panel";
import { FEATURES } from "@/config/features";

// The signed-in reader's account. Static shell; everything personal is read
// in the browser from the reader's own session, so nothing about a reader is
// ever in a cached page.
export const metadata: Metadata = {
  title: "Your account",
  robots: { index: false, follow: false },
  alternates: { canonical: "/account" },
};

export default function AccountPage() {
  if (!FEATURES.readerLogin) notFound();

  return (
    <div className="px-6 py-16">
      <div className="mx-auto max-w-xl">
        <h1 className="mb-8 font-serif text-[32px] font-bold text-[#121c2a]">
          Your account
        </h1>
        <AccountPanel />
      </div>
    </div>
  );
}
