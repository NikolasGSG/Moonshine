# Moonshine design handover (Stage 5) — Pressed Moon Garden

Chosen direction: **C — Pressed Moon Garden** (Stage 2), system spec:
Stage 3 (`../stage3/`), approved prototypes: Stage 4 (`../stage4/`).

## Package contents
| File | Purpose |
|---|---|
| `tokens.json` | Colour (light/dark/custom rules), type, spacing, radius, motion tokens + measured contrast pairs |
| `design-tokens.css` | Ready-to-paste CSS variables + base font/background rules |
| `assets-manifest.tsv` | Every asset file with licence + intended use (88 rows) |
| `motion-specifications.md` | Moment-by-moment motion spec mapped to prototype classes and app notes |
| `integration-checklist.md` | Step-by-step apply-to-app checklist for the developer |

Canonical assets live in Stage 3 (not duplicated here):
fonts `../stage3/fonts/` (OFL licences included), icons
`../stage3/icons/` (33 × regular + small), backgrounds
`../stage3/background/` (sprigs, ribbon, wax seal, moon strip,
per-section motifs, paper grain).

## Rules of the design (do not break when customising)
- Purple family leads in light, dark and custom themes; no non-purple
  colours (status = purple depth + icon + label).
- No glassmorphism, no blurred/glowing gradients, no identical-card grids
  with soft shadows, no generic sidebar+stat-tiles, no emoji/stock icons.
- The design must survive user customisation (menu order/names/hidden
  sections, dashboard cards, per-element theme colours, item colours/
  icons): tokens, type, background layers and motifs stay; only role
  colours and layout change.
- Text contrast AA over every background (see measured pairs in tokens).
- EN + European PT everywhere; check longest strings (PT) in layouts.
- Motion respects reduce-motion and pauses when hidden; phone-lite mode
  under 760px (no grain animation/specks) for the Galaxy A10.

## Licence summary
Fonts: Shadows Into Light + Source Serif 4 — SIL Open Font License 1.1
(full texts in `../stage3/fonts/LICENSE-*.txt`), self-hosted, free with
no limits. All icons/backgrounds/seals/flowers: original artwork created
for Moonshine (Stage 2/3 generator scripts kept alongside). Paper grain:
SVG feTurbulence generated in code. No stock, no paid assets.

## Applying the design
Apply this design via `integration-checklist.md` as screens are touched.
