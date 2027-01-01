# Moonshine design — Stage 2: three art directions

Stage 1 answers (Niko, 2026-12-28): hand-bound notebook world · rich layered
texture · gentle living-moonlight motion · deep royal night purples ·
hand-lettered display type · fine engraved line icons · background varies
subtly by section.

Open the HTML files in a browser to see the animation samples move
(still screenshots below are frames). Everything is original SVG artwork
drawn for Moonshine (see `generate.py`); fonts are Google Fonts under the
SIL Open Font License 1.1. No stock photos, icon packs or paid assets.

## A — Almanac of the Moonbound Notebook (`direction-a.html` / `.png`)
Hand-bound farmer's almanac: ruled parchment, moon-phase strip on every
page, pressed fern margins, wax-seal initials.
- Type: Caveat (display) + Lora (body) + IBM Plex Mono (labels/numbers)
- Palette: Night Ink #241040, Deep Plum #3D1A63, Royal Violet #5B2A86,
  Moonlit Grape #7B4BA8, Heather #A67CC4, Pale Lilac #D9C6EC,
  Parchment #F5EBD9, Aged Kraft #E7D3B0
- **Proposed extra colour (needs approval):** Warm Ink Brown #2B2118 for body text.

## B — The Binder's Night Desk (`direction-b.html` / `.png`)
The notebook on a craftsman's bench at night: dark leather, cream thread
stitching, engraved tool silhouettes, lamplight as flat shapes.
- Type: Patrick Hand (display) + PT Serif (body) + Special Elite (stamps/labels)
- Palette: Midnight Plum #2E1745, Leather Violet #3B1D5C, Oxblood Violet #571F6E,
  Royal Orchid #732C96, Bright Orchid #9C59C4, Faded Lilac #C4A3DE
- **Proposed extra colours (need approval):** Lamplight Cream #F1DFC0,
  Stitch Thread Gold #D8B25C (stitching only), Walnut Support #3A2430.

## C — Pressed Moon Garden (`direction-c.html` / `.png`)
Botanical notebook of pressed purple flowers by moonlight: pale lilac
pages, deep-violet sprigs, ribbon bookmark, S+M wax seal. Lightest of the three.
- Type: Shadows Into Light (display) + Source Serif 4 (body)
- Palette: Garden Ink #33155C, Deep Garden Plum #55247E, Violet #7738A8,
  Lavender Field #9D6BC9, Soft Lilac #B99BD9, Pale Lilac #DCCBF3,
  Mist Page #EFE7FA, Pressed Cream #FBF3E4, Stem Violet-Grey #6C5B7E
  (all inside the purple family; no extra colours proposed)

## Notes for the choice
- The icon drawings are the same engraved-line family in all three samples
  (recoloured per direction); in Stage 3 the chosen direction gets its own
  refined set for all sections/types/states at full and small sizes.
- Motion in the HTML: drifting specks, breathing moon pulse, swaying
  ribbon — transform/opacity only. The app version will add the full
  moment list (opening, ticking, adding, dragging, milestones, reminders,
  shared-free-time match, idle, empty states) with a reduce-motion calm mode.
- Backgrounds vary by section in the full design (moon-phase strip +
  margin motif per section); the samples show the Today treatment.
- Fonts will be self-hosted (OFL) at handover — no CDN dependency in the app.

Next: Niko picks A, B, C, or a mix (say which parts from which).
