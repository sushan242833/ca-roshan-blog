import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { FEATURES } from "@/config/features";
import {
  PRIVACY_CONTENT,
  visiblePrivacySections,
  type PrivacyBlock,
  type PrivacyInline,
} from "@/content/privacy";
import { OG_BASE } from "@/lib/seo";

// The privacy notice. Static and indexable; the text lives in
// src/content/privacy.ts. Shown whatever the reader-login flag says: the
// Google sign-in section always appears. The contact form section follows
// FEATURE_FLAG_CONTACT_PAGE.

export const dynamic = "force-static";

const privacy = PRIVACY_CONTENT;

export const metadata: Metadata = {
  title: "Privacy",
  description: privacy.seoDescription,
  alternates: { canonical: "/privacy" },
  openGraph: {
    ...OG_BASE,
    url: "/privacy",
    title: privacy.title,
    description: privacy.seoDescription,
  },
};

const LINK_CLASS = "font-medium text-brand-teal underline-offset-2 hover:underline";

function renderInline(piece: PrivacyInline, key: number): ReactNode {
  if (typeof piece === "string") return piece;
  if ("strong" in piece) {
    return (
      <strong key={key} className="font-semibold text-brand-navy">
        {piece.strong}
      </strong>
    );
  }
  if (piece.external) {
    return (
      <a key={key} href={piece.href} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
        {piece.text}
      </a>
    );
  }
  if (piece.href.startsWith("/")) {
    return (
      <Link key={key} href={piece.href} className={LINK_CLASS}>
        {piece.text}
      </Link>
    );
  }
  return (
    <a key={key} href={piece.href} className={LINK_CLASS}>
      {piece.text}
    </a>
  );
}

function renderBlock(block: PrivacyBlock, key: number): ReactNode {
  if (block.type === "paragraph") {
    return (
      <p key={key} className="mt-4 leading-relaxed text-gray-600">
        {block.content.map(renderInline)}
      </p>
    );
  }
  return (
    <ul key={key} className="mt-4 space-y-3">
      {block.items.map((item, index) => (
        <li key={index} className="flex gap-3">
          <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 bg-brand-teal" />
          <p className="leading-relaxed text-gray-600">{item.map(renderInline)}</p>
        </li>
      ))}
    </ul>
  );
}

export default function PrivacyPage() {
  const sections = visiblePrivacySections({ contactPage: FEATURES.contactPage });

  return (
    <div className="bg-white">
      <section className="py-12 md:py-16">
        <div className="mx-auto max-w-3xl px-6">
          <h1 className="font-serif text-3xl font-bold text-brand-navy md:text-4xl">
            {privacy.title}
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Last updated:{" "}
            <time dateTime={privacy.lastUpdated}>{privacy.lastUpdatedLabel}</time>
          </p>

          <div className="mt-8 space-y-6">
            {sections.map((section) => (
              <section
                key={section.id}
                id={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="rounded-lg border border-gray-200 p-6 lg:p-8"
              >
                <h2
                  id={`${section.id}-heading`}
                  className="font-serif text-2xl font-bold text-brand-navy"
                >
                  {section.heading}
                </h2>
                {section.blocks.map(renderBlock)}
              </section>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
