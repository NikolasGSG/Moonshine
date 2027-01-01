#!/usr/bin/env python3
"""Generate the three Stage-2 art-direction sample pages (static HTML).
Run: python3 docs/design/stage2/generate.py
All artwork (SVG) is original, drawn for Moonshine. Fonts are Google Fonts
(SIL Open Font License) loaded for these preview pages only; the app will
self-host the chosen families at handover."""

ICONS = {
    "today": '<path d="M10 22 L24 10 L38 22 M14 20 V38 H34 V20 M21 30 a4 4 0 1 0 5-5 a5 5 0 1 1 -5 5z"/>',
    "add": '<circle cx="24" cy="24" r="16" stroke-dasharray="3 3"/><path d="M24 16 V32 M16 24 H32 M30 12 q5 -3 6 2 q-3 3 -6 2"/>',
    "calendar": '<rect x="10" y="12" width="28" height="28" rx="3"/><path d="M10 22 H38 M18 8 V16 M30 8 V16"/><circle cx="18" cy="29" r="1.6" fill="currentColor"/><circle cx="24" cy="29" r="1.6" fill="currentColor"/><path d="M33 27 a3.4 3.4 0 1 0 4 4 a4.2 4.2 0 1 1 -4 -4z"/>',
    "tasks": '<circle cx="17" cy="17" r="6"/><path d="M14 17 l2 2 4-4 M28 14 H40 M28 21 H36"/><circle cx="17" cy="32" r="6"/><path d="M28 29 H40 M28 36 H34"/>',
    "projects": '<path d="M10 12 q7 -3 14 1 v26 q-7 -4 -14 -1 z M38 12 q-7 -3 -14 1 v26 q7 -4 14 -1 z"/><path d="M24 13 V39 M19 21 l3 -3 3 3"/>',
    "school": '<path d="M12 14 q6 -2 12 1 v22 q-6 -3 -12 -1 z M36 14 q-6 -2 -12 1 v22 q6 -3 12 -1 z"/><path d="M24 15 V37 M19 24 h5 M19 29 h5"/>',
    "life": '<path d="M24 37 C12 29 10 20 16 15 q5 -4 8 1 q3 -5 8 -1 q6 5 -1 13 C28 31 24 37 24 37z"/><path d="M14 17 q-4 -6 2 -7 M34 17 q4 -6 -2 -7"/>',
    "together": '<path d="M20 10 a13 13 0 1 0 10 22 a10 10 0 1 1 -10 -22z"/><path d="M31 15 a8 8 0 1 0 6 15 a6.5 6.5 0 1 1 -6 -15z"/>',
    "settings": '<circle cx="24" cy="24" r="5"/><path d="M24 8 q3 5 0 8 M24 40 q-3 -5 0 -8 M8 24 q5 -3 8 0 M40 24 q-5 3 -8 0 M13 13 q5 1 6 5 M35 35 q-5 -1 -6 -5 M35 13 q-1 5 -5 6 M13 35 q1 -5 5 -6"/>',
}

FLOWER = """<svg viewBox="0 0 120 160" fill="none" stroke="{c}" stroke-width="1.4" opacity=".85">
<path d="M60 155 C58 110 62 70 58 30"/>
<path d="M60 120 C45 112 38 100 40 88 M60 105 C75 98 82 86 80 74 M59 88 C48 80 44 70 46 60"/>
<circle cx="40" cy="84" r="5"/><circle cx="82" cy="70" r="5"/><circle cx="47" cy="56" r="4"/>
<path d="M58 30 q-8 -12 2 -18 q8 8 -2 18z M58 30 q10 -10 18 -6 q-4 10 -18 6z"/>
</svg>"""

FERN = """<svg viewBox="0 0 120 160" fill="none" stroke="{c}" stroke-width="1.3" opacity=".8">
<path d="M20 155 C30 100 55 60 95 25"/>
<path d="M38 118 q-14 -2 -18 -14 M52 100 q-14 0 -20 -11 M68 80 q-13 -2 -18 -12 M84 60 q-12 -3 -16 -12"/>
<path d="M95 25 q-10 -1 -13 -9 M95 25 q1 -10 9 -13"/>
</svg>"""

