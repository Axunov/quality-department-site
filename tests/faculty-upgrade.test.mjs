import { test } from "node:test";
import assert from "node:assert/strict";
import { documentReturnNote, parseDocumentReturn } from "../src/lib/supplements/document-return.ts";
import { hasDoi, normalizeDoi, normalizeIssn, validDoi, validIssn } from "../src/lib/supplements/publications.ts";

test("DOI normalization, duplicate matching and ISSN checksum", () => {
  const doi=normalizeDoi(" https://doi.org/10.1000/ABC-1 ");
  assert.equal(doi,"10.1000/abc-1");
  assert.ok(validDoi(doi));
  assert.ok(!validDoi("10.1/x"));
  assert.ok(hasDoi(["Citation: https://doi.org/10.1000/ABC-1."],doi));
  assert.ok(!hasDoi(["https://doi.org/10.1000/abc-12"],doi));
  assert.ok(validIssn(normalizeIssn("2049-3630")));
  assert.ok(validIssn(normalizeIssn("2434-561X")));
  assert.ok(!validIssn(normalizeIssn("2049-3631")));
});

test("document return keeps its criterion and stable file token while legacy notes remain readable", () => {
  assert.deepEqual(parseDocumentReturn(documentReturnNote("1.2:file-uuid.pdf","Replace the scan")),{
    criterion:"1.2",file:"file-uuid.pdf",comment:"Replace the scan",
  });
  assert.deepEqual(parseDocumentReturn("A plain existing comment"),{criterion:"",file:"",comment:"A plain existing comment"});
});
