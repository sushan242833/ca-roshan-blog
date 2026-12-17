import JSZip from "jszip";
import {
  DOCUMENT_PATH,
  STYLES_PATH,
  W_NS,
  declareCharacterStyles,
  parseXml,
  serializeXml,
} from "@/lib/word-docx-xml";
import {
  TEXT_AMBER,
  TEXT_BLUE,
  TEXT_BROWN,
  TEXT_PINK,
  TEXT_RED,
} from "@/lib/editor-palette";

export type ImportedTextColor = "red" | "blue" | "brown" | "amber" | "pink";

const IMPORTED_COLOR_ORDER: ImportedTextColor[] = [
  "red",
  "blue",
  "brown",
  "amber",
  "pink",
];

const TEXT_COLOR_IMPORTS: Record<
  ImportedTextColor,
  { styleId: string; className: string; color: string; name: string }
> = {
  red: {
    styleId: "SiteImportRedText",
    className: "word-import-red",
    color: TEXT_RED,
    name: "Site Import Red Text",
  },
  blue: {
    styleId: "SiteImportBlueText",
    className: "word-import-blue",
    color: TEXT_BLUE,
    name: "Site Import Blue Text",
  },
  brown: {
    styleId: "SiteImportBrownText",
    className: "word-import-brown",
    color: TEXT_BROWN,
    name: "Site Import Brown Text",
  },
  amber: {
    styleId: "SiteImportAmberText",
    className: "word-import-amber",
    color: TEXT_AMBER,
    name: "Site Import Amber Text",
  },
  pink: {
    styleId: "SiteImportPinkText",
    className: "word-import-pink",
    color: TEXT_PINK,
    name: "Site Import Pink Text",
  },
};

// Appended to mammoth's default style map, so headings/lists/tables keep
// converting exactly as before.
export const WORD_COLOR_STYLE_MAP = [
  ...IMPORTED_COLOR_ORDER.map((kind) => {
    const config = TEXT_COLOR_IMPORTS[kind];
    return `r.${config.styleId} => span.${config.className}`;
  }),
  "highlight => mark",
];

// Word's palette holds nearby variants (FF0000, C00000, 4472C4, …) and an author
// may pick any of them, so classify by hue rather than matching exact values.
// Everything outside the five-colour palette is left uncoloured.
const RED_MAX_HUE = 20;
const RED_MIN_HUE = 340;
const BLUE_MIN_HUE = 195;
const BLUE_MAX_HUE = 250;
const PINK_MIN_HUE = 300;
const PINK_MAX_HUE = 330;
const AMBER_BROWN_MIN_HUE = 35;
const AMBER_BROWN_MAX_HUE = 55;
const AMBER_MIN_BRIGHTNESS = 180;
// Below these a colour is a grey or near-black, i.e. ordinary body text.
const MIN_CHROMA = 40;
const MIN_BRIGHTNESS = 60;

export function classifyWordColor(
  value: string | null | undefined,
): ImportedTextColor | null {
  if (!value) {
    return null;
  }

  // Also rejects w:val="auto", Word's "automatic" (theme-derived) colour.
  const hex = value.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
    return null;
  }

  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const max = Math.max(r, g, b);
  const chroma = max - Math.min(r, g, b);
  if (chroma < MIN_CHROMA || max < MIN_BRIGHTNESS) {
    return null;
  }

  const hue = hueOf(r, g, b, max, chroma);
  if (hue <= RED_MAX_HUE || hue >= RED_MIN_HUE) {
    return "red";
  }
  if (hue >= BLUE_MIN_HUE && hue <= BLUE_MAX_HUE) {
    return "blue";
  }
  if (hue >= PINK_MIN_HUE && hue <= PINK_MAX_HUE) {
    return "pink";
  }
  if (hue >= AMBER_BROWN_MIN_HUE && hue <= AMBER_BROWN_MAX_HUE) {
    return max >= AMBER_MIN_BRIGHTNESS ? "amber" : "brown";
  }
  return null;
}

