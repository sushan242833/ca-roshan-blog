import JSZip from "jszip";
import {
  DOCUMENT_PATH,
  STYLES_PATH,
  W_NS,
  XML_NS,
  declareCharacterStyles,
  parseXml,
  serializeXml,
} from "@/lib/word-docx-xml";

const MARKER_TEXT = "​";

export type ImportedAlignment = "center" | "right" | "justify";

const JC_TO_ALIGNMENT: Record<string, ImportedAlignment> = {
  center: "center",
  right: "right",
  end: "right",
  both: "justify",
  distribute: "justify",
};

const ALIGNMENT_ORDER: ImportedAlignment[] = ["center", "right", "justify"];

const ALIGNMENT_IMPORTS: Record<
  ImportedAlignment,
  { styleId: string; className: string; alignClass: string }
> = {
  center: {
    styleId: "SiteAlignCenter",
    className: "word-align-center",
    alignClass: "text-align-center",
  },
  right: {
    styleId: "SiteAlignRight",
    className: "word-align-right",
    alignClass: "text-align-right",
  },
  justify: {
    styleId: "SiteAlignJustify",
    className: "word-align-justify",
    alignClass: "text-align-justify",
  },
};

export const WORD_ALIGN_STYLE_MAP = ALIGNMENT_ORDER.map((alignment) => {
  const { styleId, className } = ALIGNMENT_IMPORTS[alignment];
  return `r.${styleId} => span.${className}`;
});

function directChild(parent: Element, tag: string): Element | null {
  for (const child of Array.from(parent.children)) {
    if (child.tagName === tag) {
      return child;
    }
  }
  return null;
}

function alignmentOfParagraph(paragraph: Element): ImportedAlignment | null {
  const props = directChild(paragraph, "w:pPr");
  const jc = props ? directChild(props, "w:jc") : null;
  const value = jc?.getAttribute("w:val");
  return value ? (JC_TO_ALIGNMENT[value] ?? null) : null;
}

function patchAlignedParagraphs(xml: string): {
  xml: string;
  changed: boolean;
} {
  const doc = parseXml(xml);
  if (!doc) {
    return { xml, changed: false };
  }

  let changed = false;
  for (const paragraph of Array.from(doc.getElementsByTagName("w:p"))) {
    const alignment = alignmentOfParagraph(paragraph);
    if (!alignment) {
      continue;
    }

    const run = doc.createElementNS(W_NS, "w:r");
    const runProps = doc.createElementNS(W_NS, "w:rPr");
    const runStyle = doc.createElementNS(W_NS, "w:rStyle");
    runStyle.setAttributeNS(
      W_NS,
      "w:val",
      ALIGNMENT_IMPORTS[alignment].styleId,
    );
    runProps.appendChild(runStyle);
    run.appendChild(runProps);

    const text = doc.createElementNS(W_NS, "w:t");
    text.setAttributeNS(XML_NS, "xml:space", "preserve");
    text.appendChild(doc.createTextNode(MARKER_TEXT));
    run.appendChild(text);

    // w:pPr must stay the first child of w:p, so the marker goes right after it.
    const props = directChild(paragraph, "w:pPr");
    if (props) {
      paragraph.insertBefore(run, props.nextSibling);
    } else {
      paragraph.insertBefore(run, paragraph.firstChild);
    }
    changed = true;
  }

  return { xml: serializeXml(doc), changed };
}

// Declaring the styles keeps mammoth from reporting them as unrecognised. The
// name is set to the style id so the map above matches whichever of the two
// mammoth resolves.
function declareAlignStyles(xml: string): string {
  return declareCharacterStyles(
    xml,
    ALIGNMENT_ORDER.map((alignment) => {
      const { styleId } = ALIGNMENT_IMPORTS[alignment];
      return { styleId, name: styleId };
    }),
  );
}

/**
 * Returns a .docx whose centred/right/justified paragraphs carry a marker run.
 * On any problem the original buffer comes back, so a document that cannot be
 * rewritten still imports — just left-aligned throughout.
 */
export async function tagAlignedParagraphs(
  docx: ArrayBuffer,
): Promise<ArrayBuffer> {
  try {
    const zip = await JSZip.loadAsync(docx);
    const documentEntry = zip.file(DOCUMENT_PATH);
    if (!documentEntry) {
      return docx;
    }

    const patched = patchAlignedParagraphs(await documentEntry.async("string"));
    if (!patched.changed) {
      return docx;
    }
    zip.file(DOCUMENT_PATH, patched.xml);

    const stylesEntry = zip.file(STYLES_PATH);
    if (stylesEntry) {
      zip.file(
        STYLES_PATH,
        declareAlignStyles(await stylesEntry.async("string")),
      );
    }

    return await zip.generateAsync({ type: "arraybuffer" });
  } catch {
    return docx;
  }
}

const MARKER_SELECTOR = ALIGNMENT_ORDER.map(
  (alignment) => `span.${ALIGNMENT_IMPORTS[alignment].className}`,
).join(", ");

// The editor's TextAlign extension carries alignment on paragraphs and headings
// only, so the class has to land on one of those to survive a round trip
// through the editor — not on the <li> or <td> around it.
const BLOCK_SELECTOR = "p, h1, h2, h3, h4, h5, h6";
const CONTAINER_SELECTOR = "li, td, th, blockquote";

function alignmentOfMarker(marker: Element): ImportedAlignment | null {
  for (const alignment of ALIGNMENT_ORDER) {
    if (marker.classList.contains(ALIGNMENT_IMPORTS[alignment].className)) {
      return alignment;
    }
  }
  return null;
}

// Mammoth writes a single-paragraph list item as `<li>text</li>`, with no
// paragraph to hang the alignment on. Wrap the item's inline content in one,
// stopping at a nested list so a sub-list is never pulled inside a <p>.
function wrapInlineContent(doc: Document, container: Element): Element {
  const paragraph = doc.createElement("p");
  for (const node of Array.from(container.childNodes)) {
    if (
      node.nodeType === 1 &&
      ["UL", "OL"].includes((node as Element).tagName)
    ) {
      break;
    }
    paragraph.appendChild(node);
  }
  container.insertBefore(paragraph, container.firstChild);
  return paragraph;
}

/**
 * Moves the alignment recorded by the marker spans onto the block that holds
 * them, then removes the spans. Runs on mammoth's HTML output.
 */
export function applyImportedAlignment(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");

  for (const marker of Array.from(doc.body.querySelectorAll(MARKER_SELECTOR))) {
    const alignment = alignmentOfMarker(marker);
    // Resolve the target before detaching the marker — afterwards it has no
    // ancestors to search.
    const block =
      marker.closest(BLOCK_SELECTOR) ?? marker.closest(CONTAINER_SELECTOR);
    marker.remove();

    if (!alignment || !block) {
      continue;
    }

    const target = block.matches(BLOCK_SELECTOR)
      ? block
      : wrapInlineContent(doc, block);
    target.classList.add(ALIGNMENT_IMPORTS[alignment].alignClass);
  }

  return doc.body.innerHTML;
}
