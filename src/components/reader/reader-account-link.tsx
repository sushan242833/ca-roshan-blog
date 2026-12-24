"use client";

import Link from "next/link";
import { UserRound } from "lucide-react";
import { FEATURES } from "@/config/features";
import { useReaderSession } from "@/lib/reader-session";

// A small link to /account in the header, only while a reader is signed in
// (and only with reader login on). Renders nothing on the server and in the
// first client render, so static pages never contain it.
export default function ReaderAccountLink() {
  const session = useReaderSession();
  if (!FEATURES.readerLogin || !session) return null;

  return (
    <Link
      href="/account"
      aria-label="Your account"
      title={session.reader.name}
      className="flex h-8 w-8 items-center justify-center rounded-full text-brand-navy transition-colors hover:bg-brand-teal/10 hover:text-brand-teal"
    >
      <UserRound size={20} aria-hidden="true" />
    </Link>
  );
}
