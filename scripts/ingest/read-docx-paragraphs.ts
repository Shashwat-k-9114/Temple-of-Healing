import JSZip from "jszip";
import { DOMParser } from "@xmldom/xmldom";
import { readFileSync } from "node:fs";

const W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

export interface DocxParagraph {
  index: number;
  styleName: string | null;
  isListItem: boolean;
  text: string;
  boldText: string;
}

function firstChildNS(el: Element, ns: string, local: string): Element | null {
  for (let i = 0; i < el.childNodes.length; i++) {
    const node = el.childNodes.item(i);
    if (node.nodeType === 1) {
      const child = node as unknown as Element;
      if (child.localName === local && child.namespaceURI === ns) return child;
    }
  }
  return null;
}

function childrenNS(el: Element, ns: string, local: string): Element[] {
  const out: Element[] = [];
  for (let i = 0; i < el.childNodes.length; i++) {
    const node = el.childNodes.item(i);
    if (node.nodeType === 1) {
      const child = node as unknown as Element;
      if (child.localName === local && child.namespaceURI === ns) out.push(child);
    }
  }
  return out;
}

function isBoldRun(run: Element): boolean {
  const rPr = firstChildNS(run, W_NS, "rPr");
  if (!rPr) return false;
  const b = firstChildNS(rPr, W_NS, "b");
  if (!b) return false;
  const val = b.getAttributeNS(W_NS, "val");
  return val !== "false" && val !== "0";
}

function runText(run: Element): string {
  let text = "";
  const ts = childrenNS(run, W_NS, "t");
  for (const t of ts) text += t.textContent ?? "";
  const tabs = childrenNS(run, W_NS, "tab");
  if (tabs.length) text += "\t".repeat(tabs.length);
  return text;
}

export async function readDocxParagraphs(filePath: string): Promise<DocxParagraph[]> {
  const buffer = readFileSync(filePath);
  const zip = await JSZip.loadAsync(buffer);

  const stylesXml = await zip.file("word/styles.xml")?.async("string");
  const documentXml = await zip.file("word/document.xml")?.async("string");
  if (!stylesXml || !documentXml) {
    throw new Error("Malformed .docx: missing word/styles.xml or word/document.xml");
  }

  const parser = new DOMParser({
    onError: (level, msg) => {
      if (level === "fatalError") throw new Error(String(msg));
    },
  });

  const stylesDoc = parser.parseFromString(stylesXml, "text/xml");
  const styleNames = new Map<string, string>();
  const styleEls = stylesDoc.getElementsByTagNameNS(W_NS, "style");
  for (let i = 0; i < styleEls.length; i++) {
    const styleEl = styleEls.item(i) as unknown as Element;
    const styleId = styleEl.getAttributeNS(W_NS, "styleId");
    const nameEl = firstChildNS(styleEl, W_NS, "name");
    const name = nameEl?.getAttributeNS(W_NS, "val") ?? null;
    if (styleId && name) styleNames.set(styleId, name);
  }

  const docDoc = parser.parseFromString(documentXml, "text/xml");
  const paragraphEls = docDoc.getElementsByTagNameNS(W_NS, "p");

  const paragraphs: DocxParagraph[] = [];
  for (let i = 0; i < paragraphEls.length; i++) {
    const p = paragraphEls.item(i) as unknown as Element;
    const pPr = firstChildNS(p, W_NS, "pPr");
    let styleName: string | null = null;
    let isListItem = false;
    if (pPr) {
      const pStyle = firstChildNS(pPr, W_NS, "pStyle");
      const styleId = pStyle?.getAttributeNS(W_NS, "val") ?? null;
      styleName = styleId ? (styleNames.get(styleId) ?? styleId) : null;
      const numPr = firstChildNS(pPr, W_NS, "numPr");
      isListItem = numPr !== null;
    }

    const runs = childrenNS(p, W_NS, "r");
    let text = "";
    let boldText = "";
    for (const run of runs) {
      const t = runText(run);
      text += t;
      if (isBoldRun(run)) boldText += t;
    }

    paragraphs.push({ index: i + 1, styleName, isListItem, text, boldText });
  }

  return paragraphs;
}