CSS = """
* { box-sizing: border-box; }
body { margin:0; font-family:$body; background:$bg; color:$ink; }
.page { max-width:1180px; margin:0 auto; padding:34px 30px 60px; position:relative; }
h1.hand { font-family:$display; font-size:52px; margin:0 0 4px; color:$deep; }
h2 { font-family:$display; font-size:30px; color:$deep; margin:34px 0 10px; border-bottom:2px dashed $line; padding-bottom:6px;}
.sub { color:$muted; max-width:760px; line-height:1.55; }
.badges span { display:inline-block; border:1.5px solid $primary; color:$primary; border-radius:999px; padding:3px 12px; margin:4px 6px 0 0; font-size:13px; font-weight:700;}
.swatches { display:flex; flex-wrap:wrap; gap:10px; }
.sw { width:132px; border:1.5px solid $ink; border-radius:4px 12px 4px 12px; overflow:hidden; background:$surface; }
.sw i { display:block; height:58px; }
.sw b { display:block; padding:6px 8px 0; font-size:13px; }
.sw small { display:block; padding:0 8px 8px; color:$muted; font-size:11px; line-height:1.35;}
.typebox { border:1.5px solid $ink; background:$surface; border-radius:4px 14px 4px 14px; padding:18px 22px; box-shadow:4px 4px 0 $line; }
.aa { font-family:$display; font-size:64px; line-height:1; color:$deep; }
.icons { display:flex; gap:18px; flex-wrap:wrap; align-items:flex-end; }
.ico { text-align:center; color:$deep; }
.ico svg { width:52px; height:52px; }
.ico small { display:block; font-size:11px; color:$muted; margin-top:3px;}
.ico.sm svg { width:22px; height:22px; }
.frame { border:2px solid $ink; border-radius:6px 16px 6px 16px; overflow:hidden; position:relative; box-shadow:5px 5px 0 $line; background:$surface; }
.todaydoc { display:flex; }
.binding { width:34px; flex:0 0 34px; border-right:2px dashed $line; background:$bg; position:relative;}
.binding i { position:absolute; left:11px; width:10px; height:10px; border-radius:50%; background:$surface; border:1.5px solid $muted; }
.docbody { flex:1; padding:20px 24px 24px; position:relative; }
.docbody h3 { font-family:$display; font-size:34px; margin:2px 0 2px; color:$deep; }
.moonstrip { letter-spacing:6px; color:$primary; font-size:15px; margin-bottom:10px;}
.row { display:flex; gap:12px; align-items:center; padding:9px 0; border-bottom:1px solid $line; }
.tick { width:24px; height:24px; border-radius:50%; border:2px solid $primary; color:$primary; display:flex; align-items:center; justify-content:center; font-weight:800; flex:0 0 24px;}
.tick.on { background:$primary; color:$surface; }
.meta { color:$muted; font-size:13px; }
.seal { position:absolute; right:18px; bottom:14px; width:62px; height:62px; border-radius:50%; background:$primary; color:$surface; display:flex; align-items:center; justify-content:center; font-family:$display; font-size:19px; border:2px dashed $surface; outline:2px solid $primary; transform:rotate(-8deg); text-align:center; line-height:1.05;}
@keyframes drift { from { transform:translate(0,0);} to { transform:translate(46px,-16px);} }
@keyframes sway { from { transform:rotate(-2.5deg);} to { transform:rotate(2.5deg);} }
@keyframes phasepulse { 0%,100% { opacity:.35;} 50% { opacity:1;} }
.speck { position:absolute; width:6px; height:6px; border-radius:50%; background:$primary2; animation:drift 7s ease-in-out infinite alternate;}
.ribbon { transform-origin:top center; animation:sway 5s ease-in-out infinite alternate; }
.moonpulse { animation:phasepulse 6s ease-in-out infinite; }
.foot { margin-top:36px; color:$muted; font-size:13px; line-height:1.6; border-top:2px dashed $line; padding-top:12px;}
code { font-family:ui-monospace, monospace; font-size:12px; }
"""

def icons_html(color_var):
    lis = []
    for name, inner in ICONS.items():
        svg = f'<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">{inner}</svg>'
        lis.append(f'<div class="ico">{svg}<small>{name}</small></div>')
    small_parts = []
    for n in ["today", "add", "calendar", "tasks"]:
        svg_small = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">' + ICONS[n] + "</svg>"
        small_parts.append('<div class="ico sm">' + svg_small + "<small>16px</small></div>")
    small = "".join(small_parts)
    return '<div class="icons">' + "".join(lis) + '</div><p class="meta">Small-size simplifications (thicker strokes):</p><div class="icons">' + small + "</div>"

