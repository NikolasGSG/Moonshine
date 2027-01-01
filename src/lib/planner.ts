/* Planning help (M8): fixed rules, no AI. Pure functions over plain data.
   Rules: never overlap fixed events; respect dependencies and travel
   buffers; order by deadline then priority; apply only after approval
   (the UI holds placements as proposals until confirmed). */

export interface PlanTask {
  id: string; title: string; minutes: number;
  deadline: number | null; priorityRank: number; energy: number | null;
  dependsOnIds: string[]; travelBeforeMin: number; travelAfterMin: number;
}
export interface FixedBlock { start: number; end: number }
export interface Placement { itemId: string; start: number; end: number }
export interface Slot { start: number; end: number }

const DAY = 86400000;

function dayWindowStart(ts: number, hour: number): number {
  const d = new Date(ts); d.setHours(hour, 0, 0, 0); return d.getTime();
}

/** Free intervals: each day's [dayStartHour, dayEndHour] window minus fixed blocks. */
export function freeSlots(fixed: FixedBlock[], from: number, to: number, dayStartHour = 8, dayEndHour = 22): Slot[] {
  const occupied = fixed
    .map((b) => ({ start: Math.max(b.start, from), end: Math.min(b.end, to) }))
    .filter((b) => b.end > b.start)
    .sort((a, b) => a.start - b.start);
  const slots: Slot[] = [];
  let day = dayWindowStart(from, dayStartHour);
  if (day + dayEndHour * 3600000 < from) day = dayWindowStart(from + DAY, dayStartHour);
  while (day < to) {
    const winStart = Math.max(day, from);
    const winEnd = Math.min(day + (dayEndHour - dayStartHour) * 3600000, to);
    let cursor = winStart;
    for (const b of occupied) {
      if (b.end <= cursor || b.start >= winEnd) continue;
      if (b.start > cursor) slots.push({ start: cursor, end: Math.min(b.start, winEnd) });
      cursor = Math.max(cursor, Math.min(b.end, winEnd));
      if (cursor >= winEnd) break;
    }
    if (cursor < winEnd) slots.push({ start: cursor, end: winEnd });
    day += DAY;
  }
  return slots.filter((s) => s.end > s.start);
}

function topoOrder(tasks: PlanTask[]): PlanTask[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const done = new Set<string>();
  const out: PlanTask[] = [];
  const ready = () => tasks
    .filter((t) => !done.has(t.id) && t.dependsOnIds.every((d) => !byId.has(d) || done.has(d)))
    .sort((a, b) => {
      const da = a.deadline ?? Number.MAX_SAFE_INTEGER;
      const db = b.deadline ?? Number.MAX_SAFE_INTEGER;
      if (da !== db) return da - db;
      if (a.priorityRank !== b.priorityRank) return a.priorityRank - b.priorityRank;
      return b.minutes - a.minutes;
    });
  while (out.length < tasks.length) {
    const next = ready();
    if (!next.length) break; // cycle: append the rest deterministically
    const t = next[0];
    out.push(t); done.add(t.id);
  }
  for (const t of tasks) if (!done.has(t.id)) out.push(t);
  return out;
}

export interface FitResult { placements: Placement[]; unscheduled: string[] }

export function fitTasks(
  tasks: PlanTask[], fixed: FixedBlock[], horizonStart: number, horizonEnd: number,
): FitResult {
  const occupied: FixedBlock[] = [...fixed.map((b) => ({ start: b.start, end: b.end }))];
  const placed = new Map<string, Placement>();
  const placements: Placement[] = [];
  const unscheduled: string[] = [];

  for (const task of topoOrder(tasks)) {
    const before = (task.travelBeforeMin ?? 0) * 60000;
    const after = (task.travelAfterMin ?? 0) * 60000;
    const need = task.minutes * 60000 + before + after;
    let depReadyAt = horizonStart;
    for (const depId of task.dependsOnIds) {
      const dep = placed.get(depId);
      const depTask = tasks.find((t) => t.id === depId);
      if (dep && depTask) depReadyAt = Math.max(depReadyAt, dep.end + (depTask.travelAfterMin ?? 0) * 60000);
    }
    const slots = freeSlots(occupied, Math.max(horizonStart, depReadyAt), horizonEnd);
    let placedTask: Placement | null = null;
    for (const slot of slots) {
      if (slot.end - slot.start >= need) {
        const start = slot.start + before;
        const end = start + task.minutes * 60000;
        // Hard deadline bound (F-07): never place finishing after the deadline.
        if (task.deadline != null && end > task.deadline) break;
        placedTask = { itemId: task.id, start, end };
        break;
      }
    }
    if (placedTask) {
      placements.push(placedTask);
      placed.set(task.id, placedTask);
      occupied.push({ start: placedTask.start - before, end: placedTask.end + after });
    } else {
      unscheduled.push(task.id);
    }
  }
  return { placements: placements.sort((a, b) => a.start - b.start), unscheduled };
}

