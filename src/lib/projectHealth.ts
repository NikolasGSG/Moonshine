/* Project health (feature 72) + progress (7/62/63). Pure logic. */

export type Health = "on_track" | "at_risk" | "late";

export interface MilestoneLike {
  id: string;
  title: string;
  due_at: string | null;
  stage_id: string | null;
  updated_at?: string;
}

export interface HealthInput {
  milestones: MilestoneLike[];
  doneStageIds: Set<string>;
  unresolvedBlockers: number;
  waitingOn: number;
  hasNextStep: boolean;
  projectUpdatedAt: string;
  now?: Date;
  stallDays?: number;
}

export interface HealthResult {
  health: Health;
  reasons: string[];
  progressRatio: number;
  doneCount: number;
  totalCount: number;
  stalled: boolean;
  stallDays: number;
}

export function computeHealth(input: HealthInput): HealthResult {
  const now = input.now ?? new Date();
  const stallDays = input.stallDays ?? 7;
  const done = input.milestones.filter((m) => m.stage_id != null && input.doneStageIds.has(m.stage_id));
  const overdue = input.milestones.filter(
    (m) => m.due_at && new Date(m.due_at) < now && !(m.stage_id && input.doneStageIds.has(m.stage_id)),
  );
  const lastTouch = new Date(input.projectUpdatedAt).getTime();
  const daysSince = Number.isFinite(lastTouch) ? Math.floor((now.getTime() - lastTouch) / 86400000) : 0;
  const stalled = daysSince > stallDays;
  const reasons: string[] = [];
  if (overdue.length) reasons.push(`overdue:${overdue.map((m) => m.title).join(",")}`);
  if (input.unresolvedBlockers > 0) reasons.push(`blockers:${input.unresolvedBlockers}`);
  if (input.waitingOn > 0) reasons.push(`waiting:${input.waitingOn}`);
  if (!input.hasNextStep) reasons.push("no_next_step");
  if (stalled) reasons.push(`stalled:${daysSince}d`);

  const health: Health = overdue.length
    ? "late"
    : input.unresolvedBlockers > 0 || stalled || !input.hasNextStep
      ? "at_risk"
      : "on_track";

  return {
    health,
    reasons,
    progressRatio: input.milestones.length ? done.length / input.milestones.length : 0,
    doneCount: done.length,
    totalCount: input.milestones.length,
    stalled,
    stallDays: daysSince,
  };
}
