/* Conflict detection (feature 15) incl. travel buffers (48). Pure logic. */

export interface TimedBlock {
  itemId: string;
  title: string;
  start: number; // ms epoch (incl. start - travel_before applied by caller via effective below)
  end: number;
  travelBeforeMin?: number;
  travelAfterMin?: number;
  assignee?: string;
}

export interface Conflict { a: TimedBlock; b: TimedBlock }

function effStart(b: TimedBlock): number { return b.start - (b.travelBeforeMin ?? 0) * 60000; }
function effEnd(b: TimedBlock): number { return b.end + (b.travelAfterMin ?? 0) * 60000; }

/** Overlapping effective blocks for the same assignee (both = everyone). */
export function findConflicts(blocks: TimedBlock[]): Conflict[] {
  const out: Conflict[] = [];
  const sorted = [...blocks].sort((x, y) => effStart(x) - effStart(y));
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const a = sorted[i];
      const b = sorted[j];
      if (effStart(b) >= effEnd(a)) break;
      const samePerson =
        !a.assignee || !b.assignee || a.assignee === "both" || b.assignee === "both" || a.assignee === b.assignee;
      if (samePerson && effStart(b) < effEnd(a) && effStart(a) < effEnd(b)) out.push({ a, b });
    }
  }
  return out;
}

export function conflictingIds(blocks: TimedBlock[]): Set<string> {
  const ids = new Set<string>();
  for (const c of findConflicts(blocks)) { ids.add(c.a.itemId); ids.add(c.b.itemId); }
  return ids;
}
