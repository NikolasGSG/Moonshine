/* Recurrence expansion (M1 scope approved by Niko):
   daily / weekly (+ weekdays) / monthly / yearly, interval, optional end
   date or occurrence count. Times keep the base occurrence's local time.
   Semantics (AUDIT F-30, documented decisions):
   - monthly on day 31 SKIPS months without a 31st (no clamping to 30th);
   - weekly intervals anchor to the Sunday-week containing the base date;
   - yearly on Feb 29 skips non-leap years. */
import { dateKey } from "./util.ts";

export type Freq = "daily" | "weekly" | "monthly" | "yearly";

export interface RecurrenceRule {
  freq: Freq;
  interval: number;
  weekdays: number[]; // 0=Sunday .. 6=Saturday (JS getDay)
  until: string | null; // yyyy-mm-dd inclusive
  count: number | null;
}

export interface RecurrenceException {
  occurrence_date: string; // yyyy-mm-dd
  action: "skip" | "move";
  new_start_at: string | null;
}

function sameTimeOn(base: Date, day: Date): Date {
  const out = new Date(day.getFullYear(), day.getMonth(), day.getDate(), base.getHours(), base.getMinutes(), base.getSeconds(), base.getMilliseconds());
  return out;
}

function isCandidate(base: Date, rule: RecurrenceRule, day: Date): boolean {
  const interval = Math.max(1, rule.interval || 1);
  if (rule.freq === "daily") {
    const diff = Math.round((startOfDay(day).getTime() - startOfDay(base).getTime()) / 86400000);
    return diff >= 0 && diff % interval === 0;
  }
  if (rule.freq === "weekly") {
    const weekdays = rule.weekdays.length ? rule.weekdays : [base.getDay()];
    if (!weekdays.includes(day.getDay())) return false;
    const baseSunday = startOfDay(base);
    baseSunday.setDate(baseSunday.getDate() - base.getDay());
    const daySunday = startOfDay(day);
    daySunday.setDate(daySunday.getDate() - day.getDay());
    const weeks = Math.round((daySunday.getTime() - baseSunday.getTime()) / (7 * 86400000));
    return weeks >= 0 && weeks % interval === 0;
  }
  if (rule.freq === "monthly") {
    const months = (day.getFullYear() - base.getFullYear()) * 12 + (day.getMonth() - base.getMonth());
    return months >= 0 && months % interval === 0 && day.getDate() === base.getDate();
  }
  // yearly
  const years = day.getFullYear() - base.getFullYear();
  return years >= 0 && years % interval === 0 && day.getMonth() === base.getMonth() && day.getDate() === base.getDate();
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Expand occurrences of `baseIso` within [rangeStartIso, rangeEndIso].
 * Exceptions: skip removes that date; move replaces with new_start_at
 * (kept only if inside the range).
 */
export function expandOccurrences(
  baseIso: string,
  rule: RecurrenceRule,
  rangeStartIso: string,
  rangeEndIso: string,
  exceptions: RecurrenceException[] = [],
  max = 500,
): string[] {
  const base = new Date(baseIso);
  const rangeStart = new Date(rangeStartIso);
  const rangeEnd = new Date(rangeEndIso);
  if (Number.isNaN(base.getTime())) return [];

  const hardEnd = rule.until ? new Date(rule.until + "T23:59:59") : rangeEnd;
  const end = hardEnd < rangeEnd ? hardEnd : rangeEnd;

  const exc = new Map(exceptions.map((e) => [e.occurrence_date, e]));
  const out: string[] = [];
  let seen = 0;

  const cursor = startOfDay(base);
  // Safety bound: never iterate more than ~10 years of days.
  for (let i = 0; i < 3700 && cursor <= end; i++) {
    if (isCandidate(base, rule, cursor)) {
      seen++;
      if (rule.count != null && seen > rule.count) break;
      const occ = sameTimeOn(base, cursor);
      const key = dateKey(occ);
      const ex = exc.get(key);
      if (!ex) {
        if (occ >= startOfDay(rangeStart) && occ <= rangeEnd) out.push(occ.toISOString());
      } else if (ex.action === "move" && ex.new_start_at) {
        const moved = new Date(ex.new_start_at);
        if (moved >= rangeStart && moved <= rangeEnd) out.push(moved.toISOString());
      }
      if (out.length >= max) break;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return out.sort();
}
