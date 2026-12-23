import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WINTER_START, WINTER_END, isWinterSeason, nextWinterCheck } from "../src/lib/winter-season.mjs";

test("winter season ends at midnight in Tashkent on March 1 and does not repeat", () => {
  assert.equal(isWinterSeason(WINTER_START - 1), false);
  assert.equal(isWinterSeason(WINTER_START), true);
  assert.equal(isWinterSeason(Date.parse("2027-02-28T23:59:59.999+05:00")), true);
  assert.equal(WINTER_END, Date.parse("2027-02-28T19:00:00Z"));
  assert.equal(isWinterSeason(WINTER_END), false);
  assert.equal(isWinterSeason(Date.parse("2027-12-23T00:00:00+05:00")), false);
  assert.equal(nextWinterCheck(WINTER_END - 1), 1);
  assert.equal(nextWinterCheck(WINTER_END), null);
  assert.equal(nextWinterCheck(WINTER_START), 60000);
});

test("winter overlay is global, non-interactive, motion-aware and pausable", () => {
  const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
  const layout = read("src/app/[locale]/layout.tsx");
  const css = read("src/components/layout/WinterSnow.module.css");
  const component = read("src/components/layout/WinterSnow.tsx");
  assert.match(layout, /<WinterSnow locale=\{locale\}/);
  assert.match(css, /pointer-events: none/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /nth-child\(n\+15\)/);
  assert.match(component, /visibilitychange/);
  assert.match(component, /aria-pressed/);
  assert.match(component, /localStorage\.setItem/);
});