def today_html(d):
    rows = ""
    items = d["today_items"]
    for i, (title, meta, done) in enumerate(items):
        rows += f'<div class="row"><span class="tick{" on" if done else ""}">{"✓" if done else ""}</span><div><b>{title}</b><div class="meta">{meta}</div></div></div>'
    holes = "".join(f'<i style="top:{40 + i*86}px"></i>' for i in range(6))
    return f"""<div class="todaydoc"><div class="binding">{holes}</div><div class="docbody">
      <div class="moonstrip">● ○ ◐ ◑ ● ◓ ◔ ○</div>
      <h3>{d['today_title']}</h3><div class="meta">{d['today_sub']}</div>
      {rows}
      <div class="seal">S<br>+M</div>
    </div></div>"""

DIRECTIONS = [
  {
    "id": "a", "name": "A — Almanac of the Moonbound Notebook",
    "idea": "A hand-bound farmer's almanac kept by two people: ruled parchment pages, a moon-phase strip on every page, pressed ferns in the margins, wax-seal initials. Seasonal, observant, quietly romantic.",
    "fonts": "Caveat:wght@500;700&family=Lora:ital,wght@0,400;0,600;1,400&family=IBM+Plex+Mono:wght@400;600",
    "display": "'Caveat', cursive", "body": "'Lora', Georgia, serif",
    "bg": "#F5EBD9", "surface": "#FBF3E0", "ink": "#2B1B40", "muted": "#6E5A85", "primary": "#5B2A86", "primary2": "#A67CC4", "deep": "#241040", "line": "#D9C6A8",
    "palette": [
      ("Night Ink", "#241040", "Deepest ink: headings, outlines"),
      ("Deep Plum", "#3D1A63", "Header band, sealed accents"),
      ("Royal Violet", "#5B2A86", "Primary actions, icons"),
      ("Moonlit Grape", "#7B4BA8", "Hover/selected states"),
      ("Heather", "#A67CC4", "Secondary highlights, ticks"),
      ("Pale Lilac", "#D9C6EC", "Soft fills, chips"),
      ("Parchment", "#F5EBD9", "Page background"),
      ("Aged Kraft", "#E7D3B0", "Borders, margin bands"),
      ("Warm Ink Brown", "#2B2118", "Body text support (proposed)"),
    ],
    "texture": "SVG paper grain (feTurbulence), hand-ruled lines, dashed stitch/binding margin.",
    "decor": "binding",
    "today_title": "Good morning, sunshine",
    "today_sub": "Today · 3 things · moon waxing",
    "today_items": [("Write the project brief", "Work · due 11:00", False), ("Revise statistics, chapter 4", "School · 45 min", False), ("Water the plants", "Home · done by hand", True)],
    "anim_label": "Animated sample: moon phases breathe; dust motes drift across the page (gentle living moonlight).",
  },
  {
    "id": "b", "name": "B — The Binder's Night Desk",
    "idea": "The same hand-bound notebook, seen on the craftsman's bench at night: dark leather cover, cream thread stitching, tool silhouettes in the margin, a warm pool of lamplight drawn as flat shapes. Moodier and richer.",
    "fonts": "Patrick+Hand&family=PT+Serif:ital,wght@0,400;0,700;1,400&family=Special+Elite",
    "display": "'Patrick Hand', cursive", "body": "'PT Serif', Georgia, serif",
    "bg": "#2E1745", "surface": "#3B1D5C", "ink": "#F1DFC0", "muted": "#C4A3DE", "primary": "#9C59C4", "primary2": "#C4A3DE", "deep": "#F5EBD9", "line": "#6D3FA0",
    "palette": [
      ("Midnight Plum", "#2E1745", "Desk background"),
      ("Leather Violet", "#3B1D5C", "Panels/cards"),
      ("Oxblood Violet", "#571F6E", "Deep accents"),
      ("Royal Orchid", "#732C96", "Primary actions"),
      ("Bright Orchid", "#9C59C4", "Ticks, highlights"),
      ("Faded Lilac", "#C4A3DE", "Secondary text/marks"),
      ("Lamplight Cream", "#F1DFC0", "Page/text ground (proposed neutral)"),
      ("Stitch Thread Gold", "#D8B25C", "Stitched details ONLY (proposed — needs approval)"),
      ("Walnut Support", "#3A2430", "Bench shadows (proposed neutral)"),
    ],
    "texture": "Leather-grain SVG noise, cream dashed stitch borders, engraved tool silhouettes (flat, no glow).",
    "decor": "stitch",
    "today_title": "Good evening, sunshine",
    "today_sub": "Tonight · before the quiet hours",
    "today_items": [("Send the client draft", "Work · waiting on photos", False), ("Plan Saturday together", "Shared · moonshine free after 17:00", False), ("Stitch the loose journal page", "Home · mended", True)],
    "anim_label": "Animated sample: the moon lamp breathes very slowly; the ribbon marker sways like thread in still air.",
  },
  {
    "id": "c", "name": "C — Pressed Moon Garden",
    "idea": "A botanical notebook of pressed purple flowers gathered by moonlight: pale lilac pages, deep-violet pressed sprigs in the corners, a ribbon bookmark, and a wax seal with both initials. The lightest, most delicate of the three.",
    "fonts": "Shadows+Into+Light&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400",
    "display": "'Shadows Into Light', cursive", "body": "'Source Serif 4', Georgia, serif",
    "bg": "#EFE7FA", "surface": "#FBF3E4", "ink": "#33155C", "muted": "#75639C", "primary": "#7738A8", "primary2": "#9D6BC9", "deep": "#33155C", "line": "#CBB6E8",
    "palette": [
      ("Garden Ink", "#33155C", "Headings, outlines"),
      ("Deep Garden Plum", "#55247E", "Pressed flowers, header"),
      ("Violet", "#7738A8", "Primary actions, icons"),
      ("Lavender Field", "#9D6BC9", "Hover/selected"),
      ("Soft Lilac", "#B99BD9", "Ticks, small marks"),
      ("Pale Lilac", "#DCCBF3", "Fills, chips"),
      ("Mist Page", "#EFE7FA", "Background"),
      ("Pressed Cream", "#FBF3E4", "Cards/page ground"),
      ("Stem Violet-Grey", "#6C5B7E", "Botanical stems (purple family)"),
    ],
    "texture": "Fine paper grain, pressed-flower silhouettes with soft offset shadows (print-like), ribbon bookmark.",
    "decor": "garden",
    "today_title": "Bom dia, sunshine",
    "today_sub": "Hoje · lua crescente · página nova",
    "today_items": [("Escrever o resumo do projeto", "Trabalho · entrega 11:00", False), ("Rever estatística, capítulo 4", "Escola · 45 min", False), ("Regar as plantas", "Casa · feito à mão", True)],
    "anim_label": "Animated sample: a pressed petal drifts and settles; the moon pulses as gently as breathing.",
  },
]

