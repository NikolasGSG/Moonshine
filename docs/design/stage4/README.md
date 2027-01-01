# Moonshine design — Stage 4: clickable animated prototypes

Open it: serve the repo root and open the page, e.g.
`python3 -m http.server 4176` then <http://localhost:4176/docs/design/stage4/index.html>
(or just open the HTML file — fonts/assets are relative local files).
Deep links: `?screen=calendar` · `?phone=1`.

## What is clickable
- **All 9 desktop sections** (Today, Add, Calendar, Tasks, Projects,
  School, Life, Together, Settings) via the engraved sidebar; page-settle
  transition per the motion guide.
- **Today:** dashboard cards — Edit layout → Hide/Wide per card, hidden
  cards return via their chip; ticking tasks/routines draws the ink check.
- **Add:** type chips, basics first, **Advanced options folded away**
  (space/folder/priority/tags/stage/repeat, privacy full/busy/private,
  assignee, notes); Add stamps the wax seal and slips the item into lists.
- **Calendar:** Week/Month/Agenda views; **drag tasks from the tray onto
  days** (drop stamps the event; dropping on an occupied day hatches a
  conflict warning).
- **Tasks:** List / Kanban / Timeline views; dependencies card.
- **Projects:** health, progress ink bar, next step, blockers; completing
  a milestone stamps the seal and fills progress.
- **Together:** “Find our overlap” slides the two moons together and
  stitches the line; invites accept/decline/propose; shared expenses.
- **Settings:** custom-theme colour pickers (live), menu order ↑/↓ +
  visibility (sidebar/mobilenav follow), reset layout.
- **Search** (top button): live filter over sample items → jumps to screen.
- **Reminder inbox:** ribbon-drop panel; clicking a reminder marks it read
  (badge count drops).
- **Menu-bar item:** fake macOS menu bar at top; the moon icon opens its
  popover (Today / Quick add / Calendar / mini window / Quit).
- **Mini window:** toggle from the menu-bar popover — condensed Today.
- **Phone:** Desktop/Phone switch (or `?phone=1`) — Today, Add, task
  ticking and inbox with bottom navigation; small-window width also gets
  the mobile bottom nav and phone-lite mode (no grain/specks).
- **Language EN/PT** toggle rewrites all interface text (PT strings are the
  longer ones — check Settings/Calendar for fit).

## Motion implemented (per motion-guide.md)
Page settle on section change · ink-draw tick + stamp overshoot · slip-in
on add · drag ghost + drop stamp + hatch conflict · milestone seal stamp ·
ribbon-drop inbox · twin-moon overlap + stitched line · ambient drifting
specks / breathing moon strip / sprigs, paused when the tab is hidden ·
`prefers-reduced-motion` collapses to 120ms crossfades.

## Assets & licences
Fonts: Stage 3 self-hosted OFL woff2 (`../stage3/fonts/`). Icons and
backgrounds: original Stage 3 SVG (`../stage3/icons`, `../stage3/background`).
Tokens: `../stage3/tokens.json`. No stock/paid assets anywhere.

## Known prototype simplifications (fixed at handover/app build)
- Icons are `<img>` files here; in the app they will be inline SVG so they
  follow theme colour exactly (dark mode here uses a brightness filter).
- Sample data is illustrative; the real app wires these screens to SQLite/
  IndexedDB (M1/M2 code) and Supabase sync.
- The Today margin motif in one card is a rough placeholder shape.
