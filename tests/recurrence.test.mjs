import { test } from "node:test";
import assert from "node:assert/strict";
import { expandOccurrences } from "../src/lib/recurrence.ts";
import { slugify } from "../src/lib/util.ts";

const dates = (list) => list.map((d) => d.slice(0, 10));

test("daily every 2 days with count", () => {
  const out = expandOccurrences(
    "2026-12-28T09:00:00",
    { freq: "daily", interval: 2, weekdays: [], until: null, count: 3 },
    "2026-12-01T00:00:00",
    "2027-01-31T00:00:00",
  );
  assert.deepEqual(dates(out), ["2026-12-28", "2026-12-30", "2027-01-01"]);
});

test("weekly on Mon/Wed", () => {
  // 2026-12-28 is a Monday.
  const out = expandOccurrences(
    "2026-12-28T10:00:00",
    { freq: "weekly", interval: 1, weekdays: [1, 3], until: "2027-01-06", count: null },
    "2026-12-01T00:00:00",
    "2027-01-31T00:00:00",
  );
  assert.deepEqual(dates(out), ["2026-12-28", "2026-12-30", "2027-01-04", "2027-01-06"]);
});

test("monthly same day, skipping in range window", () => {
  const out = expandOccurrences(
    "2026-12-15T18:00:00",
    { freq: "monthly", interval: 1, weekdays: [], until: null, count: null },
    "2027-01-01T00:00:00",
    "2027-03-31T00:00:00",
  );
  assert.deepEqual(dates(out), ["2027-01-15", "2027-02-15", "2027-03-15"]);
});

test("monthly on the 31st skips short months (documented semantics)", () => {
  const out = expandOccurrences(
    "2026-01-31T09:00:00",
    { freq: "monthly", interval: 1, weekdays: [], until: null, count: 4 },
    "2026-01-01T00:00:00",
    "2026-12-31T00:00:00",
  );
  assert.deepEqual(dates(out), ["2026-01-31", "2026-03-31", "2026-05-31", "2026-07-31"]);
});

test("biweekly Mondays anchor to the base week", () => {
  const out = expandOccurrences(
    "2026-12-28T10:00:00",
    { freq: "weekly", interval: 2, weekdays: [1], until: "2027-01-25", count: null },
    "2026-12-01T00:00:00",
    "2027-02-28T00:00:00",
  );
  assert.deepEqual(dates(out), ["2026-12-28", "2027-01-11", "2027-01-25"]);
});

test("exceptions: skip and move", () => {
  const out = expandOccurrences(
    "2026-12-28T09:00:00",
    { freq: "daily", interval: 1, weekdays: [], until: "2026-12-30", count: null },
    "2026-12-01T00:00:00",
    "2027-01-31T00:00:00",
    [
      { occurrence_date: "2026-12-29", action: "skip", new_start_at: null },
      { occurrence_date: "2026-12-30", action: "move", new_start_at: "2026-12-31T15:00:00" },
    ],
  );
  assert.deepEqual(dates(out), ["2026-12-28", "2026-12-31"]);
});

test("slugify strips accents and spaces", () => {
  assert.equal(slugify("Reunião Semanal!"), "reuniao_semanal");
  assert.equal(slugify("  "), "item");
});
