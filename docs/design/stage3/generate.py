#!/usr/bin/env python3
"""Stage 3 asset generator (Pressed Moon Garden).
Writes tokens.json, icons/*.svg, background/*.svg next to this file.
All artwork original SVG. Run: python3 docs/design/stage3/generate.py"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
INK = "#33155C"

# --- Icon paths (48x48 grid, stroke-based, round caps) ---
ICONS = {
    # sections
    "today": '<path d="M10 22 L24 10 L38 22 M14 20 V38 H34 V20 M21 30 a4 4 0 1 0 5-5 a5 5 0 1 1 -5 5z"/>',
    "add": '<circle cx="24" cy="24" r="16" stroke-dasharray="3 3"/><path d="M24 16 V32 M16 24 H32 M30 12 q5 -3 6 2 q-3 3 -6 2"/>',
    "calendar": '<rect x="10" y="12" width="28" height="28" rx="3"/><path d="M10 22 H38 M18 8 V16 M30 8 V16"/><circle cx="18" cy="29" r="1.6" fill="currentColor"/><circle cx="24" cy="29" r="1.6" fill="currentColor"/><path d="M33 27 a3.4 3.4 0 1 0 4 4 a4.2 4.2 0 1 1 -4 -4z"/>',
    "tasks": '<circle cx="17" cy="17" r="6"/><path d="M14 17 l2 2 4-4 M28 14 H40 M28 21 H36"/><circle cx="17" cy="32" r="6"/><path d="M28 29 H40 M28 36 H34"/>',
    "projects": '<path d="M10 12 q7 -3 14 1 v26 q-7 -4 -14 -1 z M38 12 q-7 -3 -14 1 v26 q7 -4 14 -1 z"/><path d="M24 13 V39 M19 21 l3 -3 3 3"/>',
    "school": '<path d="M12 14 q6 -2 12 1 v22 q-6 -3 -12 -1 z M36 14 q-6 -2 -12 1 v22 q6 -3 12 -1 z"/><path d="M24 15 V37 M19 24 h5 M19 29 h5"/>',
    "life": '<path d="M24 37 C12 29 10 20 16 15 q5 -4 8 1 q3 -5 8 -1 q6 5 -1 13 C28 31 24 37 24 37z"/><path d="M14 17 q-4 -6 2 -7 M34 17 q4 -6 -2 -7"/>',
    "together": '<path d="M20 10 a13 13 0 1 0 10 22 a10 10 0 1 1 -10 -22z"/><path d="M31 15 a8 8 0 1 0 6 15 a6.5 6.5 0 1 1 -6 -15z"/>',
    "settings": '<circle cx="24" cy="24" r="5"/><path d="M24 8 q3 5 0 8 M24 40 q-3 -5 0 -8 M8 24 q5 -3 8 0 M40 24 q-5 3 -8 0 M13 13 q5 1 6 5 M35 35 q-5 -1 -6 -5 M35 13 q-1 5 -5 6 M13 35 q1 -5 5 -6"/>',
    # item types
    "type-task": '<circle cx="24" cy="24" r="14"/><path d="M17 24 l5 5 9-11"/>',
    "type-event": '<path d="M24 8 a12 12 0 1 0 9 20 a9.5 9.5 0 1 1 -9 -20z"/><path d="M34 12 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2 -3 -3 -1.2 3 -1.2z"/>',
    "type-assignment": '<path d="M15 8 h14 l6 6 v26 H15z"/><path d="M29 8 v7 h6 M20 20 h9 M20 26 h9 M20 32 h6"/>',
    "type-exam": '<rect x="10" y="12" width="28" height="26" rx="3"/><path d="M17 12 v26 M17 18 h14 M17 24 h10"/><path d="M31 30 l1 2.4 2.6.4 -1.9 1.8.5 2.6 -2.2-1.2 -2.2 1.2.5-2.6 -1.9-1.8 2.6-.4z"/>',
    "type-habit": '<path d="M14 36 C14 22 22 12 36 10 C36 26 28 36 14 36z"/><path d="M14 36 C20 28 26 20 33 14"/>',
    "type-bill": '<rect x="10" y="14" width="28" height="22" rx="3"/><path d="M10 20 l14 10 14-10"/><circle cx="24" cy="36" r="0"/>',
    "type-important-date": '<rect x="13" y="15" width="22" height="24" rx="2"/><path d="M13 24 h22 M24 15 v24 M19 15 q-5 0 -5 4 q0 4 5 5 M29 15 q5 0 5 4 q0 4 -5 5"/>',
    "type-meeting-note": '<circle cx="18" cy="18" r="5"/><path d="M10 34 q2 -8 8 -8 q6 0 8 8 M30 30 q6 -2 8 4"/><path d="M29 12 q5 1 5 6 q0 4 -4 5 M32 26 h6 M32 31 h4"/>',
    "type-milestone": '<path d="M10 40 C18 32 22 26 24 16"/><path d="M24 16 q10 -4 14 2 q-4 6 -14 6z"/><circle cx="33" cy="9" r="2.4"/>',
    "type-trip": '<circle cx="24" cy="24" r="15"/><path d="M24 13 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z"/>',
    "type-checklist": '<path d="M14 10 v28 M14 16 h20 M14 24 h20 M14 32 h13"/><path d="M10 13 l1.6 1.6 L15 11 M10 21 l1.6 1.6 L15 19 M10 29 l1.6 1.6 L15 27"/>',
    "type-note": '<path d="M13 8 h17 l7 7 v25 H13z"/><path d="M30 8 v8 h7 M18 22 h12 M18 28 h12 M18 34 h7"/>',
    "type-deadline": '<circle cx="24" cy="26" r="14"/><path d="M24 18 v8 l6 4 M18 8 h12 M24 8 v4"/>',
    # priorities (chevrons grow with importance)
    "priority-high": '<path d="M10 32 l14 -12 14 12 M10 22 l14 -12 14 12"/>',
    "priority-medium": '<path d="M10 27 l14 -12 14 12"/>',
    "priority-low": '<path d="M10 22 l14 12 14 -12" transform="translate(0 -4)"/>',
    # states
    "state-done": '<circle cx="24" cy="24" r="15"/><path d="M16 25 l6 6 11-13"/>',
    "state-overdue": '<circle cx="24" cy="25" r="13"/><path d="M24 17 v8 M18 33 q6 4 12 0 M17 12 l-3-4 M31 12 l3-4"/>',
    "state-busy": '<path d="M14 12 h20 v24 H14z"/><path d="M14 20 h20 M14 28 h20 M21 12 v24 M29 12 v24"/>',
    "state-private": '<path d="M10 24 q14 -14 28 0 q-14 14 -28 0z"/><circle cx="24" cy="24" r="5"/><path d="M14 36 l20 -24"/>',
    "state-recurring": '<path d="M12 24 a12 12 0 0 1 20 -8 M36 24 a12 12 0 0 1 -20 8"/><path d="M33 8 v7 h-7 M15 40 v-7 h7"/>',
    "state-blocked": '<rect x="13" y="10" width="22" height="28" rx="2"/><path d="M19 10 v28 M29 10 v28 M13 24 h22"/>',
    "state-shared": '<circle cx="19" cy="24" r="10"/><circle cx="30" cy="24" r="10"/>',
    "state-star": '<path d="M24 8 l4.5 10 11 1.2 -8.2 7.4 2.2 10.8 -9.5-5.4 -9.5 5.4 2.2-10.8 -8.2-7.4 11-1.2z"/>',
}

def svg(inner, width=2.0, color=INK):
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" '
            f'stroke="{color}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round">{inner}</svg>\n')

MOTIFS = {
    "today": '<circle cx="40" cy="28" r="14"/><path d="M40 14 a14 14 0 0 1 0 28 M14 66 q10 -22 26 -30"/>',
    "add": '<path d="M30 66 C30 48 38 36 52 30 C52 48 44 60 30 66z"/><path d="M30 66 C38 54 44 44 50 34"/>',
    "calendar": '<rect x="16" y="20" width="44" height="40" rx="4"/><path d="M16 32 H60 M27 14 V24 M49 14 V24"/><circle cx="38" cy="46" r="6"/>',
    "tasks": '<path d="M16 26 l8 8 18-20 M16 54 l8 8 18-20" transform="translate(0 -4)"/>',
    "projects": '<circle cx="38" cy="38" r="18"/><path d="M38 24 v14 l10 6" transform="translate(0 -2)"/>',
    "school": '<path d="M14 58 q12 -8 24 0 v-30 q-12 -8 -24 0z M62 58 q-12 -8 -24 0 v-30 q12 -8 24 0z"/>',
    "life": '<path d="M38 58 C22 47 20 33 29 27 q7 -5 9 2 q2 -7 9 -2 q9 6 -1 17 C42 48 38 58 38 58z"/>',
    "together": '<path d="M30 18 a16 16 0 1 0 12 28 a12.5 12.5 0 1 1 -12 -28z M46 26 a10 10 0 1 0 8 18 a8 8 0 1 1 -8 -18z"/>',
    "settings": '<circle cx="38" cy="38" r="7"/><path d="M38 14 q4 7 0 12 M38 62 q-4 -7 0 -12 M14 38 q7 -4 12 0 M62 38 q-7 4 -12 0"/>',
}

TOKENS = {
    "color": {
        "light": {
            "bg": "#EFE7FA", "surface": "#FBF3E4", "surfaceAlt": "#F3EAFB",
            "ink": "#33155C", "muted": "#66508C", "primary": "#7738A8",
            "primaryStrong": "#55247E", "deep": "#33155C", "accentSoft": "#B99BD9",
            "fillSoft": "#DCCBF3", "line": "#CBB6E8",
            "note_line": "line is decorative texture/borders; interactive boundaries use primary (contrast rule).",
            "onPrimary": "#FFFFFF",
        },
        "dark": {
            "bg": "#241040", "surface": "#33155C", "surfaceAlt": "#3D1A63",
            "ink": "#F3E9FF", "muted": "#B49ADB", "primary": "#A87AD6",
            "primaryStrong": "#C4A3E8", "deep": "#F3E9FF", "accentSoft": "#9D6BC9",
            "fillSoft": "#55247E", "line": "#6D45A3", "onPrimary": "#241040",
        },
        "customThemes": {
            "rule": "User picks every element colour in Settings. Presets offered are purple-family shades only, so identity survives; type, icons and background do not change with colour.",
        },
        "contrastMeasured": {
            "inkOnSurfaceLight": "13.58:1",
            "primaryOnSurfaceLight": "6.53:1",
            "whiteOnPrimary": "7.20:1",
            "mutedOnBgLight": "5.66:1 (token darkened from #75639C in Stage 2)",
            "inkOnSurfaceDark": "11.35:1 (Pale Lilac #DCCBF3 on #241040 = 9.90:1; #F3E9FF = 14.64:1)",
        },
    },
    "type": {
        "display": {"family": "Shadows Into Light", "license": "SIL OFL 1.1", "source": "Google Fonts"},
        "body": {"family": "Source Serif 4", "license": "SIL OFL 1.1", "source": "Google Fonts"},
        "scale": {
            "displayLarge": {"size": 40, "lineHeight": 1.05},
            "title": {"size": 30, "lineHeight": 1.1},
            "heading": {"size": 21, "lineHeight": 1.2},
            "body": {"size": 16, "lineHeight": 1.55},
            "small": {"size": 13, "lineHeight": 1.45},
            "caption": {"size": 11.5, "lineHeight": 1.4},
        },
        "note": "Display face is used only for headings/buttons/short labels (its letterforms are delicate); body and long Portuguese strings always use Source Serif 4.",
    },
    "spacing": {"xs": 4, "sm": 8, "md": 12, "lg": 16, "xl": 24, "xxl": 32, "pagePadding": 24},
    "radius": {"paper": "4px 14px 4px 14px (hand-cut corners)", "control": 10, "chip": 999},
    "motion": {
        "durationsMs": {"instant": 120, "fast": 220, "medium": 380, "slow": 700, "ambientDrift": 9000},
        "easings": {
            "settle": "cubic-bezier(0.22, 1, 0.36, 1)",
            "stamp": "cubic-bezier(0.34, 1.45, 0.64, 1)",
            "tide": "cubic-bezier(0.45, 0, 0.55, 1)",
        },
        "rules": [
            "Animate transform/opacity only; never block input.",
            "Pause ambient motion when window hidden (document.hidden) and on phone-small screens.",
            "prefers-reduced-motion: crossfade 120ms only, no drift/rotation/parallax.",
        ],
    },
}

def main():
    icons_dir = os.path.join(HERE, "icons"); bg_dir = os.path.join(HERE, "background")
    os.makedirs(icons_dir, exist_ok=True); os.makedirs(bg_dir, exist_ok=True)
    for name, inner in ICONS.items():
        open(os.path.join(icons_dir, name + ".svg"), "w").write(svg(inner, 2.0))
        open(os.path.join(icons_dir, name + "_sm.svg"), "w").write(svg(inner, 3.4))
    for name, inner in MOTIFS.items():
        motif = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 76 76" fill="none" '
                 f'stroke="{INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0.55">{inner}</svg>\n')
        open(os.path.join(bg_dir, f"motif-{name}.svg"), "w").write(motif)
    # pressed sprig (corner decoration)
    sprig = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 160" fill="none" stroke="#55247E" stroke-width="1.6" stroke-linecap="round">
<path d="M60 155 C58 110 62 70 58 30"/>
<path d="M60 120 C45 112 38 100 40 88 M60 105 C75 98 82 86 80 74 M59 88 C48 80 44 70 46 60"/>
<circle cx="40" cy="84" r="5"/><circle cx="82" cy="70" r="5"/><circle cx="47" cy="56" r="4"/>
<path d="M58 30 q-8 -12 2 -18 q8 8 -2 18z M58 30 q10 -10 18 -6 q-4 10 -18 6z"/>
</svg>
"""
    open(os.path.join(bg_dir, "pressed-sprig.svg"), "w").write(sprig)
    # ribbon bookmark
    ribbon = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 140"><path d="M2 0 H22 V140 L12 126 L2 140 Z" fill="#7738A8"/>
