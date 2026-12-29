import { CONTACT_EMAIL } from "@/config/site.config";

// The privacy notice at /privacy. Edit the text here; the page only lays it
// out. Every statement was checked against the code (readers module,
// newsletter service, contact form, view tracker, Umami, audit log) or given
// by the site owner. When the notice changes, update lastUpdated and
// lastUpdatedLabel together: the date is fixed, never "today".
//
// Text pieces:
// - a plain string
// - { strong } for a bold lead-in
// - { text, href } for a link (external: true opens a new tab)

export type PrivacyInline =
  | string
  | { strong: string }
  | { text: string; href: string; external?: boolean };

export type PrivacyBlock =
  | { type: "paragraph"; content: PrivacyInline[] }
  | { type: "list"; items: PrivacyInline[][] };

export interface PrivacySection {
  id: string;
  heading: string;
  blocks: PrivacyBlock[];
  /** Shown only while this feature flag is on. */
  feature?: "contactPage";
}

export interface PrivacyContent {
  title: string;
  seoDescription: string;
  /** ISO date, for the <time> element. */
  lastUpdated: string;
  /** The same date as readers see it. */
  lastUpdatedLabel: string;
  sections: PrivacySection[];
}

export const GOOGLE_PRIVACY_URL = "https://policies.google.com/privacy";