export function willWeMakeIt(totalMinutes: number, freeMinutes: number): { ok: boolean; deficitMinutes: number } {
  return { ok: totalMinutes <= freeMinutes, deficitMinutes: Math.max(0, totalMinutes - freeMinutes) };
}

/** Learned pace: average actual/estimate ratio, clamped to [0.5, 2]. */
export function paceFactor(pairs: { estimate: number; actual: number }[]): number {
  const valid = pairs.filter((p) => p.estimate > 0 && p.actual > 0);
  if (!valid.length) return 1;
  const ratio = valid.reduce((s, p) => s + p.actual / p.estimate, 0) / valid.length;
  return Math.min(2, Math.max(0.5, ratio));
}

export function whatIfFits(candidateMinutes: number, candidateDeadline: number | null, fixed: FixedBlock[], now: number, horizonEnd: number): boolean {
  const end = candidateDeadline ?? horizonEnd;
  const task: PlanTask = {
    id: "__whatif__", title: "what-if", minutes: candidateMinutes,
    deadline: candidateDeadline, priorityRank: 1, energy: null, dependsOnIds: [],
    travelBeforeMin: 0, travelAfterMin: 0,
  };
  return fitTasks([task], fixed, now, Math.min(end, horizonEnd)).placements.length > 0;
}

export interface DayLoad { date: string; sunshine: number; moonshine: number }

/** Minutes per day per user over the next `days` days (both-user blocks count for both). */
export function workloadByDay(blocks: { start: number; end: number; user: string }[], days: number, now: number): DayLoad[] {
  const out: DayLoad[] = [];
  const first = new Date(now); first.setHours(0, 0, 0, 0);
  for (let i = 0; i < days; i++) {
    const dayStart = first.getTime() + i * DAY;
    const dayEnd = dayStart + DAY;
    let sunshine = 0; let moonshine = 0;
    for (const b of blocks) {
      const overlap = Math.max(0, Math.min(b.end, dayEnd) - Math.max(b.start, dayStart));
      if (!overlap) continue;
      if (b.user === "sunshine" || b.user === "both") sunshine += overlap / 60000;
      if (b.user === "moonshine" || b.user === "both") moonshine += overlap / 60000;
    }
    const d = new Date(dayStart);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    out.push({ date: key, sunshine: Math.round(sunshine), moonshine: Math.round(moonshine) });
  }
  return out;
}

/** "What can I do now?" ranking: overdue/deadline first, then priority; estimate must fit the free slot. */
export function whatCanIDoNow(tasks: PlanTask[], freeMinutes: number, energy: number, now: number): PlanTask[] {
  return tasks
    .filter((t) => t.minutes <= freeMinutes && (t.energy == null || t.energy <= energy))
    .sort((a, b) => {
      const da = a.deadline ?? Number.MAX_SAFE_INTEGER;
      const db = b.deadline ?? Number.MAX_SAFE_INTEGER;
      const overdueA = a.deadline != null && a.deadline < now ? 0 : 1;
      const overdueB = b.deadline != null && b.deadline < now ? 0 : 1;
      if (overdueA !== overdueB) return overdueA - overdueB;
      if (da !== db) return da - db;
      return a.priorityRank - b.priorityRank;
    });
}

export interface ChainItem { id: string; start: number; end: number }

/** Chain reaction (57): moving one item shifts dependents by the same delta, recursively. */
export function shiftDependents(
  items: ChainItem[], edges: { itemId: string; dependsOnId: string }[], movedId: string, newStart: number,
): Map<string, number> {
  const byId = new Map(items.map((i) => [i.id, i]));
  const moved = byId.get(movedId);
  const result = new Map<string, number>();
  if (!moved) return result;
  result.set(movedId, newStart);
  const queue = [movedId];
  while (queue.length) {
    const current = queue.shift()!;
    const curDelta = (result.get(current) ?? byId.get(current)!.start) - byId.get(current)!.start;
    for (const e of edges.filter((x) => x.dependsOnId === current)) {
      const dep = byId.get(e.itemId);
      if (!dep || result.has(e.itemId)) continue;
      result.set(e.itemId, dep.start + curDelta);
      queue.push(e.itemId);
    }
  }
  return result;
}
