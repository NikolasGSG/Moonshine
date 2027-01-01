/* Grade maths (features 19 + 21). Pure logic, grades are 0–20. */

export interface GradeInput { score: number; weightPercent: number }

export function weightedAverage(grades: GradeInput[]): number | null {
  const valid = grades.filter((g) => Number.isFinite(g.score) && g.score >= 0 && g.score <= 20 && g.weightPercent > 0);
  const totalWeight = valid.reduce((s, g) => s + g.weightPercent, 0);
  if (!valid.length || totalWeight === 0) return null;
  return valid.reduce((s, g) => s + g.score * g.weightPercent, 0) / totalWeight;
}

export interface PassNeed {
  alreadyEarnedPoints: number; // score*weight summed /100 scale
  doneWeight: number;
  remainingWeight: number;
  neededAverageOnRemaining: number | null; // null when nothing remains
  verdict: "already_passed" | "impossible" | "on_track" | "needs_work" | "complete_pass" | "complete_fail";
}

/** What average is needed on the remaining weight to reach passMark overall.
 *  `totalWeight` is the subject's full component weight (default 100);
 *  the UI must state this assumption when components may not sum to it. */
export function whatDoINeed(grades: GradeInput[], passMark: number, totalWeight = 100): PassNeed {
  const doneWeight = grades.reduce((s, g) => s + Math.max(0, g.weightPercent), 0);
  const sum = grades.reduce((s, g) => s + g.score * g.weightPercent, 0);
  const earned = totalWeight > 0 ? sum / totalWeight : 0;
  const remainingWeight = Math.max(0, totalWeight - doneWeight);
  if (remainingWeight === 0) {
    return {
      alreadyEarnedPoints: earned, doneWeight, remainingWeight, neededAverageOnRemaining: null,
      verdict: earned >= passMark ? "complete_pass" : "complete_fail",
    };
  }
  // Average score (0-20 scale) required on the remaining items.
  const neededAverage = (passMark * totalWeight - sum) / remainingWeight;
  return {
    alreadyEarnedPoints: earned,
    doneWeight,
    remainingWeight,
    neededAverageOnRemaining: neededAverage,
    verdict: neededAverage <= 0 ? "already_passed" : neededAverage > 20 ? "impossible" : neededAverage >= 14 ? "needs_work" : "on_track",
  };
}

export interface StudySessionPlan { date: string; minutes: number }

/**
 * Spread `count` revision sessions evenly between tomorrow and the day
 * before the exam (inclusive). If there are fewer days than sessions,
 * later days get a second same-day session entry (still one per entry).
 */
export function planStudySessions(examIso: string, count: number, minutesEach: number, now = new Date()): StudySessionPlan[] {
  const exam = new Date(examIso);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const last = new Date(exam.getFullYear(), exam.getMonth(), exam.getDate() - 1);
  if (count <= 0 || last < start) {
    // Exam is tomorrow/today: single session today if still future day count <=0 handled by caller UI.
    return count > 0 ? [{ date: toKey(start), minutes: minutesEach }] : [];
  }
  const totalDays = Math.round((last.getTime() - start.getTime()) / 86400000) + 1;
  const out: StudySessionPlan[] = [];
  for (let i = 0; i < count; i++) {
    const idx = Math.min(totalDays - 1, Math.floor((i * totalDays) / count));
    const d = new Date(start); d.setDate(start.getDate() + idx);
    out.push({ date: toKey(d), minutes: minutesEach });
  }
  return out;
}

function toKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Consecutive done days ending today (or yesterday if today not yet done). */
export function currentStreak(doneKeys: Set<string>, todayKey: string): number {
  const parse = (k: string) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const cursor = parse(todayKey);
  if (!doneKeys.has(todayKey)) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (doneKeys.has(toKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