const email = { text: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` };

const p = (...content: PrivacyInline[]): PrivacyBlock => ({ type: "paragraph", content });
const list = (...items: PrivacyInline[][]): PrivacyBlock => ({ type: "list", items });

export const PRIVACY_CONTENT: PrivacyContent = {
  title: "Privacy notice",
  seoDescription:
    "What this site collects when you read, sign in with Google or subscribe to the newsletter, why, who handles it, how long it is kept and how to delete it.",
  lastUpdated: "2026-12-25",
  lastUpdatedLabel: "25 December 2026",
  sections: [
    {
      id: "who-we-are",
      heading: "Who we are",
      blocks: [
        p(
          "This website is run by CA Roshan Poudel, Kathmandu, Nepal. If you have a question about your data, email ",
          email,
          ".",
        ),
      ],
    },
    {
      id: "reading",
      heading: "Reading without signing in",
      blocks: [
        p("You can read most posts without an account."),
        list(
          [
            "We count how many times each post is viewed. We store only a total for each post, not who viewed it. Locked posts are different, as explained below.",
          ],
          [
            "To avoid counting one visit twice, your browser remembers when you last opened each post. A new view is counted only after 30 minutes away from that post. This stays in your browser and is not sent to us.",
          ],
          [
            "Visits from automated programs, and from the site owner while signed in to the admin area, are not counted.",
          ],
          [
            "We use Umami to see which pages are read, where visitors come from, and their country and type of device. Umami does not use cookies. Your browser sends Umami the page address, the page you came from and basic browser details, and Umami receives your IP address as part of the request. On our current plan, Umami keeps these statistics for six months. It uses your IP address to estimate your country and to count visits, but says it does not store the address in the statistics.",
          ],
        ),
      ],
    },
    {
      id: "google-sign-in",
      heading: "Signing in with Google",
      blocks: [
        p(
          "Some posts need you to sign in with Google. When you do, Google sends us your name, your email address and an identifier for your Google account. We only accept accounts whose email address Google has verified. We never see your Google password, and we do not receive your contacts, emails, files or anything else from your Google account.",
        ),
        p("We store:"),
        list(
          [
            "your name, email address and Google account identifier (your name and email are updated each time you sign in)",
          ],
          ["the date you first signed in, which is when you agreed to this notice"],
          ["the date of your last sign-in"],
          [
            "which locked posts you read, how many times, and when you first and last read each one (a post counts as read again only after 30 minutes away from it)",
          ],
        ),
      ],
    },
    {
      id: "why",
      heading: "Why we use your sign-in data",
      blocks: [
        list(
          ["To open locked posts for you."],
          [
            "To let the site owner see who reads them. The site owner can view, export and delete the list of readers and what each one has read.",
          ],
          [
            "If you tick the newsletter box when you sign in, to send you the newsletter at your Google email address.",
          ],
        ),
        p("We do not email you just because you signed in."),
        p(
          "We use Google account data only for these purposes. We do not sell it and do not use it for advertising.",
        ),
      ],
    },
    {
      id: "newsletter",
      heading: "Newsletter",
      blocks: [
        p(
          "The newsletter is only for people who choose it, either through the form at the bottom of each page or the separate box when you sign in. That box is not ticked unless you tick it, and signing in alone never subscribes you.",
        ),
        p(
          "We store your email address, whether you are subscribed, and a record of which posts were emailed to you. Every newsletter email has an unsubscribe link. When you unsubscribe, we stop sending emails and keep your address marked as unsubscribed, so that we do not email you again.",
        ),
      ],
    },
    {
      id: "contact-form",
      heading: "Contact form",
      feature: "contactPage",
      blocks: [
        p(
          "If you use the contact form, your name, email address, subject and message are sent to the site owner by email. They are not saved in our database. Contact emails stay in the site owner's mailbox until he deletes them.",
        ),
      ],
    },
    {
      id: "service-providers",
      heading: "Who else handles data",
      blocks: [
        p("We use these services to run the site. They may store data outside Nepal."),
        list(
          [
            { strong: "Google:" },
            " handles sign-in. When a page shows the sign-in button, your browser loads it from Google.",
          ],
          [
            { strong: "Vercel:" },
            " hosts the website, and processes images and PDF files on their way to you.",
          ],
          [
            { strong: "Render:" },
            " hosts the server and the database that store accounts, reading history and newsletter subscriptions.",
          ],
          [{ strong: "Resend:" }, " sends newsletter emails and contact-form messages."],
          [
            { strong: "Cloudinary:" },
            " stores the site's images and files. It does not receive your account data.",
          ],
          [{ strong: "Umami:" }, " visitor statistics, as described above."],
        ),
      ],
    },
    {
      id: "retention",
      heading: "How long we keep data",
      blocks: [
        list(
          ["Sign-in sessions last 30 days. Expired sessions are removed the next time you sign in."],
          [
            "Your account and reading history stay until you delete your account or the site owner deletes it. If a post is permanently removed, its reading records go with it.",
          ],
          ["Newsletter addresses stay on our list, marked as unsubscribed if you unsubscribe."],
          [
            "IP addresses used to stop abuse, such as too many sign-in attempts, are held in server memory for up to one hour.",
          ],
          [
            "When the site owner deletes an account, a security log keeps the account's internal ID, but not the name or email address.",
          ],
          [
            "Vercel and Render keep technical logs, which can include IP addresses, for a short period set by those companies.",
          ],
          [
            "Our database provider may keep backups for a short time, so deleted data can remain in a backup until that backup expires.",
          ],
        ),
      ],
    },
    {
      id: "your-choices",
      heading: "Your choices",
      blocks: [
        list(
          [
            { strong: "Sign out or delete your account" },
            " at ",
            { text: "/account", href: "/account" },
            ". Deleting removes your account, your sign-ins on every device and your reading history.",
          ],
          [
            { strong: "Deleting your account does not cancel the newsletter." },
            " To stop it, use the unsubscribe link in any newsletter email.",
          ],
          [
            { strong: "Unsubscribe" },
            " at any time with the link in any newsletter email.",
          ],
          [
            { strong: "Email us" },
            " at ",
            email,
            " to ask for a copy of your data, to correct it, or to delete it, including removing your email address from the newsletter list completely.",
          ],
          [
            "The site owner may have exported a copy of the reader list before you deleted your account. Email us and we will remove you from that copy too.",
          ],
        ),
      ],
    },
    {
      id: "browser-storage",
      heading: "Cookies and browser storage",
      blocks: [
        p("This site's own code does not set cookies for readers. It stores these in your browser:"),
        list(
          [
            { strong: "Sign-in session:" },
            " a sign-in key, its expiry date, and your name and email address, so you stay signed in. It is removed when you sign out or delete your account.",
          ],
          [
            { strong: "Last visit to each post:" },
            " the time you last opened each post, so one visit is not counted twice.",
          ],
          [
            { strong: "Reading layout:" },
            " whether you closed the side panels on article pages.",
          ],
        ),
        p(
          "The admin area uses cookies, but only for the site owner. Google's sign-in button may store a small cookie named g_state on this site, and Google may use its own cookies under its ",
          { text: "privacy policy", href: GOOGLE_PRIVACY_URL, external: true },
          ".",
        ),
      ],
    },
    {
      id: "changes",
      heading: "Changes to this notice",
      blocks: [
        p(
          "When we change this notice, we will update the date at the top. If we want to use your data for a new purpose, we will ask for your agreement first.",
        ),
      ],
    },
  ],
};

/** The sections to show, given which features are on. */
export function visiblePrivacySections(
  features: { contactPage: boolean },
  content: PrivacyContent = PRIVACY_CONTENT,
): PrivacySection[] {
  return content.sections.filter((section) => !section.feature || features[section.feature]);
}

/** Every piece of text in the notice, for checks such as the TODO test. */
export function privacyPlainText(content: PrivacyContent = PRIVACY_CONTENT): string {
  const inline = (piece: PrivacyInline) =>
    typeof piece === "string" ? piece : "strong" in piece ? piece.strong : piece.text;
  return [
    content.title,
    content.seoDescription,
    content.lastUpdatedLabel,
    ...content.sections.flatMap((section) => [
      section.heading,
      ...section.blocks.flatMap((block) =>
        block.type === "paragraph"
          ? block.content.map(inline)
          : block.items.flatMap((item) => item.map(inline)),
      ),
    ]),
  ].join("\n");
}
