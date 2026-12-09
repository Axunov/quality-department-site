export const documentAccept = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";
export const documentMaxBytes = 10 * 1024 * 1024;

export const documentKinds = ["diploma", "recognition", "title_proof", "recommendation"] as const;

export async function detectEvidenceFile(file: Pick<File, "size" | "slice">) {
  if (!file.size || file.size > documentMaxBytes) return;
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if ([37, 80, 68, 70, 45].every((byte, i) => bytes[i] === byte)) return { extension: "pdf", mime: "application/pdf" };
  if ([255, 216, 255].every((byte, i) => bytes[i] === byte)) return { extension: "jpg", mime: "image/jpeg" };
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => bytes[i] === byte)) return { extension: "png", mime: "image/png" };
}

export function criterionReference(id: string, group: string) {
  const [point, clause] = group.split("-");
  if (!clause) return point;
  const letter = clause.replace("1", "¹");
  return clause === "z" ? `${point}(${letter}).${id.at(-1)}` : `${point}(${letter})`;
}
