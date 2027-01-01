import { test } from "node:test";
import assert from "node:assert/strict";
import { findConflicts } from "../src/lib/conflicts.ts";

const T = (h) => new Date(`2026-12-28T${String(h).padStart(2, "0")}:00:00`).getTime();

test("overlapping blocks conflict, back-to-back do not", () => {
  const a = { itemId: "a", title: "A", start: T(9), end: T(10) };
  const b = { itemId: "b", title: "B", start: T(9).valueOf ? T(9) + 30 * 60000 : 0, end: T(11) };
  const c = { itemId: "c", title: "C", start: T(11), end: T(12) };
  const conflicts = findConflicts([a, b, c]);
  assert.deepEqual(conflicts.map((x) => [x.a.itemId, x.b.itemId]), [["a", "b"]]);
});

test("travel buffer creates a conflict that plain times would miss", () => {
  const a = { itemId: "a", title: "A", start: T(9), end: T(10), travelAfterMin: 30 };
  const b = { itemId: "b", title: "B", start: T(10) + 15 * 60000, end: T(11) };
  assert.equal(findConflicts([a, b]).length, 1);
  const a2 = { ...a, travelAfterMin: 0 };
  assert.equal(findConflicts([a2, b]).length, 0);
});

test("different assignees do not conflict; both conflicts with everyone", () => {
  const a = { itemId: "a", title: "A", start: T(9), end: T(10), assignee: "sunshine" };
  const b = { itemId: "b", title: "B", start: T(9), end: T(10), assignee: "moonshine" };
  const c = { itemId: "c", title: "C", start: T(9), end: T(10), assignee: "both" };
  assert.equal(findConflicts([a, b]).length, 0);
  assert.equal(findConflicts([a, b, c]).length, 2);
});
