# Moonshine motion guide (Pressed Moon Garden)

Motion is gentle living moonlight: paper settles, ink stamps, a ribbon
sways, dust motes drift. Nothing blocks or delays an action; every
animation is interruptible and uses `transform`/`opacity` only.

## Tokens
- Durations: instant 120ms · fast 220ms · medium 380ms · slow 700ms · ambient drift 9000ms (loop, alternate).
- Easings: settle `cubic-bezier(0.22,1,0.36,1)` (pages, panels) · stamp
  `cubic-bezier(0.34,1.45,0.64,1)` (seal/tick overshoot, small) · tide
  `cubic-bezier(0.45,0,0.55,1)` (ambient loops).
- Layers move in material terms: paper (page/panel), ink (strokes/checks),
  thread/ribbon (sway), light (moon pulse — flat shapes, never glow/blur).
- Pause all ambient animation when the window is hidden
  (`document.hidden` visibilitychange) and on small phone screens (lighter
  effects version: static grain, no drifting specks).
- `prefers-reduced-motion`: replace everything with a 120ms opacity
  crossfade. No drift, sway, rotation or parallax.

## Moments
| Moment | Motion |
|---|---|
| App opening | Page settles from 8px below (settle 380ms); moon strip phases fade in left→right; pressed sprig corners fade in. UI usable immediately. |
| Between sections | Old page slides 10px toward the binding + fades (fast), new page settles in; the section motif in the margin crossfades to the new section's motif. Content never waits for animation. |
| Ticking a task | Ink circle fills (stamp easing 220ms), check draws itself (stroke-dashoffset 260ms), three tiny petals drift up and settle (380ms). Unticking reverses without petals. |
| Adding an item | The new row slips in like a paper slip (settle 380ms) with a brief wax-tint underline; form fields keep focus (no focus stealing). |
| Dragging task → calendar | Drag ghost lifts −2° (tide 220ms) with soft offset shadow (flat print shadow, no blur glow); valid day cells gain an ink-ring (settle); drop stamps the item into the slot; invalid drop springs back. |
| Progress / milestone complete | Progress bar fills like ink along a ruled line (slow 700ms); milestone seal stamps (stamp easing) and the wax seal rotates −4°; a few pressed petals settle. |
| Reminder arriving | Ribbon bookmark drops from the top edge of the inbox (settle 380ms) and sways twice; inbox badge count ticks once. No sound, no blocking toast. |
| Shared free-time match | The two moons (sunshine/moonshine motifs) slide together until they overlap; a stitched line draws between them (stroke 700ms). |
| Idle background | Dust motes drift (9s alternate), moon strip breathes (opacity 6s), ribbon sways (5s). Pauses when hidden / phone-lite / reduced motion. |
| Empty state | A pressed sprig slowly "grows" (stroke draw 700ms settle) beside the explanation text. |

## Implementation notes (Tauri/WebKit + A10)
- CSS transitions/keyframes on transform+opacity only; SVG stroke-dashoffset
  for ink draws. No blur filters, no backdrop-filter, no animated gradients.
- SVG grain is a static 160×160 tile at low opacity (desktop); phone build
  drops it (flat Mist background + sprite motifs) to keep the A10 smooth.
- All ambient loops stop via a single `data-motion="calm"` attribute on the
  root (set from `prefers-reduced-motion` media query or in-app setting).
