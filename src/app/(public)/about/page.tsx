import type { Metadata } from "next";
import Image from "next/image";
import { MapPin, Briefcase, BadgeCheck } from "lucide-react";
import PostImagePlaceholder from "@/components/posts/post-image-placeholder";
import { ABOUT_CONTENT } from "@/content/about";
import { FACEBOOK_URL, LINKEDIN_URL, SITE_NAME } from "@/config/site.config";
import { DEFAULT_OG_IMAGE, OG_BASE } from "@/lib/seo";
import { buildPersonSchema, serializeJsonLd } from "@/lib/structured-data";

export const dynamic = "force-static";

const about = ABOUT_CONTENT;

export function generateMetadata(): Metadata {
  const description =
    about.seoDescription ?? about.bio?.split(/(?<=[.!?])\s/)[0];

  return {
    // seoTitle is a complete title already, so the site-name template is skipped.
    title: about.seoTitle ? { absolute: about.seoTitle } : "About",
    description,
    alternates: { canonical: "/about" },
    openGraph: {
      ...OG_BASE,
      type: "profile",
      url: "/about",
      description,
      images: [about.ogImageUrl ? { url: about.ogImageUrl } : DEFAULT_OG_IMAGE],
    },
  };
}

export default function AboutPage() {
  const name = about.name || SITE_NAME;
  const bio = about.bio;

  const personSchema = buildPersonSchema({
    name,
    jobTitle: about.qualification,
    description: about.bio,
    image: about.avatarUrl,
    location: about.location,
    sameAs: [LINKEDIN_URL, FACEBOOK_URL],
  });

  return (
    <div className="bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(personSchema) }}
      />
      <section className="py-12 md:py-16">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-6 md:grid-cols-[300px_1fr]">
          {/* Left column */}
          <div className="flex flex-col gap-6">
            <div className="relative aspect-square w-full overflow-hidden rounded-lg">
              {about.avatarUrl ? (
                <Image
                  src={about.avatarUrl}
                  alt={name}
                  fill
                  sizes="(max-width: 768px) 100vw, 300px"
                  className="object-cover"
                />
              ) : (
                <PostImagePlaceholder className="absolute inset-0" />
              )}
            </div>

            <div className="rounded-lg border border-gray-200 p-6">
              <h1 className="font-serif text-2xl font-bold text-brand-navy">
                {about.title} {name}
              </h1>

              {(about.location ||
                about.yearsOfExperience ||
                about.qualification) && (
                <div className="mt-5 space-y-3 text-sm text-gray-600">
                  {about.location && (
                    <div className="flex items-center gap-3">
                      <MapPin size={16} className="shrink-0 text-brand-teal" />
                      <span>{about.location}</span>
                    </div>
                  )}
                  {about.yearsOfExperience && (
                    <div className="flex items-center gap-3">
                      <Briefcase
                        size={16}
                        className="shrink-0 text-brand-teal"
                      />
                      <span>{about.yearsOfExperience}</span>
                    </div>
                  )}
                  {about.qualification && (
                    <div className="flex items-center gap-3">
                      <BadgeCheck
                        size={16}
                        className="shrink-0 text-brand-teal"
                      />
                      <span>{about.qualification}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right column */}
          <div className="sm:rounded-lg sm:border sm:border-gray-200 lg:p-8  ">
            <h2 className="font-serif text-2xl font-bold text-brand-navy">
              Professional Background
            </h2>
            <p className="mt-4 leading-relaxed text-gray-600 text-justify">
              {bio}
            </p>
            {about.bioParagraph2 && (
              <p className="mt-4 leading-relaxed text-gray-600 text-justify">
                {about.bioParagraph2}
              </p>
            )}

            {about.professionalQuote && (
              <blockquote className="my-8 border-l-4 border-brand-teal bg-gray-50 py-4 pr-4 pl-6 font-serif text-lg italic text-brand-navy">
                &ldquo;{about.professionalQuote}&rdquo;
              </blockquote>
            )}

            {about.expertise.length > 0 && (
              <>
                <h2 className="font-serif text-2xl font-bold text-brand-navy">
                  Areas of Expertise
                </h2>
                <ul className="mt-4 space-y-3">
                  {about.expertise.map((item, index) => (
                    <li key={`${item.title}-${index}`} className="flex gap-3">
                      <span
                        aria-hidden="true"
                        className="mt-2 h-1.5 w-1.5 shrink-0 bg-brand-teal"
                      />
                      <p className="text-gray-600">
                        <strong className="font-semibold text-brand-navy">
                          {item.title}:
                        </strong>{" "}
                        {item.description}
                      </p>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {about.closingMessage && (
              <p className="mt-8 leading-relaxed text-gray-600 text-justify">
                {about.closingMessage}
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