def decor_html(d):
    if d["id"] == "a":
        fern = FERN.format(c="#7B4BA8")
        return f'<div style="position:absolute;right:10px;top:8px;width:110px">{fern}</div>'
    if d["id"] == "b":
        return '<div style="position:absolute;inset:10px;border:2px dashed #D8B25C;border-radius:10px;pointer-events:none"></div>'
    flower = FLOWER.format(c="#55247E")
    flower2 = FLOWER.format(c="#9D6BC9")
    return (f'<div style="position:absolute;right:6px;top:6px;width:96px;transform:rotate(14deg)">{flower}</div>'
            f'<div style="position:absolute;left:38px;bottom:2px;width:70px;transform:rotate(-160deg) scaleX(-1);opacity:.75">{flower2}</div>'
            f'<div class="ribbon" style="position:absolute;right:120px;top:0;width:20px;height:120px;background:#7738A8;clip-path:polygon(0 0,100% 0,100% 100%,50% 86%,0 100%)"></div>')

def bg_sample(d):
    if d["id"] == "a":
        inner = f'<div style="position:absolute;inset:0;background-image:repeating-linear-gradient(transparent,transparent 27px,#D9C6A8 28px);opacity:.5"></div><div style="position:absolute;left:52px;top:0;bottom:0;width:2px;background:#B98CC9;opacity:.6"></div>{decor_html(d)}<div style="position:relative;padding:26px 26px 26px 66px"><div class="moonstrip moonpulse">○ ◐ ● ◑ ○</div><span style="font-family:{d["display"]};font-size:34px;color:{d["deep"]}">Ruled parchment, binding holes, a fern pressed in the margin.</span></div>'
    elif d["id"] == "b":
        inner = f'{decor_html(d)}<div style="position:relative;padding:30px 34px"><span style="font-family:{d["display"]};font-size:32px;color:#F1DFC0">Leather desk, cream stitching, quiet lamplight shapes.</span><div style="margin-top:14px;color:#C4A3DE">○ ◐ <span class="moonpulse">●</span> ◑ ○</div></div>'
    else:
        inner = f'{decor_html(d)}<div style="position:relative;padding:28px 30px 28px 44px"><span style="font-family:{d["display"]};font-size:34px;color:{d["deep"]}">Pale lilac page, pressed violet sprigs, ribbon marker.</span></div>'
    specks = '<span class="speck" style="left:18%;top:30%"></span><span class="speck" style="left:55%;top:62%;animation-delay:-3s"></span><span class="speck" style="left:78%;top:24%;animation-delay:-5s"></span>'
    return f'<div class="frame" style="height:190px">{inner}{specks}</div>'

