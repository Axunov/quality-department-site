import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
test("faculty evaluation navigation only has registration, lecturer and administrator", async () => {
  const portal = await read("src/lib/supplements/portal.ts");
  const shell = await read("src/components/portals/shell/SupplementShell.tsx");
  const home = await read("src/app/[locale]/supplement-portal/page.tsx");
  assert.match(portal, /portalAreas = \["registration", "teacher", "administration"\]/);
  assert.doesNotMatch(shell, /faculty-ranking|portalRoute\("(commission|council|accounting)"\)/);
  assert.match(home, /portalRoute\("administration"\)/);
});
test("score calculator has no salary supplement calculation; database blocks retired role operations", async () => {
  const score = await read("src/components/portals/supplements/LiveScoreCalculator.tsx");
  const sql = await read("supabase/FACULTY_EVALUATION_TWO_ROLES.sql");
  assert.match(score, /totalFacultyScore/);
  assert.doesNotMatch(score, /degreeCap|allowance|supplementCriteria|forecast/);
  assert.match(sql, /op in \('staff_enroll','staff_cancel','claim','assign','release_review','book'\)/);
  assert.match(sql, /actor.role not in \('teacher','admin'\)/);
  assert.match(sql, /scope not in \('teacher','admin'\)/);
  assert.match(sql, /p.role = 'admin' and not writing/);
  assert.match(sql, /least\(110,sum_points\+defense\+award\)/);
});
