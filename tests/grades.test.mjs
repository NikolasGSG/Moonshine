import { test } from "node:test";
import assert from "node:assert/strict";
import { weightedAverage, whatDoINeed, planStudySessions, currentStreak } from "../src/lib/grades.ts";

test("weighted average matches hand calculation", () => {
  // 14*40 + 17*60 = 560 + 1020 = 1580 / 100 = 15.8
  assert.equal(weightedAverage([{ score: 14, weightPercent: 40 }, { score: 17, weightPercent: 60 }]), 15.8);
  assert.equal(weightedAverage([]), null);
});

test("what do I need: earned 5.6 of 10 needed with 60% remaining => 7.33 avg", () => {
  const r = whatDoINeed([{ score: 14, weightPercent: 40 }], 10);
  assert.equal(r.doneWeight, 40);
  assert.equal(r.remainingWeight, 60);
  assert.ok(Math.abs(r.neededAverageOnRemaining - 7.3333333333) < 1e-9);
  assert.equal(r.verdict, "on_track");
});

test("what do I need: impossible and already passed", () => {
  const imp = whatDoINeed([{ score: 2, weightPercent: 90 }], 10);
  assert.equal(imp.verdict, "impossible");
  const ok = whatDoINeed([{ score: 18, weightPercent: 80 }], 10);
  assert.equal(ok.verdict, "already_passed");
  const done = whatDoINeed([{ score: 9, weightPercent: 100 }], 10);
  assert.equal(done.verdict, "complete_fail");
  assert.equal(done.neededAverageOnRemaining, null);
});

test("whatDoINeed respects a non-100 total weight (F-10)", () => {
  // Components total 50 (half the subject): scored 16 on 25 weight.
  // Earned final points = 16*25/50 = 8; remaining 25 needs (10*50-400)/25 = 4.
  const r = whatDoINeed([{ score: 16, weightPercent: 25 }], 10, 50);
  assert.equal(r.remainingWeight, 25);
  assert.equal(r.neededAverageOnRemaining, 4);
});

test("study plan spreads sessions before the exam", () => {
  const plan = planStudySessions("2027-01-10T10:00:00", 3, 45, new Date("2026-12-28T12:00:00"));
  assert.equal(plan.length, 3);
  assert.deepEqual(plan.map((p) => p.date), ["2026-12-29", "2027-01-02", "2027-01-06"]);
  assert.ok(plan.every((p) => p.minutes === 45));
});

test("habit streak counts back from today/yesterday", () => {
  const done = new Set(["2026-12-26", "2026-12-27", "2026-12-28"]);
  assert.equal(currentStreak(done, "2026-12-28"), 3);
  assert.equal(currentStreak(new Set(["2026-12-26", "2026-12-27"]), "2026-12-28"), 2);
  assert.equal(currentStreak(new Set(["2026-12-20"]), "2026-12-28"), 0);
});
