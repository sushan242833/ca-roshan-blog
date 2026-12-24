// Google Identity Services addresses, from Google's setup guide
// (developers.google.com/identity/gsi/web/guides/get-google-api-clientid).
// No imports: next.config.ts reads these to build the Content Security Policy.

/** The GSI library. Google does not support self-hosting it. */
export const GSI_CLIENT_URL = "https://accounts.google.com/gsi/client";
/** Parent of the button iframe (frame-src) and the GSI endpoints (connect-src). */
export const GSI_ORIGIN_PATH = "https://accounts.google.com/gsi/";
/** The GSI stylesheet. */
export const GSI_STYLE_URL = "https://accounts.google.com/gsi/style";
