// Shared plumbing for the .docx rewrites done before mammoth converts a Word
// file (word-align-import, word-color-import, word-numbering-import).

export const W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
export const XML_NS = "http://www.w3.org/XML/1998/namespace";
export const DOCUMENT_PATH = "word/document.xml";
export const STYLES_PATH = "word/styles.xml";

/** The parsed document, or null when the XML is malformed. */
export function parseXml(xml: string): Document | null {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  return doc.getElementsByTagName("parsererror").length > 0 ? null : doc;
}

export function serializeXml(doc: Document): string {
  return new XMLSerializer().serializeToString(doc);
}

/**
 * Appends a character style to styles.xml for each entry whose id is not
 * already declared. Returns the input unchanged when it cannot be parsed.
 */
export function declareCharacterStyles(
  xml: string,
  styles: readonly { styleId: string; name: string }[],
): string {
  const doc = parseXml(xml);
  const root = doc?.documentElement;
  if (!doc || !root) {
    return xml;
  }

  const existing = new Set(
    Array.from(doc.getElementsByTagName("w:style")).map((style) =>
      style.getAttribute("w:styleId"),
    ),
  );

  for (const { styleId, name } of styles) {
    if (existing.has(styleId)) {
      continue;
    }
    const style = doc.createElementNS(W_NS, "w:style");
    style.setAttributeNS(W_NS, "w:type", "character");
    style.setAttributeNS(W_NS, "w:styleId", styleId);
    const nameElement = doc.createElementNS(W_NS, "w:name");
    nameElement.setAttributeNS(W_NS, "w:val", name);
    style.appendChild(nameElement);
    root.appendChild(style);
  }

  return serializeXml(doc);
}
