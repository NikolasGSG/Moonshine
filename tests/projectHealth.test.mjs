import { test } from "node:test";
import assert from "node:assert/strict";
import { computeHealth } from "../src/lib/projectHealth.ts";

const now = new Date("2026-12-28T12:00:00");
const done = new Set(["done-stage"]);
const base = {
  milestones: [
    { id: "m1", title: "Draft", due_at: "2026-12-20T00:00:00", stage_id: "done-stage" },
    { id: "m2", title: "Launch", due_at: "2027-01-15T00:00:00", stage_id: null },
  ],
  doneStageIds: done,
  unresolvedBlockers: 0,
  waitingOn: 0,
  hasNextStep: true,
  projectUpdatedAt: "2026-12-27T12:00:00",
  now,
};

test("on track with progress ratio", () => {
  const r = computeHealth(base);
  assert.equal(r.health, "on_track");
  assert.equal(r.progressRatio, 0.5);
  assert.equal(r.doneCount, 1);
});

test("overdue milestone => late with reason", () => {
  const r = computeHealth({ ...base, milestones: [...base.milestones, { id: "m3", title: "Invoice", due_at: "2026-12-01T00:00:00", stage_id: null }] });
  assert.equal(r.health, "late");
  assert.ok(r.reasons.some((x) => x.startsWith("overdue:")));
});

test("blockers + stall + no next step => at risk with all reasons", () => {
  const r = computeHealth({ ...base, unresolvedBlockers: 2, waitingOn: 1, hasNextStep: false, projectUpdatedAt: "2026-12-01T12:00:00" });
  assert.equal(r.health, "at_risk");
  assert.equal(r.stalled, true);
  assert.ok(r.reasons.includes("blockers:2"));
  assert.ok(r.reasons.includes("waiting:1"));
  assert.ok(r.reasons.includes("no_next_step"));
  assert.ok(r.reasons.some((x) => x.startsWith("stalled:")));
});