<path d="M2 0 H22 V140 L12 126 L2 140 Z" fill="none" stroke="#33155C" stroke-width="1.4" stroke-dasharray="3 4"/></svg>
"""
    open(os.path.join(bg_dir, "ribbon.svg"), "w").write(ribbon)
    # wax seal S+M
    seal = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
<circle cx="48" cy="48" r="44" fill="#7738A8"/>
<circle cx="48" cy="48" r="36" fill="none" stroke="#FBF3E4" stroke-width="2" stroke-dasharray="4 4"/>
<text x="48" y="44" text-anchor="middle" font-family="Georgia, serif" font-size="24" fill="#FBF3E4">S</text>
<text x="48" y="68" text-anchor="middle" font-family="Georgia, serif" font-size="17" fill="#FBF3E4">+ M</text>
</svg>
"""
    open(os.path.join(bg_dir, "wax-seal.svg"), "w").write(seal)
    # moon phases strip (8 phases): circles with overlay cutouts drawn as paths
    phases = []
    import math
    for i in range(8):
        cx = 20 + i * 34
        # terminator ellipse rx varies sinusoidally
        rx = abs(math.cos(i * math.pi / 8)) * 13
        dark_side = i % 4 in (1, 2)
        phases.append(f'<circle cx="{cx}" cy="16" r="13" fill="none" stroke="#7738A8" stroke-width="1.6"/>'
                      f'<ellipse cx="{cx}" cy="16" rx="{rx:.1f}" ry="13" fill="#7738A8" opacity="{0.25 + 0.65 * abs(math.cos(i*math.pi/8)):.2f}"/>')
    moon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 272 32">' + "".join(phases) + "</svg>\n"
    open(os.path.join(bg_dir, "moon-strip.svg"), "w").write(moon)
    # paper grain tile (feTurbulence) — tiny, tileable-ish, low opacity usage
    grain = """<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160">
<filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/>
<feColorMatrix type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.18  0 0 0 0 0.55  0 0 0 0.05 0"/></filter>
<rect width="160" height="160" filter="url(#g)"/></svg>
"""
    open(os.path.join(bg_dir, "paper-grain.svg"), "w").write(grain)
    json.dump(TOKENS, open(os.path.join(HERE, "tokens.json"), "w"), indent=2, ensure_ascii=False)
    print("icons:", len(ICONS), "motifs:", len(MOTIFS))

if __name__ == "__main__":
    main()
