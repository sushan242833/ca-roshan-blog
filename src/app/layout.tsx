import type { Metadata } from "next";
import localFont from "next/font/local";
import { Toaster } from "sonner";

import { SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/config/site.config";
import { OG_BASE } from "@/lib/seo";

import "./globals.css";

// Self-hosted (latin subset, woff2) so builds never depend on Google Fonts.
// Sources and licences: src/app/fonts/OFL-*.txt.
const playfair = localFont({
  src: [
    { path: "./fonts/PlayfairDisplay-Regular-latin.woff2", weight: "400", style: "normal" },
    { path: "./fonts/PlayfairDisplay-SemiBold-latin.woff2", weight: "600", style: "normal" },
    { path: "./fonts/PlayfairDisplay-Bold-latin.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-serif",
  display: "swap",
  // Same metric-matched fallback next/font/google used for a serif face.
  adjustFontFallback: "Times New Roman",
});

const inter = localFont({
  src: "./fonts/InterVariable-latin.woff2",
  weight: "100 900",
  style: "normal",
  variable: "--font-sans",
  display: "swap",
  adjustFontFallback: "Arial",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // Child pages give only their own title ("Contact"); the template appends the
  // site name. A page that needs the exact string uses { absolute: ... }.
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: SITE_TAGLINE,
  openGraph: {
    ...OG_BASE,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`h-full antialiased ${playfair.variable} ${inter.variable}`}
    >
      <body className="min-h-full flex flex-col font-sans">
        {children}
        <Toaster position="bottom-right" richColors />
      </body>
    </html>
  );
}