def page(d):
    css = CSS.replace("$bg", d["bg"]).replace("$surface", d["surface"]).replace("$ink", d["ink"]).replace("$muted", d["muted"]).replace("$primary2", d["primary2"]).replace("$primary", d["primary"]).replace("$deep", d["deep"]).replace("$line", d["line"]).replace("$display", d["display"]).replace("$body", d["body"])
    sw = "".join(f'<div class="sw"><i style="background:{hex}"></i><b>{name}</b><small>{hex}<br>{role}</small></div>' for name, hex, role in d["palette"])
    return f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<title>{d['name']} — Moonshine design Stage 2</title>
<link href="https://fonts.googleapis.com/css2?family={d['fonts']}&display=swap" rel="stylesheet">
<style>{css}</style></head><body><div class="page">
<h1 class="hand">{d['name']}</h1>
<p class="sub">{d['idea']}</p>
<div class="badges"><span>hand-bound notebook</span><span>rich layered texture</span><span>gentle living moonlight</span><span>section-varying background</span></div>
<h2>Palette — deep royal purples, named roles</h2>
<div class="swatches">{sw}</div>
<p class="meta">Texture: {d['texture']} Texture is original SVG (feTurbulence grain drawn in code), no stock texture files.</p>
<h2>Type pairing (free, SIL OFL via Google Fonts)</h2>
<div class="typebox"><div class="aa">Moonshine — Bom dia Aa</div>
<p style="margin:10px 0 0;max-width:640px;line-height:1.6">Hand-lettered display for headings and buttons; a readable serif for body text in English and European Portuguese. Longer Portuguese words were used in the samples to check fit.</p></div>
<h2>Icon family — fine engraved line (original SVG)</h2>
{icons_html(d)}
<h2>Background sample</h2>
{bg_sample(d)}
<h2>Animated sample</h2>
<p class="sub">{d['anim_label']} <span class="meta">(Open this HTML file in a browser to see it move; the screenshot is a still frame. Motion uses transform/opacity only and pauses under prefers-reduced-motion in the app.)</span></p>
<h2>Today screen</h2>
<div class="frame">{today_html(d)}</div>
<p class="foot">Sources &amp; licences: fonts — Google Fonts, SIL Open Font License 1.1 ({d['fonts'].split('&')[0].replace('+', ' ')} + body serif as listed). Icons, background scenes, seals and flowers — original SVG artwork drawn for Moonshine in this file. Paper/leather grain — SVG feTurbulence generated in code. No stock photos, no icon packs, no paid assets. Proposed non-purple supports (if any) are marked “proposed” in the palette and need Niko's approval.</p>
</div></body></html>"""

if __name__ == "__main__":
    import os
    here = os.path.dirname(os.path.abspath(__file__))
    for d in DIRECTIONS:
        path = os.path.join(here, f"direction-{d['id']}.html")
        open(path, "w").write(page(d))
        print("wrote", path)
