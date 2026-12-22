// Run with: node --test src/lib/csv.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { toCsv } from "./csv.ts";

test("plain values stay plain", () => {
  assert.equal(toCsv(["a", "b"], [[1, "x"]]), "a,b\n1,x");
});

test("commas, quotes and line breaks are quoted", () => {
  assert.equal(toCsv(["name"], [["Liege, Guillemins"], ['say "hi"']]), 'name\n"Liege, Guillemins"\n"say ""hi"""');
});
