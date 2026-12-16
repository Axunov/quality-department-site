import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("faculty ranking public entry does not mount the staff workspace", async () => {
  const [home, hub, ranking, footer] = await Promise.all([
    read("src/app/[locale]/page.tsx"),
    read("src/components/home/ServiceHub.tsx"),
    read("src/app/[locale]/faculty-ranking/page.tsx"),
    read("src/components/layout/Footer.tsx"),
  ]);
  assert.match(home, /<ServiceHub/);
  assert.match(hub, /href="\/faculty-ranking"/);
  assert.match(ranking, /<PublicRanking/);
  assert.doesNotMatch(ranking, /RankingWorkspace|StaffSignIn/);
  assert.match(footer, /href="\/faculty-ranking\/manage"/);
});

test("ranking management validates the Supabase user and ranking role on the server", async () => {
  const page = await read("src/app/[locale]/faculty-ranking/manage/page.tsx");
  assert.match(page, /auth\.getUser\(\)/);
  assert.match(page, /if\(!user\) redirect\(/);
  assert.match(page, /rpc\("faculty_ranking"/);
  assert.match(page, /role==="admin"\|\|data\?\.role==="editor"/);
  assert.match(page, /allowed \? <RankingWorkspace/);
});
