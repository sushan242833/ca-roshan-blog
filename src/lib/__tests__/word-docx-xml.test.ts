import { describe, expect, it } from "vitest";
import { W_NS, declareCharacterStyles, parseXml, serializeXml } from "@/lib/word-docx-xml";

const STYLES = `<w:styles xmlns:w="${W_NS}"><w:style w:type="paragraph" w:styleId="Normal"/></w:styles>`;

function styleIds(xml: string): (string | null)[] {
  return Array.from(parseXml(xml)!.getElementsByTagName("w:style")).map((s) =>
    s.getAttribute("w:styleId"),
  );
}

describe("parseXml / serializeXml", () => {
  it("round-trips well-formed XML", () => {
    const doc = parseXml(STYLES);
    expect(doc).not.toBeNull();
    expect(parseXml(serializeXml(doc!))?.documentElement.localName).toBe("styles");
  });

  it("returns null for malformed XML", () => {
    expect(parseXml("<w:styles><unclosed></w:styles>")).toBeNull();
  });
});

describe("declareCharacterStyles", () => {
  it("appends a character style with its display name", () => {
    const xml = declareCharacterStyles(STYLES, [{ styleId: "SiteRed", name: "Site Red" }]);
    const added = Array.from(parseXml(xml)!.getElementsByTagName("w:style")).find(
      (s) => s.getAttribute("w:styleId") === "SiteRed",
    )!;
    expect(added.getAttribute("w:type")).toBe("character");
    expect(added.getElementsByTagName("w:name")[0].getAttribute("w:val")).toBe("Site Red");
  });

  it("skips styles that are already declared, keeping order", () => {
    const once = declareCharacterStyles(STYLES, [{ styleId: "A", name: "A" }]);
    const twice = declareCharacterStyles(once, [
      { styleId: "A", name: "A" },
      { styleId: "B", name: "B" },
    ]);
    expect(styleIds(twice)).toEqual(["Normal", "A", "B"]);
  });

  it("returns unparseable input unchanged", () => {
    expect(declareCharacterStyles("not xml <", [{ styleId: "A", name: "A" }])).toBe("not xml <");
  });
});
