import { ImageResponse } from "next/og";
import { SITE_NAME, SITE_TAGLINE } from "@/config/site.config";

// The site-wide link preview (WhatsApp, LinkedIn, Facebook, X) for pages
// without a featured image of their own. See DEFAULT_OG_IMAGE in lib/seo.ts.
export const alt = `${SITE_NAME} — ${SITE_TAGLINE}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "80px",
          background: "#0d1b2a",
          color: "#ffffff",
        }}
      >
        <div style={{ display: "flex", width: 120, height: 8, background: "#a6f1db" }} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 96, fontWeight: 700, letterSpacing: -2 }}>
            {SITE_NAME}
          </div>
          <div style={{ marginTop: 24, fontSize: 44, color: "#bec9c4" }}>
            {SITE_TAGLINE}
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 30, color: "#9de9d3" }}>
          Tax · Audit · Finance · Policy — Nepal
        </div>
      </div>
    ),
    size,
  );
}
