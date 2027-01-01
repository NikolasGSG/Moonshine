import { test } from "node:test";
import assert from "node:assert/strict";
import { MemoryStore } from "../src/lib/store.ts";

test("MemoryStore put/get/list/remove incl. composite keys", async () => {
  const s = new MemoryStore();
  await s.put("items", { id: "a", title: "One" });
  await s.put("items", { id: "b", title: "Two" });
  await s.put("items", { id: "a", title: "One updated" }); // upsert
  assert.equal((await s.get("items", "a")).title, "One updated");
  assert.equal((await s.list("items")).length, 2);

  await s.put("item_tags", { item_id: "a", tag_id: "t1" });
  await s.put("item_tags", { item_id: "a", tag_id: "t2" });
  await s.put("item_tags", { item_id: "a", tag_id: "t1" });
  assert.equal((await s.list("item_tags")).length, 2);
  await s.remove("item_tags", ["a", "t1"]);
  assert.equal((await s.list("item_tags")).length, 1);

  await s.remove("items", "b");
  assert.equal((await s.list("items")).length, 1);
  await s.clear("items");
  assert.equal((await s.list("items")).length, 0);
});
