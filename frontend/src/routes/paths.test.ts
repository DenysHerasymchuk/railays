// Run with: node --test src/routes/paths.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { PATHS, SECTION_PATHS } from "./paths.ts";

test("every section has its own absolute path", () => {
  assert.equal(new Set(SECTION_PATHS).size, SECTION_PATHS.length);
  assert.ok(SECTION_PATHS.every((path) => path.startsWith("/")));
});

test("the app opens on the overview", () => {
  assert.equal(SECTION_PATHS[0], PATHS.overview);
});
