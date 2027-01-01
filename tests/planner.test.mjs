import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fitTasks, freeSlots, willWeMakeIt, paceFactor, whatIfFits,
  workloadByDay, whatCanIDoNow, shiftDependents,
} from "../src/lib/planner.ts";

const MON = new Date("2026-12-28T08:00:00").getTime(); // Monday 08:00
const H = 3600000;
const task = (id, minutes, extra = {}) => ({
  id, title: id, minutes, deadline: null, priorityRank: 2, energy: null,
  dependsOnIds: [], travelBeforeMin: 0, travelAfterMin: 0, ...extra,
});

test("fitTasks places into free slots around fixed events, never overlapping", () => {
  const fixed = [{ start: MON + 2 * H, end: MON + 3 * H }]; // 10:00-11:00 busy
  const r = fitTasks([task("a", 60), task("b", 60)], fixed, MON, MON + 14 * H);
  assert.equal(r.unscheduled.length, 0);
  const [a, b] = r.placements;
  assert.equal(a.start, MON);
  assert.equal(a.end, MON + H);
  assert.equal(b.start, MON + H);
  assert.equal(b.end, MON + 2 * H);
});

test("dependencies schedule after their prerequisites; buffers respected", () => {
  const r = fitTasks([
    task("child", 30, { dependsOnIds: ["parent"], travelBeforeMin: 15 }),
    task("parent", 60, { travelAfterMin: 15 }),
  ], [], MON, MON + 10 * H);
  assert.equal(r.placements.length, 2);
  const parent = r.placements.find((p) => p.itemId === "parent");
  const child = r.placements.find((p) => p.itemId === "child");
  assert.ok(child.start >= parent.end + 15 * 60000 + 15 * 60000);
});

test("deadline is a hard bound: never placed finishing after it (F-07)", () => {
  const r = fitTasks([task("late", 120, { deadline: MON + 60 * 60000 })], [{ start: MON, end: MON + 2 * H }], MON, MON + 10 * H);
  assert.deepEqual(r.unscheduled, ["late"]);
  const ok = fitTasks([task("ontime", 60, { deadline: MON + 2 * H })], [], MON, MON + 10 * H);
  assert.equal(ok.placements.length, 1);
  assert.ok(ok.placements[0].end <= MON + 2 * H);
});

test("unscheduled when no room before the horizon", () => {
  const r = fitTasks([task("big", 600)], [], MON, MON + 2 * H);
  assert.deepEqual(r.unscheduled, ["big"]);
});

test("freeSlots subtracts fixed blocks within day windows", () => {
  const slots = freeSlots([{ start: MON + H, end: MON + 2 * H }], MON, MON + 24 * H);
  assert.equal(slots[0].end - slots[0].start, H);
});

test("willWeMakeIt + paceFactor", () => {
  assert.deepEqual(willWeMakeIt(300, 240), { ok: false, deficitMinutes: 60 });
  assert.equal(paceFactor([{ estimate: 60, actual: 90 }, { estimate: 30, actual: 30 }]), 1.25);
  assert.equal(paceFactor([]), 1);
});

test("what-if checks a hypothetical commitment against fixed time", () => {
  const fixed = [{ start: MON, end: MON + 12 * H }];
  assert.equal(whatIfFits(60, MON + 14 * H, fixed, MON, MON + 14 * H), true);
  assert.equal(whatIfFits(600, MON + 13 * H, fixed, MON, MON + 14 * H), false);
});

test("workload heatmap sums per user per day", () => {
  const days = workloadByDay([
    { start: MON, end: MON + H, user: "sunshine" },
    { start: MON, end: MON + 30 * 60000, user: "both" },
  ], 2, MON);
  assert.equal(days[0].sunshine, 90);
  assert.equal(days[0].moonshine, 30);
  assert.equal(days[1].sunshine, 0);
});

test("whatCanIDoNow filters by free minutes and energy, overdue first", () => {
  const pool = [
    task("late", 30, { deadline: MON - H, priorityRank: 3 }),
    task("soon", 30, { deadline: MON + 2 * H, priorityRank: 1 }),
    task("toobig", 500, { priorityRank: 1 }),
    task("hard", 20, { energy: 5, priorityRank: 1 }),
  ];
  const picks = whatCanIDoNow(pool, 60, 2, MON);
  assert.deepEqual(picks.map((p) => p.id), ["late", "soon"]);
});

test("chain reaction shifts dependents by the same delta recursively", () => {
  const items = [
    { id: "a", start: MON, end: MON + H },
    { id: "b", start: MON + H, end: MON + 2 * H },
    { id: "c", start: MON + 2 * H, end: MON + 3 * H },
  ];
  const edges = [
    { itemId: "b", dependsOnId: "a" },
    { itemId: "c", dependsOnId: "b" },
  ];
  const shifted = shiftDependents(items, edges, "a", MON + 2 * H);
  assert.equal(shifted.get("a"), MON + 2 * H);
  assert.equal(shifted.get("b"), MON + 3 * H);
  assert.equal(shifted.get("c"), MON + 4 * H);
});
