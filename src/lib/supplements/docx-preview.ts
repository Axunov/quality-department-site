const wordNamespace = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

export async function readDocxParagraphs(blob: Blob) {
  if (blob.size > 50 * 1024 * 1024) throw Error("document");
  const name = "word/document.xml";
  const { unzipSync, strFromU8 } = await import("fflate");
  const files = unzipSync(new Uint8Array(await blob.arrayBuffer()), {
    filter: entry => entry.name === name && entry.originalSize <= 2 * 1024 * 1024,
  });
  if (!files[name]) throw Error("document");
  const xml = strFromU8(files[name]);
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error("document");
  const parsed = new DOMParser().parseFromString(xml, "application/xml");
  if (parsed.documentElement.namespaceURI !== wordNamespace) throw Error("document");
  const paragraphs = Array.from(parsed.getElementsByTagNameNS(wordNamespace, "p"))
    .slice(0, 3000)
    .map(paragraph => Array.from(paragraph.getElementsByTagNameNS(wordNamespace, "t"))
      .map(node=>node.textContent ?? "").join(""))
    .filter(text=>text.trim());
  if (!paragraphs.length) throw Error("document");
  return paragraphs;
}
