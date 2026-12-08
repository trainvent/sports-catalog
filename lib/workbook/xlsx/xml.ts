import {
  DOMParser,
  XMLSerializer,
  type Document,
  type Element,
} from "@xmldom/xmldom";
export const NS = {
  sheet: "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
  office: "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
  rel: "http://schemas.openxmlformats.org/package/2006/relationships",
  content: "http://schemas.openxmlformats.org/package/2006/content-types",
  custom:
    "http://schemas.openxmlformats.org/officeDocument/2006/custom-properties",
  vt: "http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes",
};
export const escape = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
export const xml = (s: string): Document => {
  if (/<!DOCTYPE|<!ENTITY|\u0000/i.test(s))
    throw new Error("Unsupported XML declaration.");
  return new DOMParser({
    onError: () => {
      throw new Error("Invalid workbook XML.");
    },
  }).parseFromString(s, "application/xml");
};
export const elements = (
  doc: Document | Element,
  tag: string,
  ns = NS.sheet,
): Element[] => Array.from(doc.getElementsByTagNameNS(ns, tag));
export const serialize = (doc: Document) =>
  new XMLSerializer().serializeToString(doc);
export function add(
  parent: Element,
  tag: string,
  attrs: Record<string, string | number> = {},
  ns = NS.sheet,
): Element {
  const node = parent.ownerDocument!.createElementNS(ns, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  parent.appendChild(node);
  return node;
}
export function target(base: string, path: string): string {
  const parts = path.startsWith("/") ? [] : base.split("/").slice(0, -1);
  for (const p of path.split("/")) {
    if (p === "..") {
      if (!parts.length) throw new Error("Invalid package path.");
      parts.pop();
    } else if (p && p !== ".") parts.push(p);
  }
  return parts.join("/");
}
export const relPath = (path: string) =>
  target(path, `_rels/${path.split("/").at(-1)}.rels`);
