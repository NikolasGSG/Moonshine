import type { CSSProperties } from "react";

/* Pressed Moon Garden icon family (Stage 3, docs/design/stage3/icons).
   Inline SVG so icons follow the theme colour via currentColor. */
const PATHS: Record<string, string> = {
  "add": '<circle cx=\"24\" cy=\"24\" r=\"16\" stroke-dasharray=\"3 3\"/><path d=\"M24 16 V32 M16 24 H32 M30 12 q5 -3 6 2 q-3 3 -6 2\"/>',
  "calendar": '<rect x=\"10\" y=\"12\" width=\"28\" height=\"28\" rx=\"3\"/><path d=\"M10 22 H38 M18 8 V16 M30 8 V16\"/><circle cx=\"18\" cy=\"29\" r=\"1.6\" fill=\"currentColor\"/><circle cx=\"24\" cy=\"29\" r=\"1.6\" fill=\"currentColor\"/><path d=\"M33 27 a3.4 3.4 0 1 0 4 4 a4.2 4.2 0 1 1 -4 -4z\"/>',
  "life": '<path d=\"M24 37 C12 29 10 20 16 15 q5 -4 8 1 q3 -5 8 -1 q6 5 -1 13 C28 31 24 37 24 37z\"/><path d=\"M14 17 q-4 -6 2 -7 M34 17 q4 -6 -2 -7\"/>',
  "priority-high": '<path d=\"M10 32 l14 -12 14 12 M10 22 l14 -12 14 12\"/>',
  "priority-low": '<path d=\"M10 22 l14 12 14 -12\" transform=\"translate(0 -4)\"/>',
  "priority-medium": '<path d=\"M10 27 l14 -12 14 12\"/>',
  "projects": '<path d=\"M10 12 q7 -3 14 1 v26 q-7 -4 -14 -1 z M38 12 q-7 -3 -14 1 v26 q7 -4 14 -1 z\"/><path d=\"M24 13 V39 M19 21 l3 -3 3 3\"/>',
  "school": '<path d=\"M12 14 q6 -2 12 1 v22 q-6 -3 -12 -1 z M36 14 q-6 -2 -12 1 v22 q6 -3 12 -1 z\"/><path d=\"M24 15 V37 M19 24 h5 M19 29 h5\"/>',
  "settings": '<circle cx=\"24\" cy=\"24\" r=\"5\"/><path d=\"M24 8 q3 5 0 8 M24 40 q-3 -5 0 -8 M8 24 q5 -3 8 0 M40 24 q-5 3 -8 0 M13 13 q5 1 6 5 M35 35 q-5 -1 -6 -5 M35 13 q-1 5 -5 6 M13 35 q1 -5 5 -6\"/>',
  "state-blocked": '<rect x=\"13\" y=\"10\" width=\"22\" height=\"28\" rx=\"2\"/><path d=\"M19 10 v28 M29 10 v28 M13 24 h22\"/>',
  "state-busy": '<path d=\"M14 12 h20 v24 H14z\"/><path d=\"M14 20 h20 M14 28 h20 M21 12 v24 M29 12 v24\"/>',
  "state-done": '<circle cx=\"24\" cy=\"24\" r=\"15\"/><path d=\"M16 25 l6 6 11-13\"/>',
  "state-overdue": '<circle cx=\"24\" cy=\"25\" r=\"13\"/><path d=\"M24 17 v8 M18 33 q6 4 12 0 M17 12 l-3-4 M31 12 l3-4\"/>',
  "state-private": '<path d=\"M10 24 q14 -14 28 0 q-14 14 -28 0z\"/><circle cx=\"24\" cy=\"24\" r=\"5\"/><path d=\"M14 36 l20 -24\"/>',
  "state-recurring": '<path d=\"M12 24 a12 12 0 0 1 20 -8 M36 24 a12 12 0 0 1 -20 8\"/><path d=\"M33 8 v7 h-7 M15 40 v-7 h7\"/>',
  "state-shared": '<circle cx=\"19\" cy=\"24\" r=\"10\"/><circle cx=\"30\" cy=\"24\" r=\"10\"/>',
  "state-star": '<path d=\"M24 8 l4.5 10 11 1.2 -8.2 7.4 2.2 10.8 -9.5-5.4 -9.5 5.4 2.2-10.8 -8.2-7.4 11-1.2z\"/>',
  "tasks": '<circle cx=\"17\" cy=\"17\" r=\"6\"/><path d=\"M14 17 l2 2 4-4 M28 14 H40 M28 21 H36\"/><circle cx=\"17\" cy=\"32\" r=\"6\"/><path d=\"M28 29 H40 M28 36 H34\"/>',
  "today": '<path d=\"M10 22 L24 10 L38 22 M14 20 V38 H34 V20 M21 30 a4 4 0 1 0 5-5 a5 5 0 1 1 -5 5z\"/>',
  "together": '<path d=\"M20 10 a13 13 0 1 0 10 22 a10 10 0 1 1 -10 -22z\"/><path d=\"M31 15 a8 8 0 1 0 6 15 a6.5 6.5 0 1 1 -6 -15z\"/>',
  "type-assignment": '<path d=\"M15 8 h14 l6 6 v26 H15z\"/><path d=\"M29 8 v7 h6 M20 20 h9 M20 26 h9 M20 32 h6\"/>',
  "type-bill": '<rect x=\"10\" y=\"14\" width=\"28\" height=\"22\" rx=\"3\"/><path d=\"M10 20 l14 10 14-10\"/><circle cx=\"24\" cy=\"36\" r=\"0\"/>',
  "type-checklist": '<path d=\"M14 10 v28 M14 16 h20 M14 24 h20 M14 32 h13\"/><path d=\"M10 13 l1.6 1.6 L15 11 M10 21 l1.6 1.6 L15 19 M10 29 l1.6 1.6 L15 27\"/>',
  "type-deadline": '<circle cx=\"24\" cy=\"26\" r=\"14\"/><path d=\"M24 18 v8 l6 4 M18 8 h12 M24 8 v4\"/>',
  "type-event": '<path d=\"M24 8 a12 12 0 1 0 9 20 a9.5 9.5 0 1 1 -9 -20z\"/><path d=\"M34 12 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2 -3 -3 -1.2 3 -1.2z\"/>',
  "type-exam": '<rect x=\"10\" y=\"12\" width=\"28\" height=\"26\" rx=\"3\"/><path d=\"M17 12 v26 M17 18 h14 M17 24 h10\"/><path d=\"M31 30 l1 2.4 2.6.4 -1.9 1.8.5 2.6 -2.2-1.2 -2.2 1.2.5-2.6 -1.9-1.8 2.6-.4z\"/>',
  "type-habit": '<path d=\"M14 36 C14 22 22 12 36 10 C36 26 28 36 14 36z\"/><path d=\"M14 36 C20 28 26 20 33 14\"/>',
  "type-important-date": '<rect x=\"13\" y=\"15\" width=\"22\" height=\"24\" rx=\"2\"/><path d=\"M13 24 h22 M24 15 v24 M19 15 q-5 0 -5 4 q0 4 5 5 M29 15 q5 0 5 4 q0 4 -5 5\"/>',
  "type-meeting-note": '<circle cx=\"18\" cy=\"18\" r=\"5\"/><path d=\"M10 34 q2 -8 8 -8 q6 0 8 8 M30 30 q6 -2 8 4\"/><path d=\"M29 12 q5 1 5 6 q0 4 -4 5 M32 26 h6 M32 31 h4\"/>',
  "type-milestone": '<path d=\"M10 40 C18 32 22 26 24 16\"/><path d=\"M24 16 q10 -4 14 2 q-4 6 -14 6z\"/><circle cx=\"33\" cy=\"9\" r=\"2.4\"/>',
  "type-note": '<path d=\"M13 8 h17 l7 7 v25 H13z\"/><path d=\"M30 8 v8 h7 M18 22 h12 M18 28 h12 M18 34 h7\"/>',
  "type-task": '<circle cx=\"24\" cy=\"24\" r=\"14\"/><path d=\"M17 24 l5 5 9-11\"/>',
  "type-trip": '<circle cx=\"24\" cy=\"24\" r=\"15\"/><path d=\"M24 13 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z\"/>',
};

export default function Icon({ name, size = 24, sm = false, style }: { name: string; size?: number; sm?: boolean; style?: CSSProperties }) {
  const inner = PATHS[name] ?? PATHS['today'];
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={sm ? 3.4 : 1.9} strokeLinecap="round" strokeLinejoin="round" style={style} dangerouslySetInnerHTML={{ __html: inner }} />
  );
}
