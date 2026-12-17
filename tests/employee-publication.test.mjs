import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("employee directory renders from live published data", () => {
  assert.match(read("src/app/[locale]/employees/page.tsx"), /dynamic = "force-dynamic"/);
  assert.match(read("src/services/employees.service.ts"), /\.eq\("published", true\)/);
  assert.match(read("src/components/editorial/EmployeeDirectory.tsx"), /subscribeEmployeeChanges\(\(\)=>router.refresh\(\)\)/);
});

test("employee administration uses authenticated clients and signals successful changes", () => {
  for (const file of ["EmployeesAdmin", "EmployeeEditForm"]) {
    const source = read("src/components/admin/" + file + ".tsx");
    assert.match(source, /@\/lib\/supabase\/client/);
    assert.match(source, /notifyEmployeesChanged\(\)/);
    assert.match(source, /\.select\("id"\)\s*\.single\(\)/);
  }
  assert.match(read("src/app/[locale]/admin/employees/[id]/edit/page.tsx"), /@\/lib\/supabase\/server/);
});

test("employee access restrictions preserve published reads and protect mutations", () => {
  const sql = read("supabase/EMPLOYEES_PUBLICATION_ACCESS.sql");
  assert.match(sql, /published is true/);
  for (const operation of ["select", "insert", "update", "delete"]) {
    assert.match(sql, new RegExp("as restrictive for " + operation));
  }
  assert.equal((sql.match(/= 'aal2'/g) || []).length, 5);
});
