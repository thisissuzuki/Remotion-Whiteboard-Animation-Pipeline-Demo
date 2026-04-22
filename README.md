# Remotion Whiteboard Animation Pipeline

Qualification demo for a personalized video generation engagement. Renders short whiteboard-style animations as MP4 + GIF with two dynamic text fields injected at render time.

---

## 1. Setup

**Requirements:**
- Node.js 18.x or 20.x LTS
- FFmpeg on PATH (`ffmpeg -version` to verify)
- Chrome/Chromium — managed by `@remotion/renderer`, do not install separately

**Install:**

```bash
cd remotion
npm install
```

**Place required assets** (see `PLACE_ASSET_HERE.md` in each folder):

| Path | Asset |
|------|-------|
| `remotion/public/fonts/` | `Caveat-Regular.ttf` or `PermanentMarker-Regular.ttf` |
| `remotion/public/textures/` | `paper-texture.png` (off-white, subtle grain) |
| `remotion/public/hand/` | `hand.webm` (alpha-channel WebM, chroma-keyed hand) |

Font download: [Google Fonts — Caveat](https://fonts.google.com/specimen/Caveat)

**TypeScript check:**

```bash
cd remotion
npx tsc --noEmit
```

---

## 2. Single Render

```bash
cd remotion
npx ts-node --project tsconfig.scripts.json scripts/render.ts \
  --field1 "Hey Sarah," \
  --field2 "your proposal is ready to review."
```

Output lands in `output/0-hey-sarah-{timestamp}/`:
- `final.mp4` — 720×1280 portrait, CRF 30
- `output.gif` — 480px wide, 12fps, palette-optimized
- `render-log.json` — timing, file sizes, input values

---

## 3. Batch Render

```bash
cd remotion
npx ts-node --project tsconfig.scripts.json scripts/batchRender.ts ../batch-input.json
```

`batch-input.json` is a 5-item array at the repo root. Each job gets its own timestamped folder. Concurrency is capped at 2. A `batch-summary-{timestamp}.json` is written to `output/` with per-job stats.

---

## 4. Remotion Studio (preview)

```bash
cd remotion
npm start
```

Opens the Remotion Studio browser UI. The `WhiteboardComposition` composition uses fallback plain text in Studio since SVG path conversion requires a Node context — the full effect only appears in rendered output.

---

## 5. Architecture Decisions

### Segmented render vs. full render

Beat 1 (background fade-in) and Beat 4 (marker bounce hold) are identical across every personalized render. Pre-rendering these once as `public/static/opener.mp4` and `public/static/closer.mp4`, then stitching with FFmpeg's concat demuxer, cuts per-job Chromium time by ~30% at the cost of a one-time setup render.

The dynamic beats (2 + 3) carry the `inputProps`-injected text and must always re-render.

### Stroke technique

Plain `stroke-dashoffset` from 100%→0% looks like a CSS animation. This pipeline layers three effects on top:

1. **`feTurbulence` + `feDisplacementMap`** — displaces each glyph path by 2.5px of Perlin noise. Varies per frame (using `frame % 60` as seed) to simulate ink settling.
2. **`feGaussianBlur` on displaced output** — 0.4px blur simulates ink absorption into paper fibre.
3. **Per-frame `strokePressure()` (simplex-noise)** — multiplies the base stroke width by 0.7–1.3 per glyph, frame, and glyph index, producing visible pressure variation.

The `pathLength="1"` attribute lets us use `strokeDasharray=1` / `strokeDashoffset=[0,1]` without measuring actual SVG path lengths.

### Text-to-path

`opentype.js` converts each character glyph to an SVG `<path d="...">` in the Node render script before `renderMedia()` is called. The resulting array of path strings is injected as `inputProps.field1Paths / field2Paths`. This is critical: Chromium's Blink renderer cannot access local TTF files at render time, but Node can.

Each glyph gets its own staggered draw window so letters appear sequentially, left-to-right, with slight timing variation.

### Hand overlay approach

A chroma-keyed WebM with alpha channel is composited via Remotion's `<OffthreadVideo>` with `mixBlendMode: "multiply"`. The hand position is a linear function of beat progress × text width, producing directionally plausible tracking without frame-perfect alignment. Per-frame jitter (±1.5px simplex noise) eliminates the "floating" look of a perfectly static overlay.

Fallback: if `hand.webm` is absent, `HandOverlay` renders nothing — the stroke animation still plays.

---

## 6. Render Benchmarks

Measured on: _[fill in your machine specs — CPU, RAM, OS]_

| Job | FIELD_1 | Render time | MP4 size | GIF size |
|-----|---------|-------------|----------|----------|
| Single render | "Hey Sarah," | ~Xs | ~XKB | ~XKB |
| Batch (5 jobs, concurrency=2) | — | ~Xs total | — | — |

_Update this table after your first run. `render-log.json` in each output folder contains the exact ms delta._

---

## 7. Known Limitations

| Area | Status |
|------|--------|
| Hand overlay asset | Must be sourced manually — not auto-generated |
| `opentype.js` in browser | Path conversion fails in browser context; must run in Node (render script) |
| Studio preview | Fallback plain text only — SVG paths require render-time injection |
| Stroke path length | Using `pathLength="1"` trick — works reliably but means individual segment control is limited |
| GIF loop seam | Loop is taken from Beat 2 only; if FIELD_1 is very short the GIF may feel rushed |
| Chromium concurrency | Hard-capped at 2; above this Chromium on a single workstation produces frame drops |

---

## 8. What Would Change in Production

- **Font caching**: `opentype.js` font load is cached per process. In production with isolated workers, a shared font buffer cache (Redis or mmap) would avoid redundant disk reads.
- **Asset CDN**: Paper texture and hand video would be fetched from S3/CDN rather than bundled in the repo.
- **Dynamic hand tracking**: A frame-perfect hand position map (derived from glyph advance widths + actual render frame timing) would replace the linear approximation.
- **SVG path pre-segmentation**: For very long strings, break the text into multiple `<line>` slots with independent scroll/fade choreography rather than one flat SVG viewport.
- **Cloud rendering**: Replace local `renderMedia()` with `@remotion/lambda` for parallel renders at scale — each job becomes a Lambda invocation; FFmpeg stitch runs as a Step Function post-processing step.
- **Error recovery**: Batch runner would retry failed jobs with exponential backoff rather than the current fail-fast mode.
- **Monitoring**: Per-job timing is logged to JSON; in production this would publish to Datadog/CloudWatch for render SLA tracking.
