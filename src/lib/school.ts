import { getStore, getPreference, uuid, nowIso } from "./db";
import { createItem, listItems, type ItemRow } from "./items";
import { listItemTypes } from "./org";
import { planStudySessions } from "./grades";

export interface GradeRow { id: string; item_id: string; score: number; weight_percent: number; pass_mark_snapshot: number | null }

export async function listGrades(): Promise<GradeRow[]> {
  const store = await getStore();
  return (await store.list("grade_results")).filter((r) => !r.deleted_at) as unknown as GradeRow[];
}

export async function setGrade(itemId: string, score: number, weightPercent: number): Promise<void> {
  if (score < 0 || score > 20) throw new Error("grade_out_of_range");
  const store = await getStore();
  const pass = await getPreference<number>("pass_mark").catch(() => null);
  const existing = (await store.list("grade_results")).find((r) => String(r.item_id) === itemId && !r.deleted_at);
  const now = nowIso();
  if (existing) {
    await store.put("grade_results", { ...existing, score, weight_percent: weightPercent, pass_mark_snapshot: pass, updated_at: now });
  } else {
    await store.put("grade_results", {
      id: uuid(), item_id: itemId, score, weight_percent: weightPercent,
      pass_mark_snapshot: pass, created_at: now, updated_at: now, deleted_at: null,
    });
  }
}

export async function deleteGrade(itemId: string): Promise<void> {
  const store = await getStore();
  const existing = (await store.list("grade_results")).find((r) => String(r.item_id) === itemId && !r.deleted_at);
  if (!existing) return;
  await store.put("grade_results", { ...existing, deleted_at: nowIso(), updated_at: nowIso() });
}

/* Attendance (20) */
export type AttendanceStatus = "present" | "absent" | "late" | "excused";

export async function markAttendance(itemId: string, date: string, status: AttendanceStatus, userId = "sunshine"): Promise<void> {
  const store = await getStore();
  const existing = (await store.list("attendance_records")).find(
    (r) => String(r.item_id) === itemId && String(r.user_id) === userId && String(r.date) === date && !r.deleted_at,
  );
  const now = nowIso();
  if (existing) {
    await store.put("attendance_records", { ...existing, status, updated_at: now });
  } else {
    await store.put("attendance_records", {
      id: uuid(), item_id: itemId, user_id: userId, date, status, note: "",
      created_at: now, updated_at: now, deleted_at: null,
    });
  }
}

export async function attendanceSummary(itemId: string, userId = "sunshine"): Promise<Record<AttendanceStatus, number>> {
  const store = await getStore();
  const counts: Record<AttendanceStatus, number> = { present: 0, absent: 0, late: 0, excused: 0 };
  for (const r of await store.list("attendance_records")) {
    if (String(r.item_id) === itemId && String(r.user_id) === userId && !r.deleted_at) {
      const s = String(r.status) as AttendanceStatus;
      if (s in counts) counts[s]++;
    }
  }
  return counts;
}

/* Study planner (21): creates study_session items linked to the exam. */
export async function createStudyPlan(examItemId: string, count: number, minutesEach: number): Promise<string[]> {
  const all = await listItems();
  const exam = all.find((i) => i.id === examItemId);
  if (!exam) throw new Error("exam_not_found");
  const dueIso = exam.due_at ?? exam.start_at;
  if (!dueIso) throw new Error("exam_no_date");
  const types = await listItemTypes();
  const type = types.find((t) => t.key === "study_session") ?? types.find((t) => t.key === "note");
  if (!type) throw new Error("study_type_missing");
  const plan = planStudySessions(dueIso, count, minutesEach);
  const ids: string[] = [];
  for (const s of plan) {
    ids.push(await createItem({
      type_id: type.id,
      title: `${exam.title} — revision`,
      parent_item_id: exam.id,
      start_at: `${s.date}T19:00:00`,
      estimate_minutes: s.minutes,
      assignee: exam.assignee,
    }));
  }
  return ids;
}

export async function listStudySessions(): Promise<ItemRow[]> {
  return (await listItems()).filter((i) => i.type_key === "study_session");
}