function hueOf(
  r: number,
  g: number,
  b: number,
  max: number,
  chroma: number,
): number {
  let hue: number;
  if (max === r) {
    hue = 60 * ((g - b) / chroma);
  } else if (max === g) {
    hue = 60 * ((b - r) / chroma + 2);
  } else {
    hue = 60 * ((r - g) / chroma + 4);
  }
  return ((hue % 360) + 360) % 360;
}

// Returns a .docx whose coloured runs carry one of our character styles. On any
// problem the original buffer comes back unchanged, so a document we can't
// rewrite still imports with its text intact, just without colour.
export async function tagColoredRuns(docx: ArrayBuffer): Promise<ArrayBuffer> {
  try {
    const zip = await JSZip.loadAsync(docx);
    const documentEntry = zip.file(DOCUMENT_PATH);
    if (!documentEntry) {
      return docx;
    }

    const patched = patchRunStyles(await documentEntry.async("string"));
    if (!patched.changed) {
      return docx;
    }
    zip.file(DOCUMENT_PATH, patched.xml);

    // Declaring the styles keeps mammoth from reporting them as unrecognised.
    const stylesEntry = zip.file(STYLES_PATH);
    if (stylesEntry) {
      zip.file(
        STYLES_PATH,
        declareRunStyles(await stylesEntry.async("string")),
      );
    }

    return await zip.generateAsync({ type: "arraybuffer" });
  } catch {
    return docx;
  }
}

function patchRunStyles(xml: string): { xml: string; changed: boolean } {
  const doc = parseXml(xml);
  if (!doc) {
    return { xml, changed: false };
  }

  let changed = false;
  for (const runProps of Array.from(doc.getElementsByTagName("w:rPr"))) {
    // A run that already has a character style keeps it — that style may be
    // mapped to something meaningful (Strong, Emphasis) and only one w:rStyle
    // is allowed per run.
    if (runProps.getElementsByTagName("w:rStyle").length > 0) {
      continue;
    }

    const color = runProps.getElementsByTagName("w:color")[0];
    const kind = classifyWordColor(color?.getAttribute("w:val"));
    if (!kind) {
      continue;
    }

    const runStyle = doc.createElementNS(W_NS, "w:rStyle");
    runStyle.setAttributeNS(W_NS, "w:val", TEXT_COLOR_IMPORTS[kind].styleId);
    // The OOXML schema requires w:rStyle to be the first child of w:rPr.
    runProps.insertBefore(runStyle, runProps.firstChild);
    changed = true;
  }

  return { xml: serializeXml(doc), changed };
}

function declareRunStyles(xml: string): string {
  return declareCharacterStyles(
    xml,
    IMPORTED_COLOR_ORDER.map((kind) => TEXT_COLOR_IMPORTS[kind]),
  );
}

// Turns the marker spans and mammoth's bare <mark> elements into the same
// markup the toolbar writes, so TipTap parses them back into Color marks and the
// public page renders them like any authored colour.
export function applyImportedColors(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");

  for (const kind of IMPORTED_COLOR_ORDER) {
    const { className, color } = TEXT_COLOR_IMPORTS[kind];
    paintTextColor(doc, className, color);
  }

  doc.body.querySelectorAll("mark").forEach((element) => {
    replaceWithTextColor(element, TEXT_PINK);
  });

  return doc.body.innerHTML;
}

function paintTextColor(doc: Document, className: string, color: string): void {
  doc.body.querySelectorAll(`span.${className}`).forEach((element) => {
    element.classList.remove(className);
    if (element.classList.length === 0) {
      element.removeAttribute("class");
    }
    element.setAttribute("style", `color: ${color}`);
  });
}

function replaceWithTextColor(element: Element, color: string): void {
  const span = element.ownerDocument.createElement("span");
  span.setAttribute("style", `color: ${color}`);
  while (element.firstChild) {
    span.appendChild(element.firstChild);
  }
  element.replaceWith(span);
}
