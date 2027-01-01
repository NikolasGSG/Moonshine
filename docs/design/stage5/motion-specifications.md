# Motion specifications (Stage 5 handover)

Canonical tokens: `tokens.json` → `motion`. Behaviour prose:
`../stage3/motion-guide.md`. Running implementation: `../stage4/style.css`
+ `../stage4/app.js` (search for the class names below).

| Moment | Spec | Prototype implementation | App notes |
|---|---|---|---|
| App opening | Page settles 8px up, settle 380ms; moon strip fades in; UI interactive immediately | `.screen.active` pagesettle | Run once on mount; skip if reduced-motion |
| Section change | 10px slide toward binding + fade, fast 220ms; new page settles; margin motif swaps | `.screen.active` re-trigger | Key the screen container by section in React |
| Tick task | Circle stamps (stamp easing 220–280ms), check ink-draws 260ms, 3 petals drift 700ms | `.tick.on .checkpath` dashoffset + `.petal` | SVG path with pathLength=20 technique; petals are 3 spans |
| Add item | Row slip-in 380ms settle, wax seal stamps beside it | `.slipin`, `.sealstamp` | Keep focus in form; announce via live region |
| Drag → calendar | Ghost lifts −2° (tide 220ms); valid cells ink-ring; drop stamps; occupied cell hatches conflict | `.cell.dragover`, `.cell.conflict` repeating-linear-gradient hatch (flat pattern, not a colour gradient) | HTML5 DnD desktop; touch fallback = tap task → tap day |
| Progress/milestone | Ink bar fills 700ms settle; seal stamps −4° | `.bar > div` width transition, `#milestoneStamp` | Transition width only on completion events |
| Reminder arrives | Ribbon drops 380ms settle, sways twice; badge ticks once | `.ribbon-drop` on inbox panel | No sound/toast blocking |
| Shared free-time match | Twin moons slide together 700ms; stitched line draws (dashoffset 700ms tide) | `#moonA/#moonB/#stitchPath` | Colours from tokens; line uses primary |
| Idle background | Specks drift 9s alternate; moon breathes 6s; ribbon sways 5s | `.ambient .speck`, `.moonpulse`, `.ribbon-anim` | Pause on `document.hidden`; disabled <760px and reduced-motion |
| Empty state | Sprig stroke-draws 700ms settle | (spec only in prototype copy) | SVG pathLength draw-once |

Rules: transform/opacity only · interruptible · never block input ·
`prefers-reduced-motion` → 120ms opacity crossfade only · phone-lite
(<760px): no specks/grain animation, static motifs.
