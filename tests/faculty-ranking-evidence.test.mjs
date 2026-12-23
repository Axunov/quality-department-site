import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("rating evidence is private, links roster once, and preserves published results",()=>{
 const sql=read("supabase/FACULTY_RANKING_TEACHER_EVIDENCE.sql");
 assert.match(sql,/faculty-ranking-evidence','faculty-ranking-evidence',false/);
 assert.match(sql,/roster_id uuid unique/);
 assert.match(sql,/d.user_id=auth.uid\(\)/);
 assert.match(sql,/faculty_ranking_private.command\('scores'/);
 assert.match(sql,/dossiers_pending/);
 assert.match(sql,/revoke all on function public.faculty_ranking_evidence\(text,jsonb\) from public,anon/);
 assert.match(sql,/enable row level security/g);
 assert.doesNotMatch(sql,/drop table|truncate table/i);
});
test("teacher registration and administrator document review are integrated in independent ranking",()=>{
 const ui=read("src/app/[locale]/faculty-ranking/evidence-workspace.tsx");
 assert.match(ui,/functions\.invoke[\s\S]*?\("faculty-ranking-register"/);
 const register=read("supabase/functions/faculty-ranking-register/index.ts");
 assert.match(register,/auth\.admin\.createUser/);
 assert.match(register,/faculty_ranking_registration_gate/);
 assert.match(register,/faculty_ranking_registration_finish/);
 assert.match(ui,/reserve_file/);
 assert.match(ui,/review_file/);
 assert.match(ui,/action\("assess"/);
 assert.match(ui,/client.storage.from\(bucket\).download/);
 assert.match(read("src/app/[locale]/faculty-ranking/page.tsx"),/faculty-ranking\/teacher/);
 assert.match(read("src/app/[locale]/faculty-ranking/workspace.tsx"),/AdminEvidenceWorkspace/);
});
