# SuperGrid (CEP panel)

A modern CEP rebuild of the SuperGrid / Halil Collage Freeform tool for After
Effects. Builds Super-Collage-style draggable video/photo collages, now with a
proper HTML panel and three new feature areas:

- **Animation** — staggered build-in reveals (slide / scale / fade + scale /
  slide + fade) driven by a single `Animate %` control, with stagger, direction
  and easing. One button drops in keyframes; the `Animate %` slider scrubs live.
- **Per-cell styling** — borders (live-linked stroke), drop shadows, and an
  optional background fill, all driven by the collage controller so changes are
  instant, no rebuild.
- **Content management** — cells are index-driven, so you can swap which layer
  lives in which cell, or assign the selected layer to a cell, without rebuilding.

The proven mesh + expression engine (presets, draggable corner/edge handles,
fill/crop fit, gaps, rounded corners, organic warp, edge-slide selection) is
carried over from `Collage_Freeform_v3.jsx`, which remains in the repo root as a
standalone ScriptUI fallback.

## Layout

```
com.supergrid.collage/
├── CSXS/manifest.xml      extension manifest (AEFT 13.0+)
├── .debug                 enables the debug port for unsigned dev installs
├── client/                HTML panel (UI only)
│   ├── index.html
│   ├── css/styles.css
│   └── js/{CSInterface.js, main.js}
└── host/                  ExtendScript engine (all collage logic)
    ├── SuperGrid.jsx       SG_* API called from the panel
    └── json2.js            JSON polyfill for older ExtendScript
```

## Install (developer / unsigned)

1. **Enable unsigned extensions** (one time):
   - **Windows:** in `regedit`, set
     `HKEY_CURRENT_USER/Software/Adobe/CSXS.<n>` → string `PlayerDebugMode` = `1`
     (use the highest `CSXS.n` your AE version uses, e.g. `CSXS.11`).
   - **macOS:** `defaults write com.adobe.CSXS.11 PlayerDebugMode 1`
     (match the CSXS version to your AE release), then restart.
2. **Copy** the whole `com.supergrid.collage/` folder into the CEP extensions
   directory:
   - **Windows:** `C:\Users\<you>\AppData\Roaming\Adobe\CEP\extensions\`
   - **macOS:** `~/Library/Application Support/Adobe/CEP/extensions/`
3. **Restart After Effects** and open it from **Window → Extensions → SuperGrid**.

> For distribution you'd package this as a signed `.zxp` (e.g. with ZXPSignCmd
> and install via aescripts ZXP Installer / Anastasiy's Extension Manager). That
> packaging step is intentionally out of scope for this version.

## Use

1. Open a composition and **select the photo/video layers** to place.
2. Pick a layout thumbnail (or **Custom grid** and set rows/cols).
3. Set gap, radius, and optionally enable borders / shadow / background.
4. Click **Create Collage**.
5. Drag the `SG_*_P_row_col` null handles in the Comp viewer to reshape; use the
   **Handles** section to select whole edges and slide them together.
6. **Animation:** choose a type/direction, then **Add build-in** to drop
   keyframes, or scrub `Animate %` by hand.
7. **Content:** **Refresh list** to see cell→layer assignments, then **Swap** two
   cells or **Assign selected layer → cell**.

## How it talks to After Effects

`client/js/main.js` collects UI values and calls host functions through
`CSInterface.evalScript`, e.g.

```js
cs.evalScript('SG_createCollage(' + JSON.stringify(JSON.stringify(settings)) + ')', cb);
```

The host (`host/SuperGrid.jsx`) parses the arguments with the bundled `json2.js`
polyfill, performs the work inside `app.beginUndoGroup`, and returns a small JSON
status string that the panel reads back.
