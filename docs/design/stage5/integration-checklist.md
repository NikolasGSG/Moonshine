# Integration checklist — applying Pressed Moon Garden to the app

For the developer applying this design to the app.

1. **Fonts:** copy `../stage3/fonts/*.woff2` + licences to `public/fonts/`,
   add `@import` of a fonts.css (relative URLs — already fixed in stage 3)
   at the top of the app CSS. `font-display: swap`. Nothing loads from a CDN.
2. **Tokens:** replace the `--ms-*` variables in `src/App.css` using the
   mapping comment in `design-tokens.css`. Keep the existing per-element
   custom-theme pickers (they already map 1:1 to these roles); custom
   presets should offer purple-family shades.
3. **Icons:** turn `../stage3/icons/*.svg` into inline SVG React components
   (`stroke="currentColor"`), replacing the unicode glyphs in the sidebar.
   Use the `_sm` (thick-stroke) files at ≤20px. Priorities/states use the
   chevron/state drawings; item types use `type-*` drawings.
4. **Background:** body gets Mist ground + paper-grain (desktop only);
   corner pressed-sprig images; per-section motif image in the content
   margin (`motif-<section>.svg`); moon-strip under the brand whose phase
   is set from the real date (enlarge the matching phase of the strip);
   ribbon + wax-seal (S+M) as identity marks. Keep text zones flat.
5. **Motion:** port the class techniques from `../stage4/style.css`
   (pagesettle on section change, tick ink-draw, slipin+sealstamp on add,
   dragover/conflict-hatch on calendar, ribbon-drop inbox, twin-moon
   overlap). Add the `document.hidden` pause and reduced-motion handling
   from the motion spec. Phone-lite = existing ≤760px media query.
6. **Remove prototype-only chrome:** mockup badge, fake macOS menu bar
   (the real tray arrives with the M3 menu-bar work), sample data.
7. **Verify (testing phase):** Ventura WebKit render (no backdrop-filter/
   color-mix anywhere), Intel + Apple-silicon builds, Galaxy A10 lite
   mode smoothness, iPhone check, EN + PT-PT longest-string fit,
   contrast spot-checks against tokens.json measured pairs.
8. **Licences:** keep `assets-manifest.tsv` + `fonts/LICENSE-*.txt` in the
   repo; third-party licences summary goes in the app About/Settings if
   desired. All assets free with no limits (OFL fonts + original artwork).
