import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/i18n.ts", import.meta.url), "utf8");
const [enPart, ptPart] = src.split("const pt: Dict = {");
assert.ok(ptPart, "pt dictionary not found in src/i18n.ts");

const keys = (part) => [...part.matchAll(/"([a-z0-9_.]+)":/g)].map((m) => m[1]).filter((k) => k.includes("."));

test("en and pt-PT dictionaries have exactly the same keys", () => {
  const en = new Set(keys(enPart));
  const pt = new Set(keys(ptPart));
  assert.deepEqual([...en].sort(), [...pt].sort());
});

test("no empty translations", () => {
  for (const m of src.matchAll(/"([a-z0-9_.]+)":\s*"([^"]*)"/g)) {
    assert.ok(m[2].trim().length > 0, `empty translation for ${m[1]}`);
  }
});
