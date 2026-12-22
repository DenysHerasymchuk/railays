// Run with: node --test src/lib/widgets.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_WIDGETS, parseWidgets } from "./widgets.ts";

test("nothing saved shows every widget", () => {
  assert.deepEqual(parseWidgets(null), DEFAULT_WIDGETS);
});

test("a saved choice keeps the sidebar order and drops unknown ids", () => {
  assert.deepEqual(parseWidgets('["hours","bogus","map"]'), ["map", "hours"]);
});

test("an empty list is a real choice: show nothing", () => {
  assert.deepEqual(parseWidgets("[]"), []);
});

test("broken data falls back to the default", () => {
  assert.deepEqual(parseWidgets("{nope"), DEFAULT_WIDGETS);
  assert.deepEqual(parseWidgets('"map"'), DEFAULT_WIDGETS);
});
