import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import test from "node:test";
const read=(p)=>readFile(new URL("../"+p,import.meta.url),"utf8");
test("private portal routes disable shared caches and indexing",async()=>{
  const c=await read("next.config.ts");
  for(const path of ["faculty-ranking/teacher","faculty-ranking/manage","supplement-portal","api/student","api/admin"]) assert.ok(c.includes(path));
  assert.match(c,/private, no-store/);
  assert.match(c,/Netlify-CDN-Cache-Control/);
  assert.match(c,/script-src-attr 'none'/);
  assert.match(c,/frame-ancestors 'none'/);
});
test("unsafe API requests are checked and admin data is gated on the server",async()=>{
  const proxy=await read("src/proxy.ts"),admin=await read("src/lib/adminSecurity.ts");
  assert.match(proxy,/forbidden_origin/);assert.match(proxy,/sec-fetch-site/);
  assert.match(admin,/auth.getUser/);assert.match(admin,/currentLevel !== "aal2"/);
  assert.match(admin,/sec-fetch-site/);
  for(const p of ["page.tsx","news/page.tsx","news/[slug]/edit/page.tsx","employees/[id]/edit/page.tsx"]) assert.match(await read("src/app/[locale]/admin/"+p),/await requireAdminMfa\(\)/);
});
test("legacy media and RPC privileges are least-privilege",async()=>{
  const sql=await read("supabase/SECURITY_HARDENING_20261223.sql");
  assert.match(sql,/revoke insert, update, delete, truncate/);
  assert.match(sql,/drop policy if exists "Allow public upload employee photos"/);
  assert.match(sql,/employee media admin mfa update/);
  assert.match(sql,/revoke execute on function public\.begin_teacher_survey_by_student_id/);
});
